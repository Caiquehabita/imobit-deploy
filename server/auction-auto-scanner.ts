/**
 * Auction Auto Scanner Service
 * Automatically searches and imports auctions from e-leiloes.pt
 * Uses the e-leiloes.pt API directly (via ScraperAPI proxy) for reliable results
 * Supports: URL-based import, bulk URL import, and automated region scanning
 */

import axios from "axios";
import { storage } from "./storage";
import { importAuctionProperty, type AuctionPropertyData, type ImportResult } from "./auction-import-service";

export interface ScanConfig {
  regions: string[];
  propertyTypes: string[];
  maxPrice?: number;
  minPrice?: number;
  autoPublish: boolean;
  scanInterval: number; // minutes
}

export interface ScanResult {
  totalFound: number;
  imported: number;
  failed: number;
  skipped: number;
  results: Array<{
    url: string;
    status: "imported" | "failed" | "skipped" | "duplicate";
    title?: string;
    error?: string;
  }>;
}

export interface BulkImportResult {
  total: number;
  success: number;
  failed: number;
  results: Array<{
    url: string;
    status: "success" | "failed" | "duplicate";
    title?: string;
    error?: string;
    propertyId?: string;
  }>;
}

const DISTRICT_IDS: Record<string, number> = {
  setubal: 15,
  palmela: 15,
  almada: 15,
  seixal: 15,
  barreiro: 15,
  moita: 15,
  montijo: 15,
  sesimbra: 15,
  lisboa: 11,
  porto: 13,
  faro: 8,
  aveiro: 1,
  braga: 3,
  coimbra: 6,
  leiria: 10,
  santarem: 14,
  viseu: 18,
  evora: 7,
  beja: 2,
};

const CONCELHO_NAMES: Record<string, string> = {
  setubal: "Setúbal",
  palmela: "Palmela",
  almada: "Almada",
  seixal: "Seixal",
  barreiro: "Barreiro",
  moita: "Moita",
  montijo: "Montijo",
  sesimbra: "Sesimbra",
};

const PROPERTY_SUBTIPO_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];

const DEFAULT_CONFIG: ScanConfig = {
  regions: ["setubal", "palmela", "almada", "seixal", "barreiro", "moita", "montijo", "sesimbra"],
  propertyTypes: ["apartamento", "moradia", "terreno"],
  autoPublish: true,
  scanInterval: 60,
};

let currentConfig: ScanConfig = { ...DEFAULT_CONFIG };
let scanTimer: NodeJS.Timeout | null = null;
let lastScanTime: Date | null = null;
let lastScanResult: ScanResult | null = null;
let isScanning = false;

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/119.0.0.0 Safari/537.36",
];

/**
 * Search e-leiloes.pt API for auctions in a specific district/concelho
 * Uses ScraperAPI as proxy when available for reliable access
 */
async function searchAuctionsByRegion(region: string): Promise<string[]> {
  const apiKey = process.env.SCRAPER_API_KEY;
  const districtId = DISTRICT_IDS[region.toLowerCase()];
  if (!districtId) {
    console.log(`Unknown region: ${region}`);
    return [];
  }

  const concelhoName = CONCELHO_NAMES[region.toLowerCase()];
  const refs: string[] = [];

  try {
    const searchUrl = concelhoName
      ? `https://e-leiloes.pt/api/Eventos?q=${encodeURIComponent(concelhoName)}&estadoId=1&page=1&size=50`
      : `https://e-leiloes.pt/api/Eventos?estadoId=1&distritoId=${districtId}&page=1&size=50`;

    const fetchUrl = apiKey
      ? `https://api.scraperapi.com/?api_key=${apiKey}&url=${encodeURIComponent(searchUrl)}&premium=true`
      : searchUrl;

    console.log(`Scanning region ${region} (distrito ${districtId})...`);

    const response = await axios.get(fetchUrl, {
      timeout: 45000,
      headers: {
        "Accept": "application/json",
        "Accept-Language": "pt-PT,pt;q=0.9",
        "User-Agent": USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)],
      },
    });

    const data = typeof response.data === "string"
      ? JSON.parse(response.data)
      : response.data;

    if (data?.list && Array.isArray(data.list)) {
      const PROPERTY_TIPO_ID = 1;
      for (const item of data.list) {
        if (item.referencia) {
          if (item.tipoId === PROPERTY_TIPO_ID || !item.tipoId) {
            refs.push(item.referencia);
          }
        }
      }
      console.log(`Region ${region}: found ${refs.length} property auction references from ${data.list.length} total results`);
    } else {
      console.log(`Region ${region}: unexpected API response format`);
    }
  } catch (error: any) {
    console.error(`Scan error for region ${region}:`, error.message);
  }

  return refs;
}

/**
 * Search all property types across e-leiloes.pt
 * Uses generic property search terms
 */
async function searchAllPropertyAuctions(page: number = 1): Promise<string[]> {
  const apiKey = process.env.SCRAPER_API_KEY;
  const refs: string[] = [];

  const searchTerms = ["apartamento", "moradia", "terreno", "lote", "armazém", "loja"];

  for (const term of searchTerms) {
    try {
      const searchUrl = `https://e-leiloes.pt/api/Eventos?q=${encodeURIComponent(term)}&estadoId=1&page=${page}&size=30`;
      const fetchUrl = apiKey
        ? `https://api.scraperapi.com/?api_key=${apiKey}&url=${encodeURIComponent(searchUrl)}&premium=true`
        : searchUrl;

      const response = await axios.get(fetchUrl, {
        timeout: 45000,
        headers: {
          "Accept": "application/json",
          "Accept-Language": "pt-PT,pt;q=0.9",
          "User-Agent": USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)],
        },
      });

      const data = typeof response.data === "string"
        ? JSON.parse(response.data)
        : response.data;

      if (data?.list && Array.isArray(data.list)) {
        const PROPERTY_TIPO_ID = 1;
        for (const item of data.list) {
          if (item.referencia && (item.tipoId === PROPERTY_TIPO_ID || !item.tipoId)) {
            refs.push(item.referencia);
          }
        }
      }

      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (error: any) {
      console.error(`Search error for term "${term}":`, error.message);
    }
  }

  return [...new Set(refs)];
}

/**
 * Check if an auction URL/reference already exists in the database
 */
async function isAlreadyImported(refOrUrl: string): Promise<boolean> {
  try {
    const properties = await storage.getProperties();
    const ref = refOrUrl.includes("/") ? refOrUrl.split("/").pop() || refOrUrl : refOrUrl;
    return properties.some(p =>
      p.sourceUrl?.includes(ref) ||
      (p.sourceUrl && ref.includes(p.sourceUrl.split("/").pop() || ""))
    );
  } catch {
    return false;
  }
}

/**
 * Import a single auction and optionally auto-publish
 */
async function importAndPublish(refOrUrl: string, autoPublish: boolean): Promise<{
  status: "imported" | "failed" | "duplicate";
  title?: string;
  error?: string;
  propertyId?: string;
}> {
  const url = refOrUrl.startsWith("http")
    ? refOrUrl
    : `https://e-leiloes.pt/evento/${refOrUrl}`;

  if (await isAlreadyImported(refOrUrl)) {
    return { status: "duplicate" };
  }

  const result = await importAuctionProperty(url);

  if (!result.success || !result.data) {
    return {
      status: "failed",
      error: result.error || "Failed to extract data",
      title: result.data?.title,
    };
  }

  if (autoPublish) {
    try {
      const property = await storage.createProperty({
        title: result.data.title,
        description: result.data.description || "",
        price: Number(result.data.currentPrice || result.data.basePrice) || 0,
        location: result.data.location,
        address: result.data.location,
        city: result.data.city || result.data.location,
        state: result.data.district || "Portugal",
        zipCode: "",
        propertyType: result.data.propertyType || "other",
        bedrooms: result.data.bedrooms ?? 0,
        bathrooms: result.data.bathrooms ?? 1,
        area: result.data.area ?? 0,
        features: [],
        images: result.data.images || [],
        originalImages: result.data.images || [],
        status: "available",
        type: "sale",
        isAuction: true,
        auctionStartPrice: Number(result.data.basePrice) || 0,
        auctionEndDate: result.data.auctionEndDate ? new Date(result.data.auctionEndDate) : null,
        sourceUrl: result.data.sourceUrl || url,
        sourceName: "e-leiloes.pt",
      });

      return {
        status: "imported",
        title: result.data.title,
        propertyId: property.id,
      };
    } catch (error: any) {
      return {
        status: "failed",
        title: result.data.title,
        error: `Publish failed: ${error.message}`,
      };
    }
  }

  return {
    status: "imported",
    title: result.data.title,
  };
}

/**
 * Bulk import from multiple URLs
 */
export async function bulkImportAuctions(
  urls: string[],
  autoPublish: boolean = true
): Promise<BulkImportResult> {
  const results: BulkImportResult = {
    total: urls.length,
    success: 0,
    failed: 0,
    results: [],
  };

  for (const url of urls) {
    const trimmedUrl = url.trim();
    if (!trimmedUrl) continue;

    try {
      const result = await importAndPublish(trimmedUrl, autoPublish);

      if (result.status === "imported") {
        results.success++;
      } else if (result.status === "duplicate") {
        results.results.push({
          url: trimmedUrl,
          status: "duplicate",
          title: result.title,
        });
        continue;
      } else {
        results.failed++;
      }

      results.results.push({
        url: trimmedUrl,
        status: result.status === "imported" ? "success" : "failed",
        title: result.title,
        error: result.error,
        propertyId: result.propertyId,
      });

      await new Promise(resolve => setTimeout(resolve, 3000));
    } catch (error: any) {
      results.failed++;
      results.results.push({
        url: trimmedUrl,
        status: "failed",
        error: error.message,
      });
    }
  }

  return results;
}

/**
 * Run automatic scan for new auctions using e-leiloes.pt API
 */
export async function runAutoScan(config?: ScanConfig): Promise<ScanResult> {
  if (isScanning) {
    return {
      totalFound: 0,
      imported: 0,
      failed: 0,
      skipped: 0,
      results: [{ url: "", status: "skipped", error: "Scan already in progress" }],
    };
  }

  isScanning = true;
  const scanConfig = config || currentConfig;

  const result: ScanResult = {
    totalFound: 0,
    imported: 0,
    failed: 0,
    skipped: 0,
    results: [],
  };

  try {
    console.log(`Starting auto-scan for regions: ${scanConfig.regions.join(", ")}`);

    const allRefs: Set<string> = new Set();

    for (const region of scanConfig.regions) {
      const refs = await searchAuctionsByRegion(region);
      refs.forEach(r => allRefs.add(r));
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    result.totalFound = allRefs.size;
    console.log(`Found ${result.totalFound} unique auction references across ${scanConfig.regions.length} regions`);

    for (const ref of allRefs) {
      try {
        const importResult = await importAndPublish(ref, scanConfig.autoPublish);

        if (importResult.status === "imported") {
          result.imported++;
          result.results.push({ url: `https://e-leiloes.pt/evento/${ref}`, status: "imported", title: importResult.title });
        } else if (importResult.status === "duplicate") {
          result.skipped++;
          result.results.push({ url: `https://e-leiloes.pt/evento/${ref}`, status: "skipped", title: importResult.title });
        } else {
          result.failed++;
          result.results.push({ url: `https://e-leiloes.pt/evento/${ref}`, status: "failed", error: importResult.error });
        }

        await new Promise(resolve => setTimeout(resolve, 4000));
      } catch (error: any) {
        result.failed++;
        result.results.push({ url: `https://e-leiloes.pt/evento/${ref}`, status: "failed", error: error.message });
      }
    }

    lastScanTime = new Date();
    lastScanResult = result;
    console.log(`Auto-scan complete: ${result.imported} imported, ${result.skipped} duplicates, ${result.failed} failed out of ${result.totalFound} found`);
  } catch (error: any) {
    console.error("Auto-scan error:", error.message);
  } finally {
    isScanning = false;
  }

  return result;
}

/**
 * Start scheduled auto-scanning
 */
export function startAutoScan(config?: ScanConfig): void {
  if (config) {
    currentConfig = { ...currentConfig, ...config };
  }

  stopAutoScan();

  const intervalMs = currentConfig.scanInterval * 60 * 1000;
  scanTimer = setInterval(() => {
    runAutoScan(currentConfig);
  }, intervalMs);

  console.log(`Auto-scan scheduled every ${currentConfig.scanInterval} minutes for regions: ${currentConfig.regions.join(", ")}`);
}

export function stopAutoScan(): void {
  if (scanTimer) {
    clearInterval(scanTimer);
    scanTimer = null;
    console.log("Auto-scan stopped");
  }
}

export function getScanStatus(): {
  isScanning: boolean;
  isScheduled: boolean;
  config: ScanConfig;
  lastScanTime: Date | null;
  lastScanResult: ScanResult | null;
} {
  return {
    isScanning,
    isScheduled: scanTimer !== null,
    config: currentConfig,
    lastScanTime,
    lastScanResult,
  };
}

export function updateScanConfig(config: Partial<ScanConfig>): ScanConfig {
  currentConfig = { ...currentConfig, ...config };
  return currentConfig;
}

export const auctionAutoScanner = {
  bulkImport: bulkImportAuctions,
  runScan: runAutoScan,
  startAutoScan,
  stopAutoScan,
  getStatus: getScanStatus,
  updateConfig: updateScanConfig,
};
