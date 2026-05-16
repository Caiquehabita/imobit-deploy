import { storage } from "./storage";
import type { WebSocketServer, WebSocket } from "ws";
import { sendWhatsAppText, isWhatsAppConfigured } from "./whatsapp-meta-api";

const OWNER_PHONE = "351910603386";
const SITE_URL = "https://imobitc.com";

export type InteractionType =
  | "lead_form"
  | "whatsapp_click"
  | "property_view"
  | "auction_bid"
  | "contact_request"
  | "caique_message";

interface InteractionEvent {
  type: InteractionType;
  visitorName?: string;
  visitorPhone?: string;
  visitorEmail?: string;
  propertyTitle?: string;
  propertyId?: string;
  message?: string;
  metadata?: Record<string, any>;
}

const TYPE_LABELS: Record<InteractionType, string> = {
  lead_form: "Novo Lead",
  whatsapp_click: "Clique WhatsApp",
  property_view: "Visita Imovel",
  auction_bid: "Lance Leilao",
  contact_request: "Pedido Contacto",
  caique_message: "Mensagem Caique",
};

let wssRef: WebSocketServer | null = null;
const authenticatedClients = new WeakSet<WebSocket>();

export function setWebSocketServer(wss: WebSocketServer) {
  wssRef = wss;
}

export function markClientAuthenticated(client: WebSocket) {
  authenticatedClients.add(client);
}

function buildOwnerMessage(event: InteractionEvent): string {
  const label = TYPE_LABELS[event.type] || event.type;
  const lines: string[] = [
    `*${label}* na Central de Imoveis`,
    ``,
  ];

  if (event.visitorName) lines.push(`Nome: ${event.visitorName}`);
  if (event.visitorPhone) lines.push(`Telefone: ${event.visitorPhone}`);
  if (event.visitorEmail) lines.push(`Email: ${event.visitorEmail}`);
  if (event.propertyTitle) lines.push(`Imovel: ${event.propertyTitle}`);
  if (event.message) lines.push(`Mensagem: ${event.message}`);

  lines.push(``);
  lines.push(`${new Date().toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}`);

  if (event.propertyId) {
    lines.push(`Ver: ${SITE_URL}/properties/${event.propertyId}`);
  }

  return lines.filter(l => l !== undefined).join("\n");
}

function buildWaLink(message: string): string {
  return `https://wa.me/${OWNER_PHONE}?text=${encodeURIComponent(message)}`;
}

function broadcastToWebSocket(event: InteractionEvent, waLink: string) {
  if (!wssRef) return;

  const payload = JSON.stringify({
    type: "interaction_alert",
    data: {
      interactionType: event.type,
      label: TYPE_LABELS[event.type],
      propertyTitle: event.propertyTitle,
      waLink,
      timestamp: new Date().toISOString(),
    },
  });

  wssRef.clients.forEach((client: WebSocket) => {
    if (client.readyState === 1 && authenticatedClients.has(client)) {
      client.send(payload);
    }
  });
}

export async function notifyOwnerInteraction(event: InteractionEvent): Promise<void> {
  const message = buildOwnerMessage(event);
  const waLink = buildWaLink(message);

  let notifStatus = "pending";
  let sentAt: Date | null = null;

  if (isWhatsAppConfigured()) {
    const result = await sendWhatsAppText(OWNER_PHONE, message);
    if (result.success) {
      notifStatus = "sent";
      sentAt = new Date();
      console.log(`[OwnerNotify] WhatsApp enviado ao dono: ${TYPE_LABELS[event.type]}`);
    } else {
      console.log(`[OwnerNotify] WhatsApp falhou (${result.error}), mantendo link wa.me`);
    }
  }

  await storage.createPropertyNotification({
    propertyId: event.propertyId || null,
    buyerId: null,
    leadId: null,
    phone: event.visitorPhone || "website",
    name: event.visitorName || null,
    message,
    waLink,
    matchScore: null,
    status: notifStatus,
    sentAt,
  });

  broadcastToWebSocket(event, waLink);

  console.log(`[OwnerNotify] ${TYPE_LABELS[event.type]}: ${event.visitorName || "Visitante"} - ${event.propertyTitle || "geral"}`);
}
