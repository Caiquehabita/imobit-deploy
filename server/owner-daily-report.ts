import { storage } from "./storage";
import { notifyOwnerInteraction } from "./owner-notify";

const PERPLEXITY_API_URL = "https://api.perplexity.ai/chat/completions";
const TIMEZONE = "Europe/Lisbon";

let dailyTipTimer: ReturnType<typeof setTimeout> | null = null;
let dailySummaryTimer: ReturnType<typeof setTimeout> | null = null;

function getNextTimeForHour(hour: number): Date {
  const now = new Date();
  const lisbon = new Date(now.toLocaleString("en-US", { timeZone: TIMEZONE }));
  const target = new Date(lisbon);
  target.setHours(hour, 0, 0, 0);

  if (lisbon >= target) {
    target.setDate(target.getDate() + 1);
  }

  const offsetMs = now.getTime() - lisbon.getTime();
  return new Date(target.getTime() + offsetMs);
}

function msUntil(date: Date): number {
  return Math.max(0, date.getTime() - Date.now());
}

async function generateDailyTip(): Promise<string | null> {
  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (!apiKey) return null;

  try {
    const topics = [
      "tendencias do mercado imobiliario na Margem Sul de Setubal",
      "taxa Euribor e impacto nas prestacoes de credito habitacao em Portugal",
      "dicas para vender imoveis mais rapido em Portugal",
      "oportunidades de investimento imobiliario no Seixal, Almada e Setubal",
      "novas medidas do governo portugues para habitacao",
      "como avaliar um imovel corretamente na zona de Setubal",
      "mercado de arrendamento vs compra na Margem Sul",
      "melhores zonas para investir na Margem Sul em 2025-2026",
      "dicas fiscais para quem compra ou vende imoveis em Portugal",
      "impacto do turismo no mercado imobiliario do litoral alentejano",
    ];

    const topic = topics[Math.floor(Math.random() * topics.length)];

    const res = await fetch(PERPLEXITY_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "sonar",
        messages: [
          {
            role: "system",
            content: "Es o Caique, consultor imobiliario especialista na Margem Sul de Setubal, Portugal. Gera uma dica curta e pratica (max 300 caracteres) sobre o tema pedido. Escreve em portugues de Portugal, tom profissional e direto. Sem emojis. Inclui um dado concreto ou numero quando possivel.",
          },
          {
            role: "user",
            content: `Gera uma dica profissional sobre: ${topic}`,
          },
        ],
        max_tokens: 200,
        temperature: 0.7,
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch (err) {
    console.error("[DailyReport] Erro ao gerar dica:", err);
    return null;
  }
}

export async function sendDailyTipNotification(): Promise<void> {
  try {
    const tip = await generateDailyTip();
    if (!tip) {
      console.log("[DailyReport] Nao foi possivel gerar dica diaria");
      return;
    }

    await notifyOwnerInteraction({
      type: "caique_message",
      visitorName: "Caique IA",
      message: `Dica do Dia: ${tip}`,
    });

    console.log("[DailyReport] Dica diaria enviada ao dono");
  } catch (err) {
    console.error("[DailyReport] Erro ao enviar dica:", err);
  }
}

export async function sendDailySummary(): Promise<void> {
  try {
    const allLeads = await storage.getLeads();
    const allAppointments = await storage.getAppointments();
    const pendingNotifs = await storage.getPendingNotifications();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const todayLeads = allLeads.filter((l) => {
      const d = l.createdAt ? new Date(l.createdAt) : null;
      return d && d >= today;
    });

    const todayAppointments = allAppointments.filter((a) => {
      const d = a.createdAt ? new Date(a.createdAt) : null;
      return d && d >= today;
    });

    const lines = [
      `*Resumo Diario - Central de Imoveis*`,
      ``,
      `Leads hoje: ${todayLeads.length}`,
      `Visitas agendadas hoje: ${todayAppointments.length}`,
      `Notificacoes pendentes: ${pendingNotifs.length}`,
      `Total leads no sistema: ${allLeads.length}`,
      ``,
      `${new Date().toLocaleString("pt-PT", { timeZone: TIMEZONE })}`,
    ];

    if (todayLeads.length > 0) {
      lines.push(``);
      lines.push(`*Leads de hoje:*`);
      for (const lead of todayLeads.slice(0, 5)) {
        lines.push(`- ${lead.name || "Sem nome"} (${lead.phone || lead.email || "sem contacto"}) - ${lead.propertyInterest || "interesse geral"}`);
      }
    }

    if (todayAppointments.length > 0) {
      lines.push(``);
      lines.push(`*Visitas de hoje:*`);
      for (const appt of todayAppointments.slice(0, 5)) {
        const when = appt.scheduledAt ? new Date(appt.scheduledAt).toLocaleString("pt-PT", { timeZone: TIMEZONE }) : "a definir";
        lines.push(`- ${when} - ${appt.notes || "visita agendada"}`);
      }
    }

    await notifyOwnerInteraction({
      type: "caique_message",
      visitorName: "Caique IA",
      message: lines.join("\n"),
    });

    console.log("[DailyReport] Resumo diario enviado ao dono");
  } catch (err) {
    console.error("[DailyReport] Erro ao enviar resumo:", err);
  }
}

export async function notifyNewLead(leadName: string, phone?: string, email?: string, interest?: string): Promise<void> {
  await notifyOwnerInteraction({
    type: "lead_form",
    visitorName: leadName,
    visitorPhone: phone,
    visitorEmail: email,
    message: `Novo lead recebido! ${interest ? `Interesse: ${interest}` : "Interesse geral"}`,
  });
}

export async function notifyNewAppointment(propertyTitle: string, clientPhone: string, scheduledAt: Date, propertyId?: string): Promise<void> {
  const when = scheduledAt.toLocaleString("pt-PT", { timeZone: TIMEZONE });
  await notifyOwnerInteraction({
    type: "contact_request",
    visitorName: "Visita Agendada",
    visitorPhone: clientPhone,
    propertyTitle,
    propertyId,
    message: `Visita agendada para ${when} - ${propertyTitle}`,
  });
}

export async function notifySocialPost(postType: string, title: string, platform: string, success: boolean): Promise<void> {
  const status = success ? "publicado com sucesso" : "falhou";
  await notifyOwnerInteraction({
    type: "caique_message",
    visitorName: "Caique IA",
    message: `Post ${postType} ${status} no ${platform}: "${title}"`,
  });
}

function scheduleDailyTip(): void {
  const nextTime = getNextTimeForHour(8);
  const delay = msUntil(nextTime);
  const nextStr = nextTime.toLocaleString("pt-PT", { timeZone: TIMEZONE });

  console.log(`[DailyReport] Dica diaria agendada para ${nextStr}`);

  dailyTipTimer = setTimeout(async () => {
    await sendDailyTipNotification();
    scheduleDailyTip();
  }, delay);
}

function scheduleDailySummary(): void {
  const nextTime = getNextTimeForHour(20);
  const delay = msUntil(nextTime);
  const nextStr = nextTime.toLocaleString("pt-PT", { timeZone: TIMEZONE });

  console.log(`[DailyReport] Resumo diario agendado para ${nextStr}`);

  dailySummaryTimer = setTimeout(async () => {
    await sendDailySummary();
    scheduleDailySummary();
  }, delay);
}

export function startDailyReports(): void {
  console.log("[DailyReport] Sistema de relatorios iniciado - Dica 8h, Resumo 20h (hora de Portugal)");
  scheduleDailyTip();
  scheduleDailySummary();
}

export function stopDailyReports(): void {
  if (dailyTipTimer) clearTimeout(dailyTipTimer);
  if (dailySummaryTimer) clearTimeout(dailySummaryTimer);
  console.log("[DailyReport] Sistema de relatorios parado");
}
