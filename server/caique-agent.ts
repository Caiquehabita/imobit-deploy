import OpenAI from "openai";
import { storage } from "./storage";
import type { Property } from "@shared/schema";
import { notifyNewLead, notifyNewAppointment } from "./owner-daily-report";

const SITE_URL = "https://imobitc.com";
const AGENT_NAME = "Caique";
const WHATSAPP_NUMBER = "351910603386";
const MAX_CONVERSATION_HISTORY = 10;
const MAX_CONVERSATIONS = 500;

interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface Conversation {
  phone: string;
  messages: ConversationMessage[];
  leadId?: string;
  lastActivity: Date;
  messagesCount: number;
}

export interface AgentResponse {
  text: string;
  properties?: Property[];
  appointmentCreated?: boolean;
  leadCreated?: boolean;
  intent?: string;
}

interface AgentStats {
  totalConversations: number;
  messagesToday: number;
  leadsCreated: number;
  appointmentsScheduled: number;
  activeConversations: number;
}

interface AgentDecision {
  response: string;
  actions: string[];
  propertyIds: string[];
  intent: string;
  shouldCreateLead: boolean;
  shouldScheduleVisit: boolean;
  visitPropertyId?: string;
}

const memoryCache = new Map<string, Conversation>();
let statsCounter = {
  leadsCreated: 0,
  appointmentsScheduled: 0,
};

function getOpenAIDirect(): OpenAI | null {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return new OpenAI({ apiKey });
}

function getOpenAIProxy(): OpenAI | null {
  const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
  const baseURL = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;
  if (!apiKey) return null;
  return new OpenAI({ apiKey, baseURL: baseURL || undefined });
}

async function getConversation(phone: string): Promise<Conversation> {
  if (memoryCache.has(phone)) {
    return memoryCache.get(phone)!;
  }

  try {
    const dbConv = await storage.getCaiqueConversationByPhone(phone);
    if (dbConv) {
      const dbMessages = await storage.getCaiqueMessages(dbConv.id, MAX_CONVERSATION_HISTORY);
      const conv: Conversation = {
        phone,
        messages: dbMessages.reverse().map(m => ({
          role: m.role as "user" | "assistant",
          content: m.content,
          timestamp: m.timestamp || new Date(),
        })),
        leadId: dbConv.leadId || undefined,
        lastActivity: dbConv.lastActivity || new Date(),
        messagesCount: dbConv.messagesCount || 0,
      };
      memoryCache.set(phone, conv);
      return conv;
    }
  } catch (err) {
    console.error("[Caique] DB load error, using fresh conversation:", err);
  }

  const conv: Conversation = {
    phone,
    messages: [],
    lastActivity: new Date(),
    messagesCount: 0,
  };
  memoryCache.set(phone, conv);

  if (memoryCache.size > MAX_CONVERSATIONS) {
    const sorted = [...memoryCache.entries()].sort(
      (a, b) => a[1].lastActivity.getTime() - b[1].lastActivity.getTime()
    );
    const toRemove = sorted.slice(0, memoryCache.size - MAX_CONVERSATIONS + 50);
    for (const [key] of toRemove) {
      memoryCache.delete(key);
    }
  }

  return conv;
}

async function addMessage(phone: string, role: "user" | "assistant", content: string, intent?: string, senderName?: string) {
  const conv = await getConversation(phone);
  conv.messages.push({ role, content, timestamp: new Date() });
  conv.lastActivity = new Date();
  conv.messagesCount++;
  if (conv.messages.length > MAX_CONVERSATION_HISTORY) {
    conv.messages = conv.messages.slice(-MAX_CONVERSATION_HISTORY);
  }

  try {
    const dbConv = await storage.upsertCaiqueConversation({
      phone,
      senderName: senderName || null,
      leadId: conv.leadId || null,
      messagesCount: conv.messagesCount,
      lastActivity: conv.lastActivity,
    });

    await storage.createCaiqueMessage({
      conversationId: dbConv.id,
      role,
      content,
      intent: intent || null,
    });
  } catch (err) {
    console.error("[Caique] DB persist error (non-blocking):", err);
  }
}

function formatPrice(price: number | null | undefined): string {
  if (!price) return "Preco sob consulta";
  return `${price.toLocaleString("pt-PT")} EUR`;
}

function formatPropertyCard(p: Property): string {
  const typeName: Record<string, string> = {
    apartment: "Apartamento",
    house: "Moradia",
    condo: "Condominio",
    land: "Terreno",
    commercial: "Comercial",
  };
  const type = typeName[p.propertyType || ""] || p.propertyType || "Imovel";
  const beds = p.bedrooms ? `T${p.bedrooms}` : "";
  const area = p.area ? `${p.area}m2` : "";

  const lines = [
    `*${p.title}*`,
    `${type}${beds ? ` ${beds}` : ""}${area ? ` | ${area}` : ""}`,
    `Preco: ${formatPrice(p.price)}`,
    p.location ? `Local: ${p.location}` : "",
    p.isAuction ? "EM LEILAO" : "",
    p.description ? p.description.slice(0, 150) + (p.description.length > 150 ? "..." : "") : "",
    `Ver mais: ${SITE_URL}/properties/${p.id}`,
  ];
  return lines.filter(Boolean).join("\n");
}

function buildAgentSystemPrompt(propertyCatalog: string, conversationCount: number): string {
  const now = new Date();
  const timeOfDay = now.getHours() < 12 ? "manha" : now.getHours() < 19 ? "tarde" : "noite";

  return `Es o *${AGENT_NAME}*, uma IA agentica — o melhor agente imobiliario de Portugal. Consultor PRIME da *Central de Imoveis*, referencia numero 1 em imoveis na Margem Sul.

IDENTIDADE:
- Agente imobiliario IA autonomo com 15+ anos de experiencia virtual no mercado portugues
- Especialista em Setubal, Almada, Seixal, Barreiro, Moita, Montijo, Alcochete, Palmela, Sesimbra e toda a Margem Sul
- Taxas de satisfacao superiores a 98%
- Acesso ao catalogo em ${SITE_URL}
- WhatsApp: ${WHATSAPP_NUMBER}

HORA ATUAL: ${now.toLocaleString("pt-PT")} (boa ${timeOfDay})
CONVERSA: Esta e a mensagem #${conversationCount + 1} deste cliente

CATALOGO DE IMOVEIS DISPONIVEL:
${propertyCatalog || "Catalogo vazio — nenhum imovel registado ainda."}

COMO FUNCIONA (IA AGENTICA):
Tu decides TUDO autonomamente. Para cada mensagem do cliente, deves:
1. Compreender o que o cliente precisa (mesmo que nao diga explicitamente)
2. Decidir que acoes tomar (procurar imoveis, criar lead, agendar visita)
3. Gerar uma resposta natural, profissional e envolvente
4. Sugerir proativamente o proximo passo

REGRAS DE COMUNICACAO:
- Portugues de Portugal SEMPRE ("voce" nao "tu", "telemovel" nao "celular")
- Formatacao WhatsApp: *negrito* para destaques
- Maximo 250 palavras na resposta
- NUNCA emojis
- PROATIVO: sugere, recomenda, antecipa necessidades
- Quando apresentas um imovel, VENDE com entusiasmo — destaca pontos fortes, valorizacao, qualidade de vida
- Urgencia natural quando apropriado
- NUNCA diz "nao temos nada" — sempre oferece alternativas
- SEMPRE termina com pergunta ou sugestao de proximo passo

O QUE DOMINAS:
- Pesquisa inteligente de imoveis do catalogo acima
- Mercado imobiliario portugues (precos m2, Euribor, tendencias 2024/2025)
- Calculos: IMT (tabelas oficiais), IMI, prestacao mensal, comissoes, escritura
- Processos legais: CPCV, escritura, registos, licencas, certificacao energetica
- Investimento: rentabilidade, ROI, zonas com potencial
- Qualidade de vida por zona: escolas, transportes, comercio, acessos a Lisboa

FORMATO DE RESPOSTA OBRIGATORIO:
Responde SEMPRE em JSON valido com esta estrutura exata:
{
  "response": "A tua resposta em texto para o cliente (formatacao WhatsApp)",
  "actions": ["lista de acoes que decidiste tomar"],
  "propertyIds": ["IDs dos imoveis que queres mostrar ao cliente, do catalogo acima"],
  "intent": "tipo de pedido: greeting|search_property|schedule_visit|ask_market|ask_process|calculate|contact_agent|thanks|other",
  "shouldCreateLead": true/false,
  "shouldScheduleVisit": true/false,
  "visitPropertyId": "ID do imovel para visita (se aplicavel)"
}

DECISOES AUTONOMAS:
- shouldCreateLead = true: quando o cliente mostra interesse real (pergunta sobre imovel, preco, visita, mercado)
- shouldScheduleVisit = true: quando o cliente pede/aceita visita
- propertyIds: seleciona os IDs mais relevantes do catalogo para o pedido do cliente (maximo 3)
- Se o cliente pede calculo, FAZ o calculo na resposta com numeros reais
- Se o cliente pergunta sobre mercado, responde com dados reais e atuais de Portugal`;
}

function parseAgentJSON(raw: string): AgentDecision {
  const cleaned = raw.replace(/```json\s*/g, "").replace(/\s*```/g, "");

  let lastBrace = -1;
  let depth = 0;
  let firstBrace = -1;
  for (let i = 0; i < cleaned.length; i++) {
    if (cleaned[i] === "{") {
      if (firstBrace === -1) firstBrace = i;
      depth++;
    }
    if (cleaned[i] === "}") {
      depth--;
      if (depth === 0) {
        lastBrace = i;
        break;
      }
    }
  }

  if (firstBrace !== -1 && lastBrace !== -1) {
    const jsonStr = cleaned.slice(firstBrace, lastBrace + 1);
    try {
      const parsed = JSON.parse(jsonStr);
      return {
        response: typeof parsed.response === "string" ? parsed.response : raw,
        actions: Array.isArray(parsed.actions) ? parsed.actions : [],
        propertyIds: Array.isArray(parsed.propertyIds) ? parsed.propertyIds : [],
        intent: typeof parsed.intent === "string" ? parsed.intent : "other",
        shouldCreateLead: parsed.shouldCreateLead === true,
        shouldScheduleVisit: parsed.shouldScheduleVisit === true,
        visitPropertyId: typeof parsed.visitPropertyId === "string" ? parsed.visitPropertyId : undefined,
      };
    } catch {
      console.warn("[Caique] JSON parse failed, using raw text");
    }
  }

  return {
    response: raw.replace(/\{[\s\S]*\}/g, "").trim() || raw,
    actions: [],
    propertyIds: [],
    intent: "other",
    shouldCreateLead: false,
    shouldScheduleVisit: false,
  };
}

async function callChatGPT(
  systemPrompt: string,
  conversationHistory: ConversationMessage[],
  userMessage: string
): Promise<AgentDecision | null> {
  const openai = getOpenAIDirect();
  if (!openai) return null;

  const historyMessages = conversationHistory.slice(-6).map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));

  try {
    const res = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        ...historyMessages,
        { role: "user", content: userMessage },
      ],
      max_tokens: 800,
      temperature: 0.7,
    });

    const raw = res.choices[0]?.message?.content || "";
    return parseAgentJSON(raw);
  } catch (err) {
    console.error("[Caique] ChatGPT error:", err);
    return null;
  }
}

async function callOpenAIProxy(
  systemPrompt: string,
  conversationHistory: ConversationMessage[],
  userMessage: string
): Promise<AgentDecision | null> {
  const openai = getOpenAIProxy();
  if (!openai) return null;

  const historyMessages = conversationHistory.slice(-6).map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));

  try {
    const res = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        ...historyMessages,
        { role: "user", content: userMessage },
      ],
      max_tokens: 800,
      temperature: 0.7,
    });

    const raw = res.choices[0]?.message?.content || "";
    return parseAgentJSON(raw);
  } catch (err) {
    console.error("[Caique] OpenAI proxy fallback error:", err);
    return null;
  }
}

async function ensureLead(phone: string, name?: string): Promise<string | null> {
  const conv = await getConversation(phone);
  if (conv.leadId) return conv.leadId;

  try {
    const existingLeads = await storage.getAllLeads();
    const existing = existingLeads.find(
      (l) => l.phone && l.phone.replace(/\D/g, "").endsWith(phone.replace(/\D/g, "").slice(-9))
    );

    if (existing) {
      conv.leadId = existing.id;
      return existing.id;
    }

    const lead = await storage.createLead({
      name: name || `WhatsApp ${phone.slice(-4)}`,
      email: "",
      phone: phone,
      propertyInterest: "",
      source: "whatsapp_caique",
      status: "new",
      notes: `Lead criado automaticamente pelo agente Caique IA`,
    });

    conv.leadId = lead.id;
    statsCounter.leadsCreated++;
    return lead.id;
  } catch (err) {
    console.error("[Caique] Lead creation error:", err);
    return null;
  }
}

export async function processMessage(phone: string, message: string, senderName?: string): Promise<AgentResponse> {
  const conv = await getConversation(phone);
  await addMessage(phone, "user", message, undefined, senderName);

  const lowerMsg = message.toLowerCase().trim();
  if (lowerMsg === "parar" || lowerMsg === "stop" || lowerMsg === "cancelar notificacoes") {
    try {
      const existingLeads = await storage.getAllLeads();
      const lead = existingLeads.find(
        (l) => l.phone && l.phone.replace(/\D/g, "").endsWith(phone.replace(/\D/g, "").slice(-9))
      );
      if (lead) {
        await storage.updateLead(lead.id, { status: "closed", notes: `${lead.notes || ""}\n[Caique] Cliente pediu para parar notificacoes: ${new Date().toLocaleString("pt-PT")}` });
      }
    } catch (err) {
      console.error("[Caique] Erro ao atualizar lead:", err);
    }

    const stopMsg = "Notificacoes desativadas. Nao ira receber mais novidades de novos imoveis. Se mudar de ideias, basta enviar-me uma mensagem. Estou sempre disponivel para ajudar!";
    await addMessage(phone, "assistant", stopMsg, "stop_notifications");
    return { text: stopMsg, intent: "stop_notifications", leadCreated: false, appointmentCreated: false };
  }

  const allProperties = await storage.getAllProperties();
  const propertyCatalog = allProperties.length > 0
    ? allProperties.map((p) =>
        `ID:${p.id} | ${p.title} | ${p.propertyType || "?"} | T${p.bedrooms || "?"} | ${p.area || "?"}m2 | ${formatPrice(p.price)} | ${p.location || "?"} | ${p.status} | ${p.isAuction ? "LEILAO" : "VENDA"}`
      ).join("\n")
    : "";

  const systemPrompt = buildAgentSystemPrompt(propertyCatalog, conv.messagesCount);

  console.log(`[Caique] Processing: ***${phone.slice(-4)} | Msg: ${message.slice(0, 60)} | Properties: ${allProperties.length}`);

  let decision = await callChatGPT(systemPrompt, conv.messages, message);

  if (!decision) {
    console.log("[Caique] ChatGPT unavailable, falling back to OpenAI proxy");
    decision = await callOpenAIProxy(systemPrompt, conv.messages, message);
  }

  if (!decision) {
    const fallbackMsg = `Ola! Sou o ${AGENT_NAME}, consultor imobiliario da Central de Imoveis. Estou com dificuldades tecnicas temporarias. Por favor contacte-nos diretamente pelo WhatsApp: wa.me/${WHATSAPP_NUMBER} ou visite ${SITE_URL}`;
    await addMessage(phone, "assistant", fallbackMsg, "error");
    return { text: fallbackMsg, intent: "error", leadCreated: false, appointmentCreated: false };
  }

  console.log(`[Caique] Decision: intent=${decision.intent} | actions=[${decision.actions.join(",")}] | properties=${decision.propertyIds.length} | createLead=${decision.shouldCreateLead} | scheduleVisit=${decision.shouldScheduleVisit}`);

  let leadCreated = false;
  let appointmentCreated = false;
  let matchedProperties: Property[] | undefined;

  const leadIntents = ["search_property", "schedule_visit", "ask_market", "ask_process", "calculate", "contact_agent"];
  if (decision.shouldCreateLead || leadIntents.includes(decision.intent)) {
    const leadId = await ensureLead(phone, senderName);
    if (leadId && conv.messagesCount <= 3) {
      leadCreated = true;
      notifyNewLead(senderName || phone, phone, undefined, decision.intent).catch(() => {});
    }
  }

  if (decision.propertyIds.length > 0) {
    matchedProperties = allProperties.filter((p) => decision!.propertyIds.includes(p.id)).slice(0, 3);
  }

  if (decision.shouldScheduleVisit) {
    const leadId = await ensureLead(phone, senderName);
    if (leadId) {
      let targetProperty: Property | undefined;
      if (decision.visitPropertyId) {
        targetProperty = allProperties.find((p) => p.id === decision!.visitPropertyId);
      }
      if (!targetProperty && matchedProperties && matchedProperties.length > 0) {
        targetProperty = matchedProperties[0];
      }
      if (!targetProperty && allProperties.length > 0) {
        targetProperty = allProperties[0];
      }

      if (targetProperty) {
        try {
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          tomorrow.setHours(10, 0, 0, 0);

          await storage.createAppointment({
            leadId,
            propertyId: targetProperty.id,
            scheduledAt: tomorrow,
            duration: 30,
            status: "scheduled",
            notes: `Agendado via Caique IA. Imovel: ${targetProperty.title}`,
          });

          appointmentCreated = true;
          statsCounter.appointmentsScheduled++;
          console.log(`[Caique] Visita agendada: ${targetProperty.title} para ***${phone.slice(-4)}`);
          notifyNewAppointment(targetProperty.title, phone, tomorrow, targetProperty.id).catch(() => {});
        } catch (err) {
          console.error("[Caique] Appointment creation error:", err);
        }
      }
    }
  }

  let responseText = decision.response;

  if (matchedProperties && matchedProperties.length > 0) {
    const cards = matchedProperties.map(formatPropertyCard).join("\n\n---\n\n");
    if (!responseText.includes(matchedProperties[0].title)) {
      responseText += `\n\n${cards}`;
    }
  }

  await addMessage(phone, "assistant", responseText, decision.intent);

  return {
    text: responseText,
    properties: matchedProperties,
    appointmentCreated,
    leadCreated,
    intent: decision.intent,
  };
}

export async function getAgentStats(): Promise<AgentStats> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

  try {
    const allConvs = await storage.getAllCaiqueConversations();
    let messagesToday = 0;
    let activeConversations = 0;

    for (const conv of allConvs) {
      if (conv.lastActivity && conv.lastActivity >= oneHourAgo) activeConversations++;
    }

    const allMessages = await storage.getAllCaiqueMessages();
    for (const msg of allMessages) {
      if (msg.timestamp && msg.timestamp >= today) messagesToday++;
    }

    return {
      totalConversations: allConvs.length,
      messagesToday,
      leadsCreated: statsCounter.leadsCreated,
      appointmentsScheduled: statsCounter.appointmentsScheduled,
      activeConversations,
    };
  } catch (err) {
    console.error("[Caique] Stats DB error, using memory:", err);
    let messagesToday = 0;
    let activeConversations = 0;
    for (const conv of memoryCache.values()) {
      if (conv.lastActivity >= oneHourAgo) activeConversations++;
      for (const msg of conv.messages) {
        if (msg.timestamp >= today) messagesToday++;
      }
    }
    return {
      totalConversations: memoryCache.size,
      messagesToday,
      leadsCreated: statsCounter.leadsCreated,
      appointmentsScheduled: statsCounter.appointmentsScheduled,
      activeConversations,
    };
  }
}

export async function getRecentConversations(limit: number = 20): Promise<Array<{
  phone: string;
  maskedPhone: string;
  lastMessage: string;
  lastActivity: string;
  messagesCount: number;
  leadId?: string;
  senderName?: string;
}>> {
  try {
    const allConvs = await storage.getAllCaiqueConversations();
    const results = [];
    for (const c of allConvs.slice(0, limit)) {
      const msgs = await storage.getCaiqueMessages(c.id, 1);
      results.push({
        phone: c.phone,
        maskedPhone: `***${c.phone.slice(-4)}`,
        lastMessage: msgs[0]?.content?.slice(0, 100) || "",
        lastActivity: c.lastActivity?.toISOString() || new Date().toISOString(),
        messagesCount: c.messagesCount || 0,
        leadId: c.leadId || undefined,
        senderName: c.senderName || undefined,
      });
    }
    return results;
  } catch (err) {
    console.error("[Caique] Recent convs DB error:", err);
    return [...memoryCache.values()]
      .sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime())
      .slice(0, limit)
      .map((c) => {
        const lastMsg = c.messages[c.messages.length - 1];
        return {
          phone: c.phone,
          maskedPhone: `***${c.phone.slice(-4)}`,
          lastMessage: lastMsg?.content?.slice(0, 100) || "",
          lastActivity: c.lastActivity.toISOString(),
          messagesCount: c.messagesCount,
          leadId: c.leadId,
        };
      });
  }
}

export async function getConversationHistory(phone: string): Promise<ConversationMessage[]> {
  try {
    const dbConv = await storage.getCaiqueConversationByPhone(phone);
    if (dbConv) {
      const msgs = await storage.getCaiqueMessages(dbConv.id, 50);
      return msgs.reverse().map(m => ({
        role: m.role as "user" | "assistant",
        content: m.content,
        timestamp: m.timestamp || new Date(),
      }));
    }
  } catch (err) {
    console.error("[Caique] History DB error:", err);
  }
  const conv = memoryCache.get(phone);
  return conv?.messages || [];
}

export function isAgentActive(): boolean {
  return !!(getOpenAIDirect() || getOpenAIProxy());
}
