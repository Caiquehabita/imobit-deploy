declare global {
  interface Window {
    dataLayer: Record<string, unknown>[];
    gtag: (...args: unknown[]) => void;
  }
}

function pushDataLayer(event: string, category: string, label: string) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event,
    event_category: category,
    event_label: label,
  });
}

function gtagConversion(sendTo: string) {
  if (typeof window.gtag === "function") {
    window.gtag("event", "conversion", { send_to: sendTo });
  }
}

const ADS_ID = "AW-17381439662";

export function trackWhatsAppClick(label = "whatsapp_imovel") {
  pushDataLayer("whatsapp_click", "conversao", label);
  gtagConversion(`${ADS_ID}/whatsapp_click`);
}

export function trackLeadPublicarProcura() {
  pushDataLayer("lead_publicar_procura", "conversao", "formulario_procura");
  gtagConversion(`${ADS_ID}/lead_form`);
}

export function trackAgendarVisita() {
  pushDataLayer("agendar_visita", "conversao", "agendamento");
  gtagConversion(`${ADS_ID}/agendar_visita`);
}

export function trackLicitarLeilao() {
  pushDataLayer("licitar_leilao", "conversao", "leilao");
  gtagConversion(`${ADS_ID}/licitar`);
}

export function trackPesquisaIA() {
  pushDataLayer("pesquisa_ia", "engagement", "ia_search");
}

export function trackVerImovel(title: string) {
  pushDataLayer("ver_imovel", "engagement", title || "imovel");
}
