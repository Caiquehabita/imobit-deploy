/**
 * Auction Import Service
 * Scrapes e-leiloes.pt auction pages to extract property data
 * Uses multiple fallback strategies for reliable data extraction
 */

import axios from "axios";

const ALLOWED_DOMAINS = [
  "e-leiloes.pt",
  "www.e-leiloes.pt",
];

function isAllowedDomain(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ALLOWED_DOMAINS.some(domain => 
      parsed.hostname === domain || parsed.hostname.endsWith(`.${domain}`)
    );
  } catch {
    return false;
  }
}

export interface AuctionPropertyData {
  title: string;
  description: string;
  location: string;
  city: string;
  district: string;
  basePrice: number;
  currentPrice?: number;
  minBidIncrement?: number;
  propertyType: string;
  bedrooms?: number;
  bathrooms?: number;
  area?: number;
  auctionStartDate?: string;
  auctionEndDate?: string;
  images: string[];
  sourceUrl: string;
  sourceId: string;
  status: "active" | "ended" | "pending";
}

export interface ImportResult {
  success: boolean;
  data?: AuctionPropertyData;
  error?: string;
  fallbackRequired?: boolean;
}

function extractIdFromUrl(url: string): string | null {
  const patterns = [
    /e-leiloes\.pt\/evento\/([A-Z0-9]+)/i,
    /e-leiloes\.pt\/[^\/]+\/([A-Z0-9]+)/i,
    /([A-Z]{2}\d+)/i,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function parsePortuguesePrice(priceText: string): number {
  if (!priceText) return 0;
  
  let cleaned = priceText.replace(/[€\s]/g, "").trim();
  
  if (cleaned.includes(",")) {
    cleaned = cleaned.replace(/\./g, "").replace(",", ".");
  } else {
    cleaned = cleaned.replace(/\./g, "");
  }
  
  const result = parseFloat(cleaned);
  return isNaN(result) ? 0 : result;
}

function parsePortugueseDate(dateText: string): string | undefined {
  if (!dateText) return undefined;
  
  const cleaned = dateText.trim();
  
  const monthNames: Record<string, number> = {
    "janeiro": 0, "jan": 0,
    "fevereiro": 1, "fev": 1,
    "março": 2, "marco": 2, "mar": 2,
    "abril": 3, "abr": 3,
    "maio": 4, "mai": 4,
    "junho": 5, "jun": 5,
    "julho": 6, "jul": 6,
    "agosto": 7, "ago": 7,
    "setembro": 8, "set": 8,
    "outubro": 9, "out": 9,
    "novembro": 10, "nov": 10,
    "dezembro": 11, "dez": 11,
  };
  
  const numericMatch = cleaned.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (numericMatch) {
    const day = parseInt(numericMatch[1]);
    const month = parseInt(numericMatch[2]) - 1;
    const year = parseInt(numericMatch[3]);
    const date = new Date(year, month, day);
    if (!isNaN(date.getTime())) return date.toISOString();
  }
  
  const textMatch = cleaned.match(/(\d{1,2})\s*(?:de\s+)?(\w+)\s*(?:de\s+)?(\d{4})/i);
  if (textMatch) {
    const day = parseInt(textMatch[1]);
    const monthName = textMatch[2].toLowerCase();
    const year = parseInt(textMatch[3]);
    const month = monthNames[monthName];
    if (month !== undefined) {
      const date = new Date(year, month, day);
      if (!isNaN(date.getTime())) return date.toISOString();
    }
  }
  
  const directParse = new Date(cleaned);
  if (!isNaN(directParse.getTime())) return directParse.toISOString();
  
  return undefined;
}

function parsePropertyType(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes("apartamento") || /\bt[0-5]\b/.test(lower)) return "apartment";
  if (lower.includes("moradia") || lower.includes("vivenda") || lower.includes("casa")) return "house";
  if (lower.includes("terreno") || lower.includes("lote")) return "land";
  if (lower.includes("armazém") || lower.includes("armazem") || lower.includes("industrial")) return "warehouse";
  if (lower.includes("loja") || lower.includes("comercial") || lower.includes("escritório")) return "commercial";
  return "other";
}

function extractBedrooms(text: string): number | undefined {
  const patterns = [/T(\d)/i, /(\d)\s*quartos?/i, /(\d)\s*assoalhadas?/i];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return parseInt(match[1]);
  }
  return undefined;
}

function extractArea(text: string): number | undefined {
  const patterns = [
    /(\d+(?:[.,]\d+)?)\s*m[²2]/i,
    /área[:\s]+(\d+(?:[.,]\d+)?)/i,
    /(\d+(?:[.,]\d+)?)\s*metros?\s*quadrados?/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return parseFloat(match[1].replace(",", "."));
  }
  return undefined;
}

function extractLocation(text: string): { city: string; district: string } {
  const setubalCities = [
    "Setúbal", "Setubal", "Almada", "Seixal", "Barreiro", "Moita", "Montijo", 
    "Palmela", "Sesimbra", "Alcochete", "Grândola", "Santiago do Cacém",
    "Sines", "Alcácer do Sal", "Pinhal Novo"
  ];
  const lower = text.toLowerCase();
  for (const city of setubalCities) {
    if (lower.includes(city.toLowerCase())) return { city, district: "Setúbal" };
  }
  const lisboaCities = ["Lisboa", "Sintra", "Cascais", "Oeiras", "Amadora", "Loures", "Odivelas"];
  for (const city of lisboaCities) {
    if (lower.includes(city.toLowerCase())) return { city, district: "Lisboa" };
  }
  const portoCities = ["Porto", "Vila Nova de Gaia", "Matosinhos", "Maia"];
  for (const city of portoCities) {
    if (lower.includes(city.toLowerCase())) return { city, district: "Porto" };
  }
  return { city: "Portugal", district: "" };
}

function extractImages(content: string, baseUrl: string): string[] {
  const imagePatterns = [
    /https?:\/\/[^"'\s<>]+\.(?:jpg|jpeg|png|webp|gif)/gi,
    /src=["']([^"']+\.(?:jpg|jpeg|png|webp|gif))['"]/gi,
    /data-src=["']([^"']+\.(?:jpg|jpeg|png|webp|gif))['"]/gi,
  ];

  const images: Set<string> = new Set();
  for (const pattern of imagePatterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      let imgUrl = match[1] || match[0];
      if (imgUrl.startsWith("//")) imgUrl = "https:" + imgUrl;
      else if (imgUrl.startsWith("/")) {
        try {
          const base = new URL(baseUrl);
          imgUrl = base.origin + imgUrl;
        } catch {}
      }
      if (imgUrl.startsWith("http") && 
          !imgUrl.includes("logo") && 
          !imgUrl.includes("icon") &&
          !imgUrl.includes("avatar") &&
          !imgUrl.includes("banner") &&
          !imgUrl.includes("favicon")) {
        images.add(imgUrl);
      }
    }
  }
  return Array.from(images).slice(0, 30);
}

function extractPrice(text: string): number {
  const patterns = [
    /valor\s*(?:base|mínimo|minimo)?[:\s]*€?\s*(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})?)\s*€?/i,
    /preço[:\s]*€?\s*(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})?)\s*€?/i,
    /(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)\s*€/,
    /€\s*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)/,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) return parsePortuguesePrice(match[1]);
  }
  return 0;
}

function extractAuctionDates(text: string): { start?: string; end?: string } {
  const result: { start?: string; end?: string } = {};
  const startPatterns = [
    /início[:\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
    /abertura[:\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
  ];
  const endPatterns = [
    /fim[:\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
    /encerramento[:\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
    /termina[:\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
  ];
  for (const pattern of startPatterns) {
    const match = text.match(pattern);
    if (match) { result.start = parsePortugueseDate(match[1]); break; }
  }
  for (const pattern of endPatterns) {
    const match = text.match(pattern);
    if (match) { result.end = parsePortugueseDate(match[1]); break; }
  }
  return result;
}

function extractTitleFromContent(content: string): string | null {
  const patterns = [
    /<h1[^>]*>([^<]+)<\/h1>/i,
    /<title>([^<]+)<\/title>/i,
    /class="[^"]*title[^"]*"[^>]*>([^<]+)</i,
    /og:title[^>]*content="([^"]+)"/i,
  ];
  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match && match[1]) return cleanText(match[1]);
  }
  return null;
}

function extractDescriptionFromContent(content: string): string | null {
  const patterns = [
    /<meta[^>]*name="description"[^>]*content="([^"]+)"/i,
    /<meta[^>]*property="og:description"[^>]*content="([^"]+)"/i,
    /class="[^"]*description[^"]*"[^>]*>([^<]{50,})</i,
  ];
  for (const pattern of patterns) {
    const match = content.match(pattern);
    if (match && match[1]) return cleanText(match[1]);
  }
  return null;
}

function cleanText(text: string): string {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .trim();
}

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Safari/605.1.15",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:123.0) Gecko/20100101 Firefox/123.0",
];

/**
 * Strategy 0 (Primary): Combined e-leiloes.pt JSON APIs
 * Uses TWO API endpoints for maximum data extraction:
 * 1. Search API (/api/Eventos?q={ref}) - returns FULL data: title, photos, location, type
 * 2. Detail API (/api/Eventos/{ref}/) - returns financial data: current bid, dates, status
 * The detail API returns informacaoMinima=true for unauthenticated users,
 * but the search/list API returns complete data including photos and location.
 */
async function scrapeWithDirectAPI(url: string): Promise<ImportResult> {
  const sourceId = extractIdFromUrl(url);
  if (!sourceId) {
    return { success: false, error: "URL inválida", fallbackRequired: true };
  }

  const apiKey = process.env.SCRAPER_API_KEY;

  const tipologiaMap: Record<number, string> = {
    1: "T0", 2: "T1", 3: "T2", 4: "T3", 5: "T4", 6: "T5", 7: "T6+",
  };
  const tipoMap: Record<number, string> = {
    1: "other", 2: "other", 3: "other", 4: "other", 5: "other", 6: "other",
  };
  const subtipoMap: Record<number, string> = {
    1: "apartment", 2: "apartment", 3: "apartment", 4: "apartment",
    5: "land", 6: "land",
    7: "house", 8: "house",
    9: "other", 10: "other",
    11: "warehouse", 12: "warehouse",
    13: "commercial", 14: "commercial", 15: "commercial",
    16: "garage", 17: "garage",
    18: "house", 19: "house",
    20: "other", 21: "other",
    32: "other", 33: "other", 34: "other",
    37: "other",
  };
  const subtipoNames: Record<number, string> = {
    1: "Apartamento", 2: "Fração Autónoma", 3: "Andar", 4: "Apartamento",
    5: "Terreno", 6: "Lote de Terreno",
    7: "Moradia", 8: "Prédio",
    9: "Veículo Ligeiro", 10: "Veículo",
    11: "Armazém", 12: "Pavilhão",
    13: "Loja", 14: "Escritório", 15: "Espaço Comercial",
    16: "Garagem", 17: "Lugar de Estacionamento",
    18: "Quinta", 19: "Vivenda",
    20: "Mobiliário", 21: "Equipamento",
    32: "Máquina", 33: "Ferramenta", 34: "Direitos",
    37: "Quinhão Hereditário",
  };

  let listItem: any = null;
  let detailItem: any = null;

  // Step 1: Search API for complete data (title, photo, location, type)
  try {
    const searchApiUrl = `https://e-leiloes.pt/api/Eventos?q=${sourceId}&page=1&size=5`;
    const searchFetchUrl = apiKey
      ? `https://api.scraperapi.com/?api_key=${apiKey}&url=${encodeURIComponent(searchApiUrl)}&premium=true`
      : searchApiUrl;

    console.log(`🔍 API Pesquisa: A buscar ${sourceId} na listagem...`);

    const searchResponse = await axios.get(searchFetchUrl, {
      timeout: 30000,
      headers: {
        "Accept": "application/json",
        "Accept-Language": "pt-PT,pt;q=0.9",
        "User-Agent": USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)],
      },
    });

    const searchJson = typeof searchResponse.data === "string"
      ? JSON.parse(searchResponse.data)
      : searchResponse.data;

    if (searchJson?.list && Array.isArray(searchJson.list)) {
      listItem = searchJson.list.find(
        (item: any) => item.referencia === sourceId
      );

      if (!listItem && searchJson.list.length === 1) {
        listItem = searchJson.list[0];
      }

      if (listItem) {
        console.log(`✅ API Pesquisa: encontrou "${listItem.titulo}" em ${listItem.moradaConcelho || "?"}, ${listItem.moradaDistrito || "?"}, foto: ${listItem.capa ? "sim" : "não"}`);
      } else {
        console.log(`⚠️ API Pesquisa: ${searchJson.list.length} resultados mas nenhum com referência ${sourceId}`);
      }
    }
  } catch (error: any) {
    console.log(`⚠️ API Pesquisa falhou: ${error.message}`);
  }

  // Step 2: Detail API for financial data (current bid, dates, agent info)
  try {
    const detailApiUrl = `https://e-leiloes.pt/api/Eventos/${sourceId}/`;
    const detailFetchUrl = apiKey
      ? `https://api.scraperapi.com/?api_key=${apiKey}&url=${encodeURIComponent(detailApiUrl)}&premium=true`
      : detailApiUrl;

    console.log(`🔌 API Detalhe: A buscar dados financeiros de ${sourceId}...`);

    const detailResponse = await axios.get(detailFetchUrl, {
      timeout: 30000,
      headers: {
        "Accept": "application/json",
        "Accept-Language": "pt-PT,pt;q=0.9",
        "User-Agent": USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)],
      },
    });

    const detailJson = typeof detailResponse.data === "string"
      ? JSON.parse(detailResponse.data)
      : detailResponse.data;

    if (detailJson?.item) {
      detailItem = detailJson.item;
      console.log(`✅ API Detalhe: lance actual €${detailItem.lanceAtual || 0}, gestor: ${detailItem.gestorNome || "?"}`);
    }
  } catch (error: any) {
    console.log(`⚠️ API Detalhe falhou: ${error.message}`);
  }

  // Need at least one source
  if (!listItem && !detailItem) {
    console.log("❌ Ambas APIs falharam");
    return { success: false, error: "APIs do e-leiloes.pt indisponíveis", fallbackRequired: true };
  }

  // Merge data from both sources (list has richer content, detail has financial)
  const merged = { ...detailItem, ...listItem };
  const detail = detailItem || {};

  // Title
  const title = merged.titulo ||
    (merged.subtipo ? `${merged.subtipo} - ${sourceId}` : `Leilão ${sourceId}`);

  // Description - build a rich description from available data
  const descParts: string[] = [];
  if (merged.descricao) descParts.push(merged.descricao);
  if (merged.descPredial) descParts.push(merged.descPredial);
  if (!descParts.length) {
    const typeLabel = merged.subtipoId && subtipoNames[merged.subtipoId]
      ? subtipoNames[merged.subtipoId]
      : (merged.tipoId && tipoMap[merged.tipoId]) || "Imóvel";
    const tipLabel = merged.tipologiaId && tipologiaMap[merged.tipologiaId]
      ? ` ${tipologiaMap[merged.tipologiaId]}` : "";
    const locLabel = [merged.moradaFreguesia, merged.moradaConcelho, merged.moradaDistrito].filter(Boolean).join(", ");
    descParts.push(
      `${typeLabel}${tipLabel} em leilão online.` +
      (locLabel ? ` Localização: ${locLabel}.` : "") +
      ` Referência: ${sourceId}.` +
      ` Valor base: €${(merged.valorBase || 0).toLocaleString("pt-PT")}.`
    );
  }
  if (detail.gestorNome) {
    descParts.push(`Agente de Execução: ${detail.gestorNome}.`);
  }
  if (detail.gestorComarca) {
    descParts.push(`Comarca: ${detail.gestorComarca}.`);
  }
  const description = descParts.join(" ");

  // Location
  const locationParts = [
    merged.morada, merged.moradaFreguesia, merged.moradaConcelho, merged.moradaDistrito
  ].filter(Boolean);
  const location = locationParts.join(", ") || "Portugal";
  const city = merged.moradaConcelho || merged.moradaFreguesia || "";
  const district = merged.moradaDistrito || "";

  // Property type - subtipoId is more specific than tipoId
  let propertyType = "other";
  if (merged.subtipoId && subtipoMap[merged.subtipoId]) {
    propertyType = subtipoMap[merged.subtipoId];
  } else if (merged.tipoId && tipoMap[merged.tipoId] && tipoMap[merged.tipoId] !== "other") {
    propertyType = tipoMap[merged.tipoId];
  }
  if (propertyType === "other" && title) {
    const parsed = parsePropertyType(title);
    if (parsed && parsed !== "other") propertyType = parsed;
  }
  if (propertyType === "other" && description) {
    const parsed = parsePropertyType(description);
    if (parsed && parsed !== "other") propertyType = parsed;
  }

  // Bedrooms from tipologia
  let bedrooms: number | undefined;
  if (merged.tipologiaId && tipologiaMap[merged.tipologiaId]) {
    const match = tipologiaMap[merged.tipologiaId].match(/T(\d)/);
    if (match) bedrooms = parseInt(match[1]);
  }
  if (!bedrooms) {
    bedrooms = extractBedrooms(title + " " + description);
  }

  // Area
  const area = merged.areaTotal || merged.areaUtilPrivativa ||
    extractArea(title + " " + description);

  // Images - the capa (cover) from the list API is the key photo
  const images: string[] = [];
  const siteBase = "https://e-leiloes.pt/";
  if (merged.capa) {
    const capaUrl = merged.capa.startsWith("http") ? merged.capa : siteBase + merged.capa;
    images.push(capaUrl);
  }
  if (merged.fotos && Array.isArray(merged.fotos)) {
    for (const foto of merged.fotos) {
      const fotoPath = typeof foto === "string" ? foto : foto?.path || foto?.url || foto?.ficheiro;
      if (fotoPath) {
        const fotoUrl = fotoPath.startsWith("http") ? fotoPath : siteBase + fotoPath;
        if (!images.includes(fotoUrl)) images.push(fotoUrl);
      }
    }
  }
  if (merged.saleImage) {
    const saleUrl = merged.saleImage.startsWith("http") ? merged.saleImage : siteBase + merged.saleImage;
    if (!images.includes(saleUrl)) images.push(saleUrl);
  }

  // Status
  const status = (merged.cancelado || merged.terminado) ? "ended" :
    merged.iniciado ? "active" : "pending";

  // Financial data from detail API (more accurate)
  const valorBase = detail.valorBase || merged.valorBase || 0;
  const lanceAtual = detail.lanceAtual || merged.lanceAtual || 0;

  const data: AuctionPropertyData = {
    title,
    description,
    location,
    city,
    district,
    basePrice: valorBase,
    currentPrice: lanceAtual > 0 ? lanceAtual : valorBase,
    propertyType,
    bedrooms,
    area,
    auctionStartDate: detail.dataInicio || merged.dataInicio,
    auctionEndDate: detail.dataFim || merged.dataFim || detail.dataFimInicial,
    images: images.slice(0, 30),
    sourceUrl: url,
    sourceId,
    status,
  };

  const hasGoodData = data.basePrice > 0 || data.title !== `Leilão ${sourceId}` || data.images.length > 0;
  if (!hasGoodData) {
    console.log("⚠️ API Combinada: dados insuficientes");
    return { success: true, data };
  }

  console.log(`✅ API Combinada: "${data.title}", ${data.city || data.district || "?"}, €${data.basePrice}, ${data.images.length} foto(s)`);
  return { success: true, data };
}

/**
 * Strategy 1: ScraperAPI HTML - bypasses Cloudflare with premium proxies
 */
async function scrapeWithScraperAPI(url: string): Promise<ImportResult> {
  const sourceId = extractIdFromUrl(url);
  if (!sourceId) {
    return { success: false, error: "URL inválida", fallbackRequired: true };
  }

  const apiKey = process.env.SCRAPER_API_KEY;
  if (!apiKey) {
    console.log("⚠️ SCRAPER_API_KEY não configurada, a saltar ScraperAPI");
    return { success: false, error: "ScraperAPI não configurada", fallbackRequired: true };
  }

  const attempts = [
    { render: "true", label: "render" },
    { render: "false", label: "basic" },
  ];

  for (const attempt of attempts) {
    try {
      console.log(`🚀 ScraperAPI [${attempt.label}]: A extrair ${url}`);
      
      const params = new URLSearchParams({
        api_key: apiKey,
        url: url,
        render: attempt.render,
      });
      
      const scraperUrl = `https://api.scraperapi.com/?${params.toString()}`;
      
      const response = await axios.get(scraperUrl, {
        timeout: 90000,
        maxRedirects: 5,
        headers: {
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "pt-PT,pt;q=0.9",
        },
      });

      if (response.status !== 200) {
        console.log(`⚠️ ScraperAPI [${attempt.label}]: status ${response.status}`);
        continue;
      }

      const html = response.data as string;
      
      if (!html || html.length < 200) {
        console.log(`⚠️ ScraperAPI [${attempt.label}]: resposta vazia`);
        continue;
      }

      console.log(`🚀 ScraperAPI [${attempt.label}]: obteve ${html.length} caracteres`);
      const result = parseHtmlContent(html, url, sourceId);
      if (result.success) return result;
      console.log(`⚠️ ScraperAPI [${attempt.label}]: parsing falhou`);

    } catch (error: any) {
      const status = error.response?.status;
      const body = typeof error.response?.data === "string" ? error.response.data.substring(0, 200) : JSON.stringify(error.response?.data || "").substring(0, 200);
      console.error(`❌ ScraperAPI [${attempt.label}] erro: ${status || error.code || error.message} - ${body}`);
      
      if (status === 401) {
        return { success: false, error: "Chave ScraperAPI inválida. Verifique a chave no painel scraperapi.com", fallbackRequired: true };
      }
      if (status === 403) {
        console.log(`⚠️ ScraperAPI [${attempt.label}]: 403 - a tentar próximo modo...`);
        continue;
      }
      if (status === 429) {
        return { success: false, error: "ScraperAPI: limite de pedidos excedido. Tente mais tarde.", fallbackRequired: true };
      }
    }
  }

  return { success: false, error: "ScraperAPI: todos os modos falharam", fallbackRequired: true };
}

/**
 * Strategy 1: Direct HTTP scraping with realistic browser headers
 */
async function scrapeDirectly(url: string): Promise<ImportResult> {
  const sourceId = extractIdFromUrl(url);
  if (!sourceId) {
    return { success: false, error: "URL inválida", fallbackRequired: true };
  }

  const userAgent = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];

  try {
    console.log(`🌐 Scraping directo: ${url}`);
    
    const response = await axios.get(url, {
      headers: {
        "User-Agent": userAgent,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
        "Accept-Language": "pt-PT,pt;q=0.9,en-US;q=0.8,en;q=0.7",
        "Accept-Encoding": "gzip, deflate, br",
        "Cache-Control": "no-cache",
        "Pragma": "no-cache",
        "Sec-Ch-Ua": '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
        "Sec-Ch-Ua-Mobile": "?0",
        "Sec-Ch-Ua-Platform": '"Windows"',
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
        "Sec-Fetch-User": "?1",
        "Upgrade-Insecure-Requests": "1",
        "Referer": "https://www.google.com/",
      },
      timeout: 20000,
      maxRedirects: 5,
      validateStatus: (status) => status < 500,
    });

    if (response.status === 403) {
      console.log("⚠️ Scraping directo: 403 Forbidden");
      return { success: false, error: "Acesso bloqueado pelo site", fallbackRequired: true };
    }

    const html = response.data as string;
    
    if (!html || html.length < 200) {
      return { success: false, error: "Página vazia ou inválida", fallbackRequired: true };
    }

    if (html.includes("cf-browser-verification") || html.includes("challenge-platform") || html.includes("cf-turnstile")) {
      console.log("⚠️ Cloudflare protection detected");
      return { success: false, error: "Site protegido por Cloudflare", fallbackRequired: true };
    }

    return parseHtmlContent(html, url, sourceId);

  } catch (error: any) {
    console.error("❌ Scraping directo erro:", error.message);
    
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return { success: false, error: "Tempo limite excedido", fallbackRequired: true };
    }
    if (error.response?.status === 403) {
      return { success: false, error: "Acesso bloqueado (403)", fallbackRequired: true };
    }
    return { success: false, error: `Erro: ${error.message}`, fallbackRequired: true };
  }
}

/**
 * Strategy 2: Use Firecrawl API via RapidAPI
 */
async function scrapeWithFirecrawl(url: string): Promise<ImportResult> {
  const sourceId = extractIdFromUrl(url);
  if (!sourceId) {
    return { success: false, error: "URL inválida", fallbackRequired: true };
  }

  const rapidApiKey = process.env.RAPIDAPI_KEY;
  if (!rapidApiKey) {
    console.log("⚠️ RAPIDAPI_KEY não configurada, a saltar Firecrawl");
    return { success: false, error: "API não configurada", fallbackRequired: true };
  }

  try {
    console.log(`🔥 Firecrawl: A extrair dados de ${url}`);
    
    const response = await axios.post(
      "https://firecrawl-mcp.p.rapidapi.com/scrape",
      { 
        url,
        formats: ["html", "markdown"],
      },
      {
        headers: {
          "Content-Type": "application/json",
          "x-rapidapi-host": "firecrawl-mcp.p.rapidapi.com",
          "x-rapidapi-key": rapidApiKey,
        },
        timeout: 45000,
      }
    );

    const result = response.data;
    if (!result || (!result.data && !result.html && !result.markdown && !result.content)) {
      console.log("⚠️ Firecrawl: resposta vazia");
      return { success: false, error: "Resposta vazia do Firecrawl", fallbackRequired: true };
    }

    const content = result.data?.html || result.data?.markdown || result.html || result.markdown || result.content || JSON.stringify(result);
    console.log(`🔥 Firecrawl: obteve ${content.length} caracteres`);

    return parseHtmlContent(content, url, sourceId);

  } catch (error: any) {
    console.error("❌ Firecrawl erro:", error.response?.status, error.message);
    return { success: false, error: `Firecrawl falhou: ${error.message}`, fallbackRequired: true };
  }
}

/**
 * Strategy 3: Use Google Cache as fallback  
 */
async function scrapeViaGoogleCache(url: string): Promise<ImportResult> {
  const sourceId = extractIdFromUrl(url);
  if (!sourceId) {
    return { success: false, error: "URL inválida", fallbackRequired: true };
  }

  try {
    console.log(`📦 Google Cache: a tentar para ${url}`);
    const cacheUrl = `https://webcache.googleusercontent.com/search?q=cache:${encodeURIComponent(url)}`;
    
    const response = await axios.get(cacheUrl, {
      headers: {
        "User-Agent": USER_AGENTS[0],
        "Accept": "text/html",
        "Accept-Language": "pt-PT,pt;q=0.9",
      },
      timeout: 15000,
      validateStatus: (status) => status < 500,
    });

    if (response.status !== 200 || !response.data) {
      return { success: false, error: "Cache não disponível", fallbackRequired: true };
    }

    return parseHtmlContent(response.data as string, url, sourceId);
  } catch (error: any) {
    console.error("❌ Google Cache erro:", error.message);
    return { success: false, error: "Cache não disponível", fallbackRequired: true };
  }
}

/**
 * Check if HTML content is actually from the target site (not a redirect/proxy page)
 */
function isContentFromTargetSite(html: string, url: string): boolean {
  const irrelevantTitles = ["google search", "google", "not found", "error", "403", "access denied", "captcha"];
  const title = extractTitleFromContent(html)?.toLowerCase() || "";
  
  for (const t of irrelevantTitles) {
    if (title === t || title.startsWith(t)) return false;
  }
  
  if (url.includes("e-leiloes.pt") && !html.includes("e-leiloes") && !html.includes("leilão") && !html.includes("leilao")) {
    return false;
  }
  
  return true;
}

/**
 * Parse HTML content and extract auction property data
 */
function parseHtmlContent(html: string, url: string, sourceId: string): ImportResult {
  if (!isContentFromTargetSite(html, url)) {
    console.log("⚠️ Conteúdo não é do site alvo, a descartar");
    return {
      success: false,
      error: "O conteúdo obtido não corresponde ao site do leilão.",
      fallbackRequired: true,
    };
  }

  const title = extractTitleFromContent(html) || `Leilão ${sourceId}`;
  const description = extractDescriptionFromContent(html) || "";
  const fullText = title + " " + description + " " + html;
  
  const { city, district } = extractLocation(fullText);
  const propertyType = parsePropertyType(fullText);
  const bedrooms = extractBedrooms(fullText);
  const area = extractArea(fullText);
  const basePrice = extractPrice(fullText);
  const images = extractImages(html, url);
  const auctionDates = extractAuctionDates(fullText);

  const data: AuctionPropertyData = {
    title: cleanText(title).substring(0, 200),
    description: cleanText(description).substring(0, 2000) || `Imóvel em leilão - ${sourceId}`,
    location: city,
    city,
    district,
    basePrice,
    currentPrice: basePrice,
    propertyType,
    bedrooms,
    area,
    auctionStartDate: auctionDates.start,
    auctionEndDate: auctionDates.end,
    images: Array.isArray(images) ? images.slice(0, 30) : [],
    sourceUrl: url,
    sourceId,
    status: "active",
  };

  const hasUsefulData = data.title !== `Leilão ${sourceId}` || data.basePrice > 0 || data.images.length > 0;
  
  if (!hasUsefulData) {
    return {
      success: false,
      error: "Não foi possível extrair dados úteis da página. O site pode ter proteção anti-bot. Use a entrada manual.",
      fallbackRequired: true,
      data,
    };
  }

  console.log(`✅ Dados extraídos: ${data.title}, ${data.city}, €${data.basePrice}, ${data.images.length} imagens`);
  return { success: true, data };
}

/**
 * Main import function - tries multiple strategies in sequence
 */
export async function importAuctionProperty(url: string): Promise<ImportResult> {
  const normalizedUrl = url.trim();

  if (!normalizedUrl) {
    return { success: false, error: "URL não fornecida", fallbackRequired: true };
  }

  let fullUrl = normalizedUrl;
  
  if (normalizedUrl.startsWith("http://") || normalizedUrl.startsWith("https://")) {
    if (!isAllowedDomain(normalizedUrl)) {
      return { success: false, error: "Domínio não permitido. Apenas e-leiloes.pt é suportado.", fallbackRequired: true };
    }
  } else {
    const sourceId = extractIdFromUrl(normalizedUrl);
    if (sourceId && /^[A-Z]{2}\d+$/i.test(sourceId)) {
      fullUrl = `https://e-leiloes.pt/evento/${sourceId}`;
    } else {
      return { success: false, error: "URL inválida. Use: https://e-leiloes.pt/evento/LO1234567890", fallbackRequired: true };
    }
  }

  console.log(`\n🔍 Importação de leilão: ${fullUrl}`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  let lastResult: ImportResult | null = null;

  // Strategy 0 (Primary): Direct JSON API - fastest and most reliable
  console.log("📋 Estratégia 0: API directa e-leiloes.pt...");
  const apiResult = await scrapeWithDirectAPI(fullUrl);
  if (apiResult.success && apiResult.data && apiResult.data.basePrice > 0) {
    console.log("✅ Estratégia 0 funcionou!");
    return apiResult;
  }
  if (apiResult.success && apiResult.data) {
    console.log("⚠️ Estratégia 0: dados parciais obtidos, a tentar mais...");
    lastResult = apiResult;
  } else {
    console.log(`⚠️ Estratégia 0 falhou: ${apiResult.error}`);
  }

  // Strategy 1: ScraperAPI HTML - for rendered content
  if (process.env.SCRAPER_API_KEY) {
    console.log("📋 Estratégia 1: ScraperAPI HTML...");
    const scraperResult = await scrapeWithScraperAPI(fullUrl);
    if (scraperResult.success) {
      console.log("✅ Estratégia 1 funcionou!");
      return scraperResult;
    }
    console.log(`⚠️ Estratégia 1 falhou: ${scraperResult.error}`);
    lastResult = lastResult || scraperResult;
  }

  // Strategy 2: Direct scraping
  console.log("📋 Estratégia 2: Scraping directo...");
  const directResult = await scrapeDirectly(fullUrl);
  if (directResult.success) {
    console.log("✅ Estratégia 2 funcionou!");
    return directResult;
  }
  console.log(`⚠️ Estratégia 2 falhou: ${directResult.error}`);
  lastResult = lastResult || directResult;

  // Strategy 3: Firecrawl API
  if (process.env.RAPIDAPI_KEY) {
    console.log("📋 Estratégia 3: Firecrawl API...");
    const firecrawlResult = await scrapeWithFirecrawl(fullUrl);
    if (firecrawlResult.success) {
      console.log("✅ Estratégia 3 funcionou!");
      return firecrawlResult;
    }
    console.log(`⚠️ Estratégia 3 falhou: ${firecrawlResult.error}`);
  }

  // Strategy 4: Google Cache
  console.log("📋 Estratégia 4: Google Cache...");
  const cacheResult = await scrapeViaGoogleCache(fullUrl);
  if (cacheResult.success) {
    console.log("✅ Estratégia 4 funcionou!");
    return cacheResult;
  }
  console.log(`⚠️ Estratégia 4 falhou: ${cacheResult.error}`);

  // If we have partial data from API, return it
  if (lastResult?.success && lastResult.data) {
    console.log("📋 A devolver dados parciais da API");
    return lastResult;
  }

  // All strategies failed
  console.log("❌ Todas as estratégias falharam");
  
  const sourceId = extractIdFromUrl(fullUrl);
  
  return {
    success: false,
    error: "Não foi possível importar automaticamente. O site e-leiloes.pt tem proteção anti-bot ativa. Por favor, use a entrada manual para adicionar os dados do leilão.",
    fallbackRequired: true,
    data: lastResult?.data || {
      title: "",
      description: "",
      location: "",
      city: "",
      district: "",
      basePrice: 0,
      propertyType: "other",
      images: [],
      sourceUrl: fullUrl,
      sourceId: sourceId || "",
      status: "active" as const,
    },
  };
}

export function validateAuctionUrl(url: string): { valid: boolean; error?: string } {
  if (!url || !url.trim()) {
    return { valid: false, error: "URL é obrigatória" };
  }

  const normalizedUrl = url.trim();
  
  if (normalizedUrl.startsWith("http://") || normalizedUrl.startsWith("https://")) {
    if (!isAllowedDomain(normalizedUrl)) {
      return { valid: false, error: "Domínio não permitido. Apenas e-leiloes.pt é suportado." };
    }
  }

  const sourceId = extractIdFromUrl(url);
  if (!sourceId) {
    return { valid: false, error: "Formato de URL inválido. Use: https://e-leiloes.pt/evento/LO1234567890" };
  }

  return { valid: true };
}

export const auctionImportService = {
  import: importAuctionProperty,
  validate: validateAuctionUrl,
  extractId: extractIdFromUrl,
};
