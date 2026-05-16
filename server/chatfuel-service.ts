import { db } from "./db";
import { properties, chatfuelLeads } from "@shared/schema";
import { eq, and, gte, lte, ilike, sql } from "drizzle-orm";
import { processMessage } from "./caique-agent";
import { notifyOwnerInteraction } from "./owner-notify";

const BASE_URL = process.env.IMOBIT_BASE_URL || "https://imobitc.com";
const OWNER_PHONE = "351910603386";
const CHATFUEL_BOT_ID = process.env.CHATFUEL_BOT_ID || "";
const CHATFUEL_TOKEN = process.env.CHATFUEL_TOKEN || "";
const CHATFUEL_DAILY_TOKEN = process.env.CHATFUEL_DAILY_TOKEN || "chatfuel-daily-secret";

// Ensure table exists (idempotent)
export async function ensureChatfuelLeadsTable() {
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS chatfuel_leads (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid()::varchar,
        name TEXT NOT NULL,
        phone VARCHAR,
        email VARCHAR,
        city VARCHAR,
        property_type VARCHAR,
        bedrooms INTEGER,
        min_price INTEGER,
        max_price INTEGER,
        purpose VARCHAR DEFAULT 'comprar',
        messenger_user_id VARCHAR,
        last_sent_at TIMESTAMP,
        sent_property_ids JSONB DEFAULT '[]',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
    console.log("[Chatfuel] chatfuel_leads table ensured");
  } catch (err: any) {
    console.error("[Chatfuel] Failed to create chatfuel_leads table:", err.message);
  }
}

// Format price in EUR
function formatPrice(price: number): string {
  return new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(price);
}

// Get image URL for property
function getImageUrl(images: any): string {
  if (!images) return `${BASE_URL}/placeholder-property.jpg`;
  let imgs = images;
  if (typeof images === "string") {
    try { imgs = JSON.parse(images); } catch { return `${BASE_URL}/placeholder-property.jpg`; }
  }
  if (Array.isArray(imgs) && imgs.length > 0) {
    const first = imgs[0];
    if (typeof first === "string") {
      if (first.startsWith("http")) return first;
      return `${BASE_URL}/objects/property_images/${first}`;
    }
    if (first?.url) return first.url.startsWith("http") ? first.url : `${BASE_URL}/objects/property_images/${first.url}`;
  }
  return `${BASE_URL}/placeholder-property.jpg`;
}

// Build Chatfuel generic element for one property
function buildPropertyElement(prop: any) {
  const imageUrl = getImageUrl(prop.images);
  const subtitle = `${formatPrice(prop.price)} | ${prop.location} | ${prop.bedrooms} quarto(s)`;
  return {
    title: prop.title,
    subtitle,
    image_url: imageUrl,
    buttons: [
      {
        type: "web_url",
        url: `${BASE_URL}/properties/${prop.id}`,
        title: "Ver Imóvel",
      },
      {
        type: "web_url",
        url: `https://wa.me/351910603386?text=${encodeURIComponent(`Olá! Tenho interesse no imóvel: ${prop.title} (${BASE_URL}/properties/${prop.id})`)}`,
        title: "WhatsApp",
      },
    ],
  };
}

// Filter properties by search criteria
function filterProperties(allProps: any[], filters: {
  city?: string;
  propertyType?: string;
  bedrooms?: number | string;
  maxPrice?: number | string;
  minPrice?: number | string;
}) {
  return allProps.filter((p) => {
    if (p.status !== "available") return false;
    if (filters.city && !p.city?.toLowerCase().includes(filters.city.toLowerCase()) &&
        !p.location?.toLowerCase().includes(filters.city.toLowerCase())) return false;
    if (filters.propertyType && p.propertyType?.toLowerCase() !== filters.propertyType.toLowerCase()) return false;
    if (filters.bedrooms && Number(p.bedrooms) !== Number(filters.bedrooms)) return false;
    if (filters.maxPrice && p.price > Number(filters.maxPrice)) return false;
    if (filters.minPrice && p.price < Number(filters.minPrice)) return false;
    return true;
  });
}

// ─── Handlers ────────────────────────────────────────────────

// POST /api/chatfuel/search-properties
export async function handleSearchProperties(body: any) {
  const { name, phone, city, propertyType, bedrooms, maxPrice, minPrice } = body;
  console.log("[Chatfuel] search-properties:", { city, propertyType, bedrooms, maxPrice, minPrice });

  const allProps = await db.select().from(properties);
  const filtered = filterProperties(allProps, { city, propertyType, bedrooms, maxPrice, minPrice });
  const top5 = filtered.slice(0, 5);

  if (top5.length === 0) {
    return {
      messages: [
        { text: `Olá ${name || ""}! Não encontrei imóveis com esses critérios no momento. Mas posso guardar o seu perfil e avisá-lo assim que surgir algo compatível! 🏠` },
      ],
    };
  }

  const elements = top5.map(buildPropertyElement);
  return {
    messages: [
      { text: `Olá ${name || ""}! Encontrei ${top5.length} imóvel(is) para si:` },
      {
        attachment: {
          type: "template",
          payload: {
            template_type: "generic",
            elements,
          },
        },
      },
    ],
  };
}

// POST /api/chatfuel/save-lead
export async function handleSaveLead(body: any) {
  const { name, phone, email, city, propertyType, bedrooms, minPrice, maxPrice, purpose, messenger_user_id } = body;
  console.log("[Chatfuel] save-lead:", { name, phone, city, propertyType, messenger_user_id });

  if (!name) {
    return { messages: [{ text: "Preciso pelo menos do seu nome para guardar o perfil." }] };
  }

  // Upsert by messenger_user_id or phone
  let existing: any = null;
  if (messenger_user_id) {
    const rows = await db.select().from(chatfuelLeads)
      .where(eq(chatfuelLeads.messengerUserId, messenger_user_id));
    existing = rows[0] || null;
  }
  if (!existing && phone) {
    const rows = await db.select().from(chatfuelLeads)
      .where(eq(chatfuelLeads.phone, phone));
    existing = rows[0] || null;
  }

  const data = {
    name,
    phone: phone || null,
    email: email || null,
    city: city || null,
    propertyType: propertyType || null,
    bedrooms: bedrooms ? Number(bedrooms) : null,
    minPrice: minPrice ? Number(minPrice) : null,
    maxPrice: maxPrice ? Number(maxPrice) : null,
    purpose: purpose || "comprar",
    messengerUserId: messenger_user_id || null,
    updatedAt: new Date(),
  };

  let isNewLead = false;
  let materialChange = false;
  if (existing) {
    // Detect if key search criteria changed materially (city, type, bedrooms, budget)
    materialChange =
      (existing.city || "") !== (data.city || "") ||
      (existing.propertyType || "") !== (data.propertyType || "") ||
      (existing.bedrooms || 0) !== (data.bedrooms || 0) ||
      (existing.maxPrice || 0) !== (data.maxPrice || 0);
    await db.update(chatfuelLeads).set(data).where(eq(chatfuelLeads.id, existing.id));
    console.log("[Chatfuel] Lead atualizado:", existing.id, materialChange ? "(material change)" : "(no change)");
  } else {
    isNewLead = true;
    await db.insert(chatfuelLeads).values({ ...data, sentPropertyIds: [] });
    console.log("[Chatfuel] Lead criado:", name, phone);
  }

  // Notify owner only on new lead OR when key criteria materially change (anti-spam)
  if (isNewLead || materialChange) {
    notifyOwnerInteraction({
      type: "lead_form",
      visitorName: name,
      visitorPhone: phone || undefined,
      visitorEmail: email || undefined,
      message: `${isNewLead ? "Novo lead" : "Lead atualizou critérios"} via Messenger/Chatfuel: ${city || "qualquer zona"} | ${propertyType || "qualquer tipo"} | ${bedrooms || "?"} quartos | até ${maxPrice ? formatPrice(Number(maxPrice)) : "sem limite"} | objetivo: ${purpose || "comprar"}`,
      metadata: { source: "chatfuel", messengerUserId: messenger_user_id || null, isNewLead },
    }).catch((e) => console.error("[Chatfuel] notifyOwner falhou:", e?.message));
  }

  return {
    messages: [
      { text: `Perfil guardado! Vou enviar-lhe imóveis compatíveis todos os dias. 🏡\nPerfil: ${city || "qualquer zona"} | ${propertyType || "qualquer tipo"} | ${bedrooms || "qualquer"} quartos | até ${maxPrice ? formatPrice(Number(maxPrice)) : "sem limite"}` },
    ],
  };
}

// POST /api/chatfuel/ask-caique  (fallback for free-form questions)
export async function handleAskCaique(body: any) {
  const { name, phone, message, messenger_user_id } = body;
  console.log("[Chatfuel] ask-caique:", { name, phone, messenger_user_id, message: (message || "").slice(0, 80) });

  if (!message || typeof message !== "string") {
    return { messages: [{ text: "Não recebi a sua pergunta. Pode escrever de novo?" }] };
  }

  // Require stable user identity — never share a fallback key across users
  if (!phone && !messenger_user_id) {
    return { messages: [{ text: "Para o atender melhor, pode dizer-me o seu número de telefone? 📱" }] };
  }
  const convKey = phone || `messenger:${messenger_user_id}`;

  try {
    const agentResp = await processMessage(convKey, message, name);
    const messages: any[] = [];

    if (agentResp.text) messages.push({ text: agentResp.text });

    // If Caique returned matching properties, append a generic template carousel
    if (agentResp.properties && agentResp.properties.length > 0) {
      const elements = agentResp.properties.slice(0, 5).map(buildPropertyElement);
      messages.push({
        attachment: { type: "template", payload: { template_type: "generic", elements } },
      });
    }

    // Quick reply to escalate to human
    messages.push({
      text: "Quer falar com o consultor?",
      quick_replies: [
        { title: "Sim, quero falar", set_attributes: { intent: "talk_human" } },
        { title: "Continuar", set_attributes: { intent: "continue" } },
      ],
    });

    return { messages };
  } catch (err: any) {
    console.error("[Chatfuel] ask-caique Caique falhou:", err.message);
    // Fallback: route to owner WhatsApp
    const waUrl = `https://wa.me/${OWNER_PHONE}?text=${encodeURIComponent(`Olá! Vim do Messenger. ${name ? "Nome: " + name + ". " : ""}Pergunta: ${message}`)}`;
    return {
      messages: [
        { text: "Vou encaminhar diretamente para o consultor — clique no botão abaixo:" },
        {
          attachment: {
            type: "template",
            payload: {
              template_type: "button",
              text: "Falar com consultor agora",
              buttons: [{ type: "web_url", url: waUrl, title: "Abrir WhatsApp" }],
            },
          },
        },
      ],
    };
  }
}

// POST /api/chatfuel/book-appointment
export async function handleBookAppointment(body: any) {
  const { name, phone, email, propertyId, propertyTitle, preferredDate, preferredTime, messenger_user_id } = body;
  console.log("[Chatfuel] book-appointment:", { name, phone, propertyId, preferredDate, preferredTime });

  if (!name || (!phone && !messenger_user_id)) {
    return {
      messages: [{ text: "Para marcar a visita preciso pelo menos do seu nome e telefone." }],
    };
  }

  // Resolve property title if only id given
  let title = propertyTitle;
  if (propertyId && !title) {
    try {
      const rows = await db.select().from(properties).where(eq(properties.id, propertyId));
      if (rows[0]) title = rows[0].title;
    } catch {}
  }

  const visitMessage = `Pedido de visita via Messenger/Chatfuel:
Imóvel: ${title || propertyId || "(não especificado)"}
Data preferida: ${preferredDate || "a combinar"} ${preferredTime || ""}`.trim();

  // Notify owner with WhatsApp link + DB notification
  notifyOwnerInteraction({
    type: "contact_request",
    visitorName: name,
    visitorPhone: phone || undefined,
    visitorEmail: email || undefined,
    propertyTitle: title || undefined,
    propertyId: propertyId || undefined,
    message: visitMessage,
    metadata: { source: "chatfuel", action: "book_appointment", messengerUserId: messenger_user_id || null },
  }).catch((e) => console.error("[Chatfuel] notifyOwner book-appointment falhou:", e?.message));

  // Confirmation back to user (Chatfuel)
  return {
    messages: [
      { text: `Perfeito ${name}! Pedido de visita enviado para o consultor.${title ? `\n\nImóvel: ${title}` : ""}${preferredDate ? `\nData: ${preferredDate} ${preferredTime || ""}` : ""}\n\nO Caique vai contactá-lo em breve para confirmar a hora exata. 📅` },
      {
        attachment: {
          type: "template",
          payload: {
            template_type: "button",
            text: "Quer adiantar a marcação? Fale já com o consultor:",
            buttons: [
              {
                type: "web_url",
                url: `https://wa.me/${OWNER_PHONE}?text=${encodeURIComponent(`Olá Caique! Pedi visita ao imóvel "${title || propertyId || ""}" via Messenger. Sou ${name}.`)}`,
                title: "WhatsApp Consultor",
              },
            ],
          },
        },
      },
    ],
  };
}

// POST /api/chatfuel/daily-send  (protected)
export async function handleDailySend() {
  console.log("[Chatfuel] daily-send iniciado");
  const allLeads = await db.select().from(chatfuelLeads);
  const allProps = await db.select().from(properties);

  let sent = 0;
  let skipped = 0;
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  for (const lead of allLeads) {
    if (!lead.messengerUserId) { skipped++; continue; }

    const sentIds: string[] = Array.isArray(lead.sentPropertyIds) ? (lead.sentPropertyIds as string[]) : [];
    const recentlySent = lead.lastSentAt && new Date(lead.lastSentAt) > sevenDaysAgo ? sentIds : [];

    const matching = filterProperties(allProps, {
      city: lead.city || undefined,
      propertyType: lead.propertyType || undefined,
      bedrooms: lead.bedrooms || undefined,
      maxPrice: lead.maxPrice || undefined,
      minPrice: lead.minPrice || undefined,
    }).filter((p) => !recentlySent.includes(p.id));

    const top3 = matching.slice(0, 3);
    if (top3.length === 0) { skipped++; continue; }

    try {
      if (!CHATFUEL_BOT_ID || !CHATFUEL_TOKEN) {
        console.warn(`[Chatfuel] daily-send: BOT_ID ou TOKEN não configurados. Skipping lead ${lead.id}`);
        skipped++;
        continue;
      }

      const elements = top3.map(buildPropertyElement);
      const chatfuelUrl = `https://api.chatfuel.com/bots/${CHATFUEL_BOT_ID}/users/${lead.messengerUserId}/send?chatfuel_token=${CHATFUEL_TOKEN}&chatfuel_flow_name=Daily+Properties`;

      const res = await fetch(chatfuelUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            { text: `Olá ${lead.name}! Novos imóveis para si hoje 🏠` },
            {
              attachment: {
                type: "template",
                payload: { template_type: "generic", elements },
              },
            },
          ],
        }),
      });

      if (!res.ok) {
        const err = await res.text();
        console.error(`[Chatfuel] Erro ao enviar para ${lead.messengerUserId}:`, err);
        skipped++;
        continue;
      }

      const newSentIds = [...new Set([...recentlySent, ...top3.map((p) => p.id)])];
      await db.update(chatfuelLeads).set({
        sentPropertyIds: newSentIds,
        lastSentAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(chatfuelLeads.id, lead.id));

      console.log(`[Chatfuel] Enviado para ${lead.name} (${lead.messengerUserId}): ${top3.length} imóveis`);
      sent++;
    } catch (err: any) {
      console.error(`[Chatfuel] Erro ao processar lead ${lead.id}:`, err.message);
      skipped++;
    }
  }

  console.log(`[Chatfuel] daily-send concluído: ${sent} enviados, ${skipped} ignorados`);
  return { sent, skipped };
}

// GET /api/chatfuel/properties
export async function handleGetProperties(query: any) {
  const { city, propertyType, bedrooms, maxPrice } = query;
  const allProps = await db.select().from(properties);
  const filtered = filterProperties(allProps, { city, propertyType, bedrooms, maxPrice });

  return filtered.map((p) => ({
    id: p.id,
    title: p.title,
    price: p.price,
    price_formatted: formatPrice(p.price),
    city: p.city,
    location: p.location,
    bedrooms: p.bedrooms,
    property_type: p.propertyType,
    status: p.status,
    image_url: getImageUrl(p.images),
    property_url: `${BASE_URL}/properties/${p.id}`,
    whatsapp_url: `https://wa.me/351910603386?text=${encodeURIComponent(`Olá! Interesse em: ${p.title}`)}`,
  }));
}

export { CHATFUEL_DAILY_TOKEN };
