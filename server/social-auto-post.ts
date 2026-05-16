import { storage } from "./storage";
import type { Property } from "@shared/schema";
import { notifySocialPost } from "./owner-daily-report";
import OpenAI from "openai";

const FB_GRAPH_URL = "https://graph.facebook.com/v19.0";
const SITE_URL = "https://imobitc.com";

async function generateViralImage(headline: string, imagePrompt?: string): Promise<string | undefined> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.log("[Social-AutoPost] OPENAI_API_KEY nao configurado - imagem viral nao gerada");
    return undefined;
  }

  const prompt = imagePrompt
    ? `${imagePrompt}. Style: dramatic photojournalism, high contrast, intense colors, sensationalist and impactful. No text in image.`
    : `Dramatic impactful image about: ${headline}. Style: photojournalism, high contrast, intense colors, sensationalist. Portuguese real estate market. No text in image.`;

  const openai = new OpenAI({ apiKey });

  try {
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt,
      n: 1,
      size: "1024x1024",
      quality: "standard",
    });

    const url = response.data?.[0]?.url;
    if (url) {
      console.log(`[Social-AutoPost] Imagem viral gerada com sucesso via DALL-E 3`);
      return url;
    }
    return undefined;
  } catch (err: any) {
    console.log(`[Social-AutoPost] Erro ao gerar imagem viral DALL-E: ${err.message || err}`);
    return undefined;
  }
}

interface PostResult {
  platform: string;
  success: boolean;
  postId?: string;
  error?: string;
}

interface SocialPostLog {
  id: string;
  type: "property" | "viral";
  propertyId?: string;
  propertyTitle?: string;
  headline?: string;
  platforms: PostResult[];
  imageUrl?: string;
  createdAt: Date;
}

let postHistory: SocialPostLog[] = [];
let schedulerTimers: ReturnType<typeof setTimeout>[] = [];

interface ScheduledPost {
  hour: number;
  type: "property" | "viral";
  label: string;
}

const DAILY_SCHEDULE: ScheduledPost[] = [
  { hour: 10, type: "property", label: "Imovel das 10h" },
  { hour: 17, type: "viral", label: "Post viral das 17h" },
];

const TIMEZONE = "Europe/Lisbon";

function getConfig() {
  const fbPageToken = process.env.FB_PAGE_TOKEN || process.env.FACEBOOK_PAGE_ACCESS_TOKEN || "";
  return {
    fbPageId: process.env.FACEBOOK_PAGE_ID || "",
    fbPageToken,
    igAccountId: process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID || "",
    perplexityKey: process.env.PERPLEXITY_API_KEY || "",
    enabled: !!(fbPageToken && process.env.FACEBOOK_PAGE_ID),
  };
}

async function postToFacebook(message: string, imageUrl?: string, link?: string): Promise<PostResult> {
  const config = getConfig();
  if (!config.fbPageToken || !config.fbPageId) {
    return { platform: "facebook", success: false, error: "Token ou Page ID nao configurado" };
  }

  try {
    let endpoint: string;

    const params = new URLSearchParams();
    params.append("access_token", config.fbPageToken);
    params.append("message", message);

    if (imageUrl) {
      endpoint = `${FB_GRAPH_URL}/${config.fbPageId}/photos`;
      params.append("url", imageUrl);
    } else {
      endpoint = `${FB_GRAPH_URL}/${config.fbPageId}/feed`;
      if (link) {
        params.append("link", link);
      }
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    const data = await res.json();

    if (!res.ok) {
      const errMsg = data.error?.message || `HTTP ${res.status}`;
      if (data.error?.code === 190) {
        console.error(`[Social-AutoPost] FACEBOOK TOKEN EXPIRADO! Renovar em: https://developers.facebook.com/tools/explorer/`);
      }
      return { platform: "facebook", success: false, error: errMsg };
    }

    return { platform: "facebook", success: true, postId: data.id || data.post_id };
  } catch (err: any) {
    return { platform: "facebook", success: false, error: err.message };
  }
}

export async function postToInstagram(caption: string, imageUrl: string): Promise<PostResult> {
  const config = getConfig();
  if (!config.fbPageToken || !config.igAccountId) {
    return { platform: "instagram", success: false, error: "Token ou IG Account ID nao configurado" };
  }

  try {
    const createParams = new URLSearchParams();
    createParams.append("image_url", imageUrl);
    createParams.append("caption", caption);
    createParams.append("access_token", config.fbPageToken);

    const createRes = await fetch(`${FB_GRAPH_URL}/${config.igAccountId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: createParams.toString(),
    });

    const createData = await createRes.json();
    if (!createRes.ok) {
      return { platform: "instagram", success: false, error: createData.error?.message || `HTTP ${createRes.status}` };
    }

    const containerId = createData.id;

    await new Promise((resolve) => setTimeout(resolve, 5000));

    const publishParams = new URLSearchParams();
    publishParams.append("creation_id", containerId);
    publishParams.append("access_token", config.fbPageToken);

    const publishRes = await fetch(`${FB_GRAPH_URL}/${config.igAccountId}/media_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: publishParams.toString(),
    });

    const publishData = await publishRes.json();
    if (!publishRes.ok) {
      return { platform: "instagram", success: false, error: publishData.error?.message || `HTTP ${publishRes.status}` };
    }

    return { platform: "instagram", success: true, postId: publishData.id };
  } catch (err: any) {
    return { platform: "instagram", success: false, error: err.message };
  }
}

function buildPropertyCaption(property: Property): string {
  const typeName: Record<string, string> = {
    apartment: "Apartamento",
    house: "Moradia",
    condo: "Condominio",
    land: "Terreno",
    commercial: "Comercial",
  };
  const type = typeName[property.propertyType || ""] || property.propertyType || "Imovel";
  const beds = property.bedrooms ? `T${property.bedrooms}` : "";
  const area = property.area ? `${property.area}m2` : "";
  const price = property.price
    ? `${property.price.toLocaleString("pt-PT")} EUR`
    : "";
  const location = property.location || property.city || "";

  const lines = [
    `NOVO ${type.toUpperCase()}${beds ? ` ${beds}` : ""} DISPONIVEL!`,
    "",
    property.title,
    "",
    location ? `Localizacao: ${location}` : "",
    area ? `Area: ${area}` : "",
    price ? `Preco: ${price}` : "",
    property.isAuction ? "EM LEILAO - Oportunidade unica!" : "",
    "",
    property.description ? property.description.slice(0, 200) + (property.description.length > 200 ? "..." : "") : "",
    "",
    `Veja mais em ${SITE_URL}`,
    "",
    "#imoveis #portugal #imobiliario #casas #investimento #setubal #margemsul #centraleimoveis",
  ];

  return lines.filter((l) => l !== undefined).join("\n");
}

async function generateViralCaption(): Promise<{ headline: string; body: string; hashtags: string; imageUrl?: string } | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.log("[Social-AutoPost] OPENAI_API_KEY nao configurado - post viral nao gerado");
    return null;
  }

  const topics = [
    "precos de imoveis em Portugal esta semana",
    "crise de habitacao em Portugal",
    "golden visa Portugal atualizacao",
    "novas medidas do governo portugues para habitacao",
    "zonas mais procuradas para comprar casa em Portugal",
    "taxas de juro Euribor impacto no credito habitacao",
    "mercado de arrendamento em Portugal",
    "investimento imobiliario estrangeiro em Portugal",
    "previsoes do mercado imobiliario portugues",
  ];
  const topic = topics[Math.floor(Math.random() * topics.length)];

  const openai = new OpenAI({ apiKey });

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "Es um especialista em marketing imobiliario viral. Crias posts para redes sociais com tom SENSACIONALISTA e provocativo. Portugues de Portugal. NAO uses emojis. Responde SEMPRE em JSON valido.",
        },
        {
          role: "user",
          content: `Cria um post viral sensacionalista sobre: ${topic}. Responde em JSON com estas chaves: {"headline":"titulo impactante max 15 palavras","body":"3 paragrafos curtos sensacionalistas com dados reais","hashtags":"5-8 hashtags relevantes","imagePrompt":"descricao curta em ingles para gerar imagem dramatica e sensacionalista sobre o tema (ex: dramatic aerial view of luxury apartments construction site in Lisbon sunset)"}`,
        },
      ],
      max_tokens: 600,
      temperature: 0.9,
    });

    const raw = completion.choices?.[0]?.message?.content || "";
    const parsed = JSON.parse(raw);

    const headline = (parsed.headline || "").slice(0, 200);
    const imagePrompt = parsed.imagePrompt || undefined;

    const imageUrl = await generateViralImage(headline, imagePrompt);

    return {
      headline,
      body: (parsed.body || "").slice(0, 1500),
      hashtags: (parsed.hashtags || "").slice(0, 300),
      imageUrl,
    };
  } catch (err: any) {
    console.log(`[Social-AutoPost] Erro em generateViralCaption (ChatGPT): ${err.message || err}`);
    return null;
  }
}

function getNextPostTime(hour: number): Date {
  const now = new Date();
  const lisbonNow = new Date(now.toLocaleString("en-US", { timeZone: TIMEZONE }));

  const target = new Date(lisbonNow);
  target.setHours(hour, 0, 0, 0);

  if (target <= lisbonNow) {
    target.setDate(target.getDate() + 1);
  }

  const lisbonOffset = now.getTime() - lisbonNow.getTime();
  return new Date(target.getTime() + lisbonOffset);
}

function msUntil(targetDate: Date): number {
  return Math.max(0, targetDate.getTime() - Date.now());
}

async function pickRandomProperty(): Promise<Property | null> {
  const allProperties = await storage.getAllProperties();
  if (allProperties.length === 0) return null;

  const alreadyPostedIds = new Set(postHistory.filter((p) => p.type === "property").map((p) => p.propertyId));
  let candidates = allProperties.filter((p) => !alreadyPostedIds.has(p.id));
  if (candidates.length === 0) {
    postHistory = postHistory.filter((p) => p.type !== "property");
    candidates = allProperties;
  }

  const auctionFirst = candidates.filter((p) => p.isAuction);
  return auctionFirst.length > 0 ? auctionFirst[0] : candidates[Math.floor(Math.random() * candidates.length)];
}

async function runScheduledPost(scheduled: ScheduledPost): Promise<void> {
  const config = getConfig();
  if (!config.enabled) return;

  console.log(`[Social-AutoPost] Executando "${scheduled.label}" (${scheduled.hour}h Portugal)...`);

  try {
    if (scheduled.type === "property") {
      const property = await pickRandomProperty();
      if (!property) {
        console.log("[Social-AutoPost] Nenhum imovel disponivel para publicar");
        return;
      }

      const caption = buildPropertyCaption(property);
      const imageUrl = (property.images as string[] | null)?.[0] || undefined;

      const fbResult = await postToFacebook(caption, imageUrl, `${SITE_URL}/catalog`);
      const igResult = imageUrl
        ? await postToInstagram(caption, imageUrl)
        : { platform: "instagram" as const, success: false, error: "Sem foto do imovel" };

      const log: SocialPostLog = {
        id: crypto.randomUUID(),
        type: "property",
        propertyId: property.id,
        propertyTitle: property.title,
        platforms: [fbResult, igResult],
        imageUrl,
        createdAt: new Date(),
      };
      postHistory.unshift(log);
      console.log(`[Social-AutoPost] ${scheduled.label}: "${property.title}" - FB: ${fbResult.success ? "OK" : fbResult.error} | IG: ${igResult.success ? "OK" : igResult.error}`);
      notifySocialPost("imovel", property.title, "Facebook+Instagram", fbResult.success || igResult.success).catch(() => {});
    } else {
      const viral = await generateViralCaption();
      if (!viral) {
        console.log("[Social-AutoPost] Erro ao gerar conteudo viral");
        return;
      }

      const fullCaption = `${viral.headline}\n\n${viral.body}\n\n${viral.hashtags}\n\nVeja mais em ${SITE_URL}`;
      const fbResult = await postToFacebook(fullCaption, viral.imageUrl, SITE_URL);
      const igResult = viral.imageUrl
        ? await postToInstagram(fullCaption, viral.imageUrl)
        : { platform: "instagram" as const, success: false, error: "Sem imagem viral" };

      const log: SocialPostLog = {
        id: crypto.randomUUID(),
        type: "viral",
        headline: viral.headline,
        platforms: [fbResult, igResult],
        imageUrl: viral.imageUrl,
        createdAt: new Date(),
      };
      postHistory.unshift(log);
      console.log(`[Social-AutoPost] ${scheduled.label}: "${viral.headline}" - FB: ${fbResult.success ? "OK" : fbResult.error} | IG: ${igResult.success ? "OK" : igResult.error}`);
      notifySocialPost("viral", viral.headline, "Facebook+Instagram", fbResult.success || igResult.success).catch(() => {});
    }

    if (postHistory.length > 100) {
      postHistory = postHistory.slice(0, 100);
    }
  } catch (err) {
    console.error(`[Social-AutoPost] Erro em "${scheduled.label}":`, err);
  }
}

function schedulePost(scheduled: ScheduledPost): void {
  const nextTime = getNextPostTime(scheduled.hour);
  const delay = msUntil(nextTime);
  const nextTimeStr = nextTime.toLocaleString("pt-PT", { timeZone: TIMEZONE });

  console.log(`[Social-AutoPost] "${scheduled.label}" agendado para ${nextTimeStr}`);

  const timer = setTimeout(async () => {
    await runScheduledPost(scheduled);
    schedulePost(scheduled);
  }, delay);

  schedulerTimers.push(timer);
}

export function startSocialAutoPost(): void {
  const config = getConfig();
  console.log(`[Social-AutoPost] Servico iniciado - ${config.enabled ? "ATIVO" : "INATIVO (configurar FACEBOOK_PAGE_ACCESS_TOKEN e FACEBOOK_PAGE_ID)"}`);

  if (!config.enabled) return;

  console.log(`[Social-AutoPost] Horario diario: 10h (imovel), 17h (post viral) - hora de Portugal - max 2 posts/dia`);

  const now = new Date();
  const lisbonNow = new Date(now.toLocaleString("en-US", { timeZone: TIMEZONE }));
  const currentHour = lisbonNow.getHours();

  for (const scheduled of DAILY_SCHEDULE) {
    if (scheduled.hour <= currentHour) {
      console.log(`[Social-AutoPost] "${scheduled.label}" ja passou hoje (${scheduled.hour}h < ${currentHour}h) - a executar catch-up...`);
      setTimeout(async () => {
        try {
          await runScheduledPost(scheduled);
        } catch (err: any) {
          console.error(`[Social-AutoPost] Erro catch-up "${scheduled.label}":`, err.message);
        }
        schedulePost(scheduled);
      }, 5000 + DAILY_SCHEDULE.indexOf(scheduled) * 10000);
    } else {
      schedulePost(scheduled);
    }
  }
}

export function stopSocialAutoPost(): void {
  for (const timer of schedulerTimers) {
    clearTimeout(timer);
  }
  schedulerTimers = [];
  console.log("[Social-AutoPost] Servico parado");
}

export async function manualPost(type: "property" | "viral", propertyId?: string): Promise<SocialPostLog> {
  const config = getConfig();
  if (!config.enabled) {
    throw new Error("Configuracao incompleta. Configure FACEBOOK_PAGE_ACCESS_TOKEN, FACEBOOK_PAGE_ID e opcionalmente INSTAGRAM_BUSINESS_ACCOUNT_ID.");
  }

  if (type === "property") {
    if (!propertyId) throw new Error("propertyId obrigatorio para posts de imoveis");
    const property = await storage.getProperty(propertyId);
    if (!property) throw new Error("Imovel nao encontrado");

    const caption = buildPropertyCaption(property);
    const imageUrl = (property.images as string[] | null)?.[0] || undefined;

    const fbResult = await postToFacebook(caption, imageUrl, `${SITE_URL}/catalog`);
    const igResult = imageUrl ? await postToInstagram(caption, imageUrl) : { platform: "instagram" as const, success: false, error: "Sem foto real do imovel" };

    const log: SocialPostLog = {
      id: crypto.randomUUID(),
      type: "property",
      propertyId: property.id,
      propertyTitle: property.title,
      platforms: [fbResult, igResult],
      imageUrl,
      createdAt: new Date(),
    };
    postHistory.unshift(log);
    return log;
  } else {
    const viral = await generateViralCaption();
    if (!viral) throw new Error("Erro ao gerar conteudo viral. Verifique a OPENAI_API_KEY.");

    const fullCaption = `${viral.headline}\n\n${viral.body}\n\n${viral.hashtags}\n\nVeja mais em ${SITE_URL}`;
    const fbResult = await postToFacebook(fullCaption, viral.imageUrl, SITE_URL);
    const igResult = viral.imageUrl ? await postToInstagram(fullCaption, viral.imageUrl) : { platform: "instagram" as const, success: false, error: "Post viral sem imagem" };

    const log: SocialPostLog = {
      id: crypto.randomUUID(),
      type: "viral",
      headline: viral.headline,
      platforms: [fbResult, igResult],
      imageUrl: viral.imageUrl,
      createdAt: new Date(),
    };
    postHistory.unshift(log);
    return log;
  }
}

export async function publishPropertyToFacebookNow(property: Property): Promise<PostResult> {
  const config = getConfig();
  if (!config.enabled) {
    console.log(`[Social-AutoPost] Facebook nao configurado - imovel "${property.title}" nao publicado automaticamente`);
    return { platform: "facebook", success: false, error: "Facebook nao configurado" };
  }

  try {
    const caption = buildPropertyCaption(property);
    const imageUrl = (property.images as string[] | null)?.[0] || undefined;
    const link = `${SITE_URL}/catalog`;

    const fbResult = await postToFacebook(caption, imageUrl, link);

    if (fbResult.success) {
      console.log(`[Social-AutoPost] Imovel "${property.title}" publicado no Facebook automaticamente (post ${fbResult.postId})`);

      const log: SocialPostLog = {
        id: crypto.randomUUID(),
        type: "property",
        propertyId: property.id,
        propertyTitle: property.title,
        platforms: [fbResult],
        imageUrl,
        createdAt: new Date(),
      };
      postHistory.unshift(log);

      try {
        await notifySocialPost(`facebook_auto`, `Imovel "${property.title}" publicado automaticamente no Facebook`);
      } catch {}
    } else {
      console.log(`[Social-AutoPost] Falha ao publicar "${property.title}" no Facebook: ${fbResult.error}`);
    }

    return fbResult;
  } catch (err: any) {
    console.error(`[Social-AutoPost] Erro ao publicar imovel no Facebook:`, err.message);
    return { platform: "facebook", success: false, error: err.message };
  }
}

export function generateShareLinks(property: Property): {
  facebookPage: string;
  facebookMarketplace: string;
  facebookGroups: string;
  whatsapp: string;
  propertyUrl: string;
} {
  const propertyUrl = `${SITE_URL}/property/${property.id}`;
  const encodedUrl = encodeURIComponent(propertyUrl);

  const typeName: Record<string, string> = {
    apartment: "Apartamento", house: "Moradia", land: "Terreno",
    commercial: "Comercial", warehouse: "Armazem", other: "Imovel",
  };
  const type = typeName[property.propertyType || ""] || "Imovel";
  const beds = property.bedrooms ? ` T${property.bedrooms}` : "";
  const price = property.price ? ` - ${property.price.toLocaleString("pt-PT")}€` : "";
  const location = property.city || property.location || "";

  const shareText = `${type}${beds} em ${location}${price} - ${property.title}`;
  const encodedText = encodeURIComponent(shareText);

  return {
    facebookPage: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
    facebookMarketplace: `https://www.facebook.com/marketplace/create/item/?url=${encodedUrl}`,
    facebookGroups: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
    whatsapp: `https://wa.me/?text=${encodedText}%20${encodedUrl}`,
    propertyUrl,
  };
}

export function getPostHistory(): SocialPostLog[] {
  return postHistory;
}

export function getSocialStatus() {
  const config = getConfig();
  const schedule = DAILY_SCHEDULE.map((s) => {
    const next = getNextPostTime(s.hour);
    return {
      hour: s.hour,
      type: s.type,
      label: s.label,
      nextPost: next.toLocaleString("pt-PT", { timeZone: TIMEZONE }),
    };
  });
  return {
    enabled: config.enabled,
    facebookConfigured: !!(config.fbPageToken && config.fbPageId),
    instagramConfigured: !!(config.fbPageToken && config.igAccountId),
    totalPosts: postHistory.length,
    lastPost: postHistory[0] || null,
    schedule,
  };
}
