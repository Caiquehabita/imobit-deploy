import fetch from "node-fetch";

const GRAPH_API_URL = "https://graph.facebook.com/v21.0";

interface WhatsAppSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

function getConfig() {
  return {
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN || "",
  };
}

export function isWhatsAppConfigured(): boolean {
  const config = getConfig();
  return !!(config.phoneNumberId && config.accessToken);
}

function formatPhoneForApi(phone: string): string {
  let cleaned = phone.replace(/[\s\-\(\)\+]/g, "");
  if (!cleaned.startsWith("351") && cleaned.length === 9) {
    cleaned = "351" + cleaned;
  }
  return cleaned;
}

export async function sendWhatsAppText(to: string, message: string): Promise<WhatsAppSendResult> {
  const config = getConfig();
  if (!config.phoneNumberId || !config.accessToken) {
    return { success: false, error: "WhatsApp Business API nao configurada" };
  }

  const phone = formatPhoneForApi(to);

  try {
    const res = await fetch(`${GRAPH_API_URL}/${config.phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: phone,
        type: "text",
        text: {
          preview_url: true,
          body: message,
        },
      }),
    });

    const data = await res.json() as any;

    if (!res.ok) {
      const errMsg = data?.error?.message || `HTTP ${res.status}`;
      console.error(`[WhatsApp-Meta] Erro ao enviar para ${phone}: ${errMsg}`);
      return { success: false, error: errMsg };
    }

    const messageId = data?.messages?.[0]?.id;
    console.log(`[WhatsApp-Meta] Mensagem enviada para ${phone} (ID: ${messageId})`);
    return { success: true, messageId };
  } catch (err: any) {
    console.error(`[WhatsApp-Meta] Erro de rede: ${err.message}`);
    return { success: false, error: err.message };
  }
}

export async function sendWhatsAppImage(to: string, imageUrl: string, caption?: string): Promise<WhatsAppSendResult> {
  const config = getConfig();
  if (!config.phoneNumberId || !config.accessToken) {
    return { success: false, error: "WhatsApp Business API nao configurada" };
  }

  const phone = formatPhoneForApi(to);

  try {
    const res = await fetch(`${GRAPH_API_URL}/${config.phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: phone,
        type: "image",
        image: {
          link: imageUrl,
          caption: caption || "",
        },
      }),
    });

    const data = await res.json() as any;

    if (!res.ok) {
      const errMsg = data?.error?.message || `HTTP ${res.status}`;
      console.error(`[WhatsApp-Meta] Erro ao enviar imagem para ${phone}: ${errMsg}`);
      return { success: false, error: errMsg };
    }

    const messageId = data?.messages?.[0]?.id;
    console.log(`[WhatsApp-Meta] Imagem enviada para ${phone} (ID: ${messageId})`);
    return { success: true, messageId };
  } catch (err: any) {
    console.error(`[WhatsApp-Meta] Erro de rede (imagem): ${err.message}`);
    return { success: false, error: err.message };
  }
}

export async function sendWhatsAppTemplate(to: string, templateName: string, languageCode: string = "pt_PT", parameters?: string[]): Promise<WhatsAppSendResult> {
  const config = getConfig();
  if (!config.phoneNumberId || !config.accessToken) {
    return { success: false, error: "WhatsApp Business API nao configurada" };
  }

  const phone = formatPhoneForApi(to);

  const templateBody: any = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: phone,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
    },
  };

  if (parameters && parameters.length > 0) {
    templateBody.template.components = [
      {
        type: "body",
        parameters: parameters.map(p => ({ type: "text", text: p })),
      },
    ];
  }

  try {
    const res = await fetch(`${GRAPH_API_URL}/${config.phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(templateBody),
    });

    const data = await res.json() as any;

    if (!res.ok) {
      const errMsg = data?.error?.message || `HTTP ${res.status}`;
      console.error(`[WhatsApp-Meta] Erro template para ${phone}: ${errMsg}`);
      return { success: false, error: errMsg };
    }

    const messageId = data?.messages?.[0]?.id;
    console.log(`[WhatsApp-Meta] Template '${templateName}' enviado para ${phone} (ID: ${messageId})`);
    return { success: true, messageId };
  } catch (err: any) {
    console.error(`[WhatsApp-Meta] Erro de rede (template): ${err.message}`);
    return { success: false, error: err.message };
  }
}
