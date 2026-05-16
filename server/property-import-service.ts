import axios from "axios";

export interface PropertyImportData {
  title: string;
  description: string;
  location: string;
  city: string;
  state: string;
  price: number;
  propertyType: string;
  bedrooms: number;
  bathrooms: number;
  area: number;
  images: string[];
  features: string[];
  sourceUrl: string;
  sourceName: string;
  address?: string;
  zipCode?: string;
}

export interface PropertyImportResult {
  success: boolean;
  data?: PropertyImportData;
  error?: string;
  strategy?: string;
}

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

function detectSite(url: string): string {
  const host = new URL(url).hostname.toLowerCase();
  if (host.includes("idealista")) return "idealista";
  if (host.includes("remax")) return "remax";
  if (host.includes("era.pt")) return "era";
  if (host.includes("century21")) return "century21";
  if (host.includes("imovirtual")) return "imovirtual";
  if (host.includes("casa.sapo") || host.includes("casasapo")) return "sapo";
  if (host.includes("supercasa")) return "supercasa";
  if (host.includes("custojusto")) return "custojusto";
  if (host.includes("olx")) return "olx";
  if (host.includes("iad-portugal") || host.includes("iad.pt")) return "iad";
  if (host.includes("kwportugal") || host.includes("kw.com")) return "kw";
  if (host.includes("tapimoveis")) return "tapimoveis";
  return "generic";
}

function cleanHtmlDescription(text: string): string {
  return text
    .replace(/&lt;br\s*\/?&gt;/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/&lt;[^&]*&gt;/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map(l => l.trim())
    .join("\n")
    .trim();
}

function parsePortuguesePrice(text: string): number {
  if (!text) return 0;
  let cleaned = text.replace(/[€\s\u00a0]/g, "").trim();
  if (cleaned.includes(",")) {
    cleaned = cleaned.replace(/\./g, "").replace(",", ".");
  } else {
    cleaned = cleaned.replace(/\.(?=\d{3})/g, "");
  }
  const result = parseFloat(cleaned);
  return isNaN(result) ? 0 : Math.round(result);
}

function parsePropertyType(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes("apartamento") || /\bt[0-5]\b/.test(lower)) return "apartment";
  if (lower.includes("moradia") || lower.includes("vivenda") || lower.includes("casa")) return "house";
  if (lower.includes("terreno") || lower.includes("lote")) return "land";
  if (lower.includes("armazem") || lower.includes("armazém") || lower.includes("industrial")) return "warehouse";
  if (lower.includes("loja") || lower.includes("comercial") || lower.includes("escritorio") || lower.includes("escritório")) return "commercial";
  if (lower.includes("garagem") || lower.includes("estacionamento")) return "other";
  if (lower.includes("quinta") || lower.includes("herdade")) return "house";
  return "apartment";
}

function extractBedrooms(text: string): number {
  const patterns = [
    /T(\d)/i,
    /(\d)\s*quartos?/i,
    /(\d)\s*assoalhadas?/i,
    /(\d)\s*bedrooms?/i,
    /tipologia[:\s]*T(\d)/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return parseInt(m[1]);
  }
  return 0;
}

function extractBathrooms(text: string): number {
  const patterns = [
    /(\d)\s*casas?\s*de\s*banho/i,
    /(\d)\s*wc/i,
    /(\d)\s*bathrooms?/i,
    /wc[:\s]*(\d)/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return parseInt(m[1]);
  }
  return 0;
}

function extractArea(text: string): number {
  const patterns = [
    /(\d+(?:[.,]\d+)?)\s*m[²2]/i,
    /area[:\s]*(\d+(?:[.,]\d+)?)/i,
    /(\d+(?:[.,]\d+)?)\s*metros?\s*quadrados?/i,
    /area\s*(?:util|bruta|total)?[:\s]*(\d+)/i,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) return Math.round(parseFloat(m[1].replace(",", ".")));
  }
  return 0;
}

function extractLocation(text: string): { city: string; state: string } {
  const setubalCities = [
    "Setúbal", "Setubal", "Almada", "Seixal", "Barreiro", "Moita", "Montijo",
    "Palmela", "Sesimbra", "Alcochete", "Grândola", "Santiago do Cacém",
    "Sines", "Alcácer do Sal", "Pinhal Novo", "Azeitão", "Quinta do Conde",
    "Amora", "Corroios", "Arrentela", "Paio Pires", "Fernão Ferro",
    "Costa da Caparica", "Charneca da Caparica", "Sobreda", "Laranjeiro",
    "Feijó", "Cacilhas", "Cova da Piedade", "Pragal", "Trafaria",
  ];
  const lower = text.toLowerCase();
  for (const city of setubalCities) {
    if (lower.includes(city.toLowerCase())) return { city, state: "Setúbal" };
  }
  const lisboaCities = ["Lisboa", "Sintra", "Cascais", "Oeiras", "Amadora", "Loures", "Odivelas", "Vila Franca de Xira", "Mafra"];
  for (const city of lisboaCities) {
    if (lower.includes(city.toLowerCase())) return { city, state: "Lisboa" };
  }
  return { city: "Portugal", state: "" };
}

function extractImages(html: string, baseUrl: string): string[] {
  const images: string[] = [];
  const seen = new Set<string>();

  const ogImageMatch = html.match(/<meta\s+(?:property|name)="og:image"\s+content="([^"]+)"/gi);
  if (ogImageMatch) {
    for (const m of ogImageMatch) {
      const urlMatch = m.match(/content="([^"]+)"/);
      if (urlMatch) {
        const url = resolveUrl(urlMatch[1], baseUrl);
        if (url && !seen.has(url)) { seen.add(url); images.push(url); }
      }
    }
  }

  const imgPatterns = [
    /<img[^>]+src="([^"]+)"[^>]*(?:class|data)[^>]*(?:gallery|slider|carousel|photo|property|detail|main|hero)/gi,
    /<img[^>]+(?:class|data)[^>]*(?:gallery|slider|carousel|photo|property|detail|main|hero)[^>]*src="([^"]+)"/gi,
    /data-src="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/gi,
    /data-lazy="([^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/gi,
    /src="(https?:\/\/[^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/gi,
  ];

  for (const pattern of imgPatterns) {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      const url = resolveUrl(match[1], baseUrl);
      if (url && !seen.has(url) && isPropertyImage(url)) {
        seen.add(url);
        images.push(url);
      }
    }
  }

  const jsonLdMatch = html.match(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi);
  if (jsonLdMatch) {
    for (const block of jsonLdMatch) {
      try {
        const content = block.replace(/<\/?script[^>]*>/gi, "");
        const json = JSON.parse(content);
        const extractFromObj = (obj: any) => {
          if (obj?.image) {
            const imgs = Array.isArray(obj.image) ? obj.image : [obj.image];
            for (const img of imgs) {
              const url = typeof img === "string" ? img : img?.url;
              if (url && !seen.has(url)) { seen.add(url); images.push(url); }
            }
          }
          if (obj?.photo) {
            const photos = Array.isArray(obj.photo) ? obj.photo : [obj.photo];
            for (const p of photos) {
              const url = typeof p === "string" ? p : p?.contentUrl || p?.url;
              if (url && !seen.has(url)) { seen.add(url); images.push(url); }
            }
          }
        };
        if (Array.isArray(json)) json.forEach(extractFromObj);
        else extractFromObj(json);
      } catch {}
    }
  }

  return images.filter(u => u.startsWith("http")).slice(0, 30);
}

function isPropertyImage(url: string): boolean {
  const lower = url.toLowerCase();
  if (lower.includes("logo") || lower.includes("icon") || lower.includes("avatar")) return false;
  if (lower.includes("favicon") || lower.includes("sprite") || lower.includes("badge")) return false;
  if (lower.includes("placeholder") || lower.includes("loading") || lower.includes("blank")) return false;
  if (lower.includes("1x1") || lower.includes("pixel")) return false;
  if (lower.match(/\d+x\d+/) && !lower.match(/[3-9]\d{2}x/)) return false;
  return true;
}

function resolveUrl(url: string, base: string): string | null {
  try {
    if (url.startsWith("//")) return `https:${url}`;
    if (url.startsWith("http")) return url;
    return new URL(url, base).href;
  } catch {
    return null;
  }
}

function extractMeta(html: string, name: string): string {
  const patterns = [
    new RegExp(`<meta\\s+(?:property|name)="${name}"\\s+content="([^"]*)"`, "i"),
    new RegExp(`<meta\\s+content="([^"]*)"\\s+(?:property|name)="${name}"`, "i"),
  ];
  for (const p of patterns) {
    const m = html.match(p);
    if (m) return m[1].trim();
  }
  return "";
}

function extractTitle(html: string): string {
  const ogTitle = extractMeta(html, "og:title");
  if (ogTitle) return ogTitle;
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch) return titleMatch[1].trim();
  const h1Match = html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
  if (h1Match) return h1Match[1].trim();
  return "";
}

function extractDescription(html: string): string {
  const ogDesc = extractMeta(html, "og:description");
  if (ogDesc && ogDesc.length > 30) return ogDesc;
  const metaDesc = extractMeta(html, "description");
  if (metaDesc && metaDesc.length > 30) return metaDesc;

  const descPatterns = [
    /<div[^>]*class="[^"]*(?:description|descricao|detail-text|comment|property-description)[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    /<p[^>]*class="[^"]*(?:description|descricao)[^"]*"[^>]*>([\s\S]*?)<\/p>/gi,
    /<section[^>]*class="[^"]*(?:description|descricao)[^"]*"[^>]*>([\s\S]*?)<\/section>/gi,
  ];

  for (const p of descPatterns) {
    const m = p.exec(html);
    if (m) {
      const text = m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (text.length > 50) return text.slice(0, 2000);
    }
  }

  return metaDesc || "";
}

function extractPrice(html: string): number {
  const jsonLdMatch = html.match(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi);
  if (jsonLdMatch) {
    for (const block of jsonLdMatch) {
      try {
        const content = block.replace(/<\/?script[^>]*>/gi, "");
        const json = JSON.parse(content);
        const findPrice = (obj: any): number => {
          if (obj?.offers?.price) return parseFloat(obj.offers.price);
          if (obj?.price) return parseFloat(obj.price);
          return 0;
        };
        const price = Array.isArray(json) ? json.reduce((p, o) => p || findPrice(o), 0) : findPrice(json);
        if (price > 0) return Math.round(price);
      } catch {}
    }
  }

  const pricePatterns = [
    /(?:preço|preco|price|valor)[:\s]*([€\d\s.,]+)/gi,
    /<[^>]*class="[^"]*(?:price|preco|valor|amount)[^"]*"[^>]*>([^<]*[€\d][^<]*)<\//gi,
    /(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})?)\s*€/g,
    /€\s*(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})?)/g,
  ];

  for (const pattern of pricePatterns) {
    let m;
    while ((m = pattern.exec(html)) !== null) {
      const price = parsePortuguesePrice(m[1]);
      if (price >= 10000 && price <= 50000000) return price;
    }
  }

  return 0;
}

function extractFeatures(html: string): string[] {
  const features: string[] = [];
  const featurePatterns = [
    /<li[^>]*class="[^"]*(?:feature|detail|characteristic|amenity)[^"]*"[^>]*>([^<]+)<\/li>/gi,
    /<span[^>]*class="[^"]*(?:feature|detail|characteristic|amenity|tag)[^"]*"[^>]*>([^<]+)<\/span>/gi,
  ];

  for (const p of featurePatterns) {
    let m;
    while ((m = p.exec(html)) !== null) {
      const text = m[1].trim();
      if (text.length > 2 && text.length < 100 && !text.match(/^\d+$/)) {
        features.push(text);
      }
    }
  }

  return [...new Set(features)].slice(0, 20);
}

function parseTapImoveis(html: string, url: string): PropertyImportData {
  const ogTitle = extractMeta(html, "og:title");
  
  let description = "";
  const descMatch = html.match(/class="detail_imovs_description"[^>]*>([\s\S]*?)<\//i);
  if (descMatch) {
    description = cleanHtmlDescription(descMatch[1]);
  }
  if (!description) description = extractMeta(html, "og:description") || extractMeta(html, "description");

  let price = 0;
  const priceMatch = html.match(/class="[^"]*price[^"]*"[^>]*>([^<]*\d[^<]*€[^<]*)</i) ||
                     html.match(/class="[^"]*price[^"]*"[^>]*>[^<]*<[^>]*>([^<]*\d[^<]*€[^<]*)</i);
  if (priceMatch) price = parsePortuguesePrice(priceMatch[1]);
  if (!price) price = extractPrice(html);

  let bedrooms = 0;
  const bedroomMatch = html.match(/alt="Quartos"[\s\S]*?<p[^>]*>\s*(\d+)\s*Quartos/i);
  if (bedroomMatch) bedrooms = parseInt(bedroomMatch[1]);

  let bathrooms = 0;
  const wcMatch = html.match(/alt="WC"[\s\S]*?<p[^>]*>\s*(\d+)\s*WC/i);
  if (wcMatch) bathrooms = parseInt(wcMatch[1]);

  let area = 0;
  const areaMatch = html.match(/(\d+(?:[.,]\d+)?)\s*m²[\s\S]*?Área útil/i) ||
                    html.match(/alt="Área[^"]*"[\s\S]*?<p[^>]*>\s*(\d+(?:[.,]\d+)?)\s*m²/i);
  if (areaMatch) area = Math.round(parseFloat(areaMatch[1].replace(",", ".")));

  let city = "", state = "";
  const distritoMatch = html.match(/Distrito:\s*([^<]+)/i);
  const concelhoMatch = html.match(/Concelho:\s*([^<]+)/i);
  const freguesiaMatch = html.match(/Freguesia:\s*([^<]+)/i);
  if (concelhoMatch) city = concelhoMatch[1].trim();
  else if (freguesiaMatch) city = freguesiaMatch[1].trim();
  if (distritoMatch) state = distritoMatch[1].trim();
  if (!city && !state) {
    const loc = extractLocation(html.replace(/<[^>]+>/g, " "));
    city = loc.city;
    state = loc.state;
  }

  const images: string[] = [];
  const seen = new Set<string>();
  const imgPattern = /https:\/\/images\.crm360\.pt\/imoveis\/[^"'\s]+/g;
  let imgMatch;
  while ((imgMatch = imgPattern.exec(html)) !== null) {
    let imgUrl = imgMatch[0];
    if (imgUrl.includes("/tn/")) {
      imgUrl = imgUrl.replace("/tn/", "/foto_marca_agua/");
    }
    if (!seen.has(imgUrl)) {
      seen.add(imgUrl);
      images.push(imgUrl);
    }
  }

  const features: string[] = [];
  const negocioMatch = html.match(/class="[^"]*imov_detail_negocio[^"]*"[^>]*>([^<]+)/i);
  if (negocioMatch) features.push(negocioMatch[1].trim());
  const stateMatch = html.match(/class="[^"]*imov_detail_state[^"]*"[^>]*>([^<]+)/i);
  if (stateMatch) features.push(stateMatch[1].trim());

  const detailsPattern = /class="another_details"[^>]*>([^<]+)/gi;
  let detailMatch;
  while ((detailMatch = detailsPattern.exec(html)) !== null) {
    const text = detailMatch[1].trim();
    if (text.length > 3 && !text.startsWith("Distrito:") && !text.startsWith("Concelho:") && !text.startsWith("Freguesia:")) {
      features.push(text);
    }
  }

  const propertyType = parsePropertyType(ogTitle || "");
  const title = ogTitle || "Imovel TAP Imoveis";

  return {
    title: title.slice(0, 200),
    description: description.slice(0, 5000),
    location: city || freguesiaMatch?.[1]?.trim() || "",
    city: city || "Portugal",
    state: state || "Setúbal",
    price,
    propertyType,
    bedrooms,
    bathrooms,
    area,
    images: images.slice(0, 30),
    features: [...new Set(features)].slice(0, 20),
    sourceUrl: url,
    sourceName: "tapimoveis",
  };
}

function parseGenericHtml(html: string, url: string): PropertyImportData {
  const title = extractTitle(html);
  const description = extractDescription(html);
  const price = extractPrice(html);
  const images = extractImages(html, url);
  const allText = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const { city, state } = extractLocation(allText);
  const bedrooms = extractBedrooms(title + " " + allText.slice(0, 3000));
  const bathrooms = extractBathrooms(allText.slice(0, 3000));
  const area = extractArea(allText.slice(0, 3000));
  const propertyType = parsePropertyType(title + " " + description.slice(0, 500));
  const features = extractFeatures(html);
  const siteName = new URL(url).hostname.replace("www.", "").split(".")[0];

  return {
    title: title.slice(0, 200),
    description: description.slice(0, 5000),
    location: city,
    city,
    state,
    price,
    propertyType,
    bedrooms,
    bathrooms,
    area,
    images,
    features,
    sourceUrl: url,
    sourceName: siteName,
  };
}

async function fetchWithScraperApi(url: string): Promise<string | null> {
  const apiKey = process.env.SCRAPER_API_KEY;
  if (!apiKey) return null;

  try {
    const params = new URLSearchParams({
      api_key: apiKey,
      url,
      render: "true",
      premium: "true",
      country_code: "pt",
    });

    const response = await axios.get(`https://api.scraperapi.com/?${params.toString()}`, {
      timeout: 45000,
      headers: { "Accept": "text/html" },
      maxRedirects: 5,
    });

    if (response.status === 200 && response.data) {
      return typeof response.data === "string" ? response.data : JSON.stringify(response.data);
    }
  } catch (err: any) {
    console.error(`[PropertyImport] ScraperAPI error: ${err.message}`);
  }
  return null;
}

async function fetchDirect(url: string): Promise<string | null> {
  try {
    const response = await axios.get(url, {
      timeout: 15000,
      headers: {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "pt-PT,pt;q=0.9,en-US;q=0.8,en;q=0.7",
        "Accept-Encoding": "gzip, deflate, br",
        "Cache-Control": "no-cache",
      },
      maxRedirects: 5,
    });

    if (response.status === 200 && response.data) {
      return typeof response.data === "string" ? response.data : JSON.stringify(response.data);
    }
  } catch (err: any) {
    console.error(`[PropertyImport] Direct fetch error: ${err.message}`);
  }
  return null;
}

const ALLOWED_DOMAINS = [
  "idealista.pt", "idealista.com",
  "remax.pt", "remax.com",
  "era.pt",
  "century21.pt", "century21.com",
  "imovirtual.com",
  "casa.sapo.pt", "supercasa.pt",
  "custojusto.pt",
  "iad-pt.com", "iad.pt",
  "kwportugal.pt", "kw.com",
  "olx.pt",
  "e-leiloes.pt",
  "bfrancis.com",
  "casasdobarlavento.com",
  "komprar.pt",
  "casayes.pt",
  "imobiliariarealestate.pt",
  "green-acres.pt",
  "casasnaprimavera.pt",
  "casafama.pt",
  "imovirtual.pt",
  "imoguia.pt",
  "tapimoveis.pt",
];

function isAllowedDomain(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^www\./, "");
  return ALLOWED_DOMAINS.some(d => h === d || h.endsWith("." + d));
}

export async function importPropertyFromUrl(url: string): Promise<PropertyImportResult> {
  try {
    const parsedUrl = new URL(url);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return { success: false, error: "URL invalido. Use http:// ou https://" };
    }
    if (!isAllowedDomain(parsedUrl.hostname)) {
      return { success: false, error: `Dominio nao permitido: ${parsedUrl.hostname}. Apenas sites imobiliarios parceiros sao aceites.` };
    }
  } catch {
    return { success: false, error: "URL invalido" };
  }

  const siteName = detectSite(url);
  console.log(`[PropertyImport] Importando de ${siteName}: ${url}`);

  let html: string | null = null;
  let strategy = "direct";

  html = await fetchDirect(url);
  if (!html || html.length < 500) {
    strategy = "scraperapi";
    html = await fetchWithScraperApi(url);
  }

  if (!html || html.length < 200) {
    return {
      success: false,
      error: "Nao foi possivel aceder ao site. O site pode estar protegido ou indisponivel.",
    };
  }

  let data: PropertyImportData;
  if (siteName === "tapimoveis") {
    data = parseTapImoveis(html, url);
  } else {
    data = parseGenericHtml(html, url);
  }

  if (data.description) {
    data.description = cleanHtmlDescription(data.description);
  }

  if (!data.title && !data.price && data.images.length === 0) {
    return {
      success: false,
      error: "Nao foi possivel extrair dados do imovel. Tente preencher manualmente.",
      strategy,
    };
  }

  data.sourceName = siteName !== "generic" ? siteName : data.sourceName;

  console.log(`[PropertyImport] Extraido: "${data.title}" | ${data.price}€ | ${data.images.length} imagens | ${data.city} | via ${strategy}`);

  return {
    success: true,
    data,
    strategy,
  };
}

export async function importPropertyBulk(urls: string[]): Promise<{
  total: number;
  success: number;
  failed: number;
  results: Array<{ url: string; success: boolean; title?: string; error?: string }>;
}> {
  const results: Array<{ url: string; success: boolean; title?: string; error?: string }> = [];

  for (const url of urls.slice(0, 20)) {
    try {
      const result = await importPropertyFromUrl(url.trim());
      results.push({
        url,
        success: result.success,
        title: result.data?.title,
        error: result.error,
      });
    } catch (err: any) {
      results.push({ url, success: false, error: err.message });
    }

    await new Promise((r) => setTimeout(r, 1000));
  }

  return {
    total: results.length,
    success: results.filter((r) => r.success).length,
    failed: results.filter((r) => !r.success).length,
    results,
  };
}
