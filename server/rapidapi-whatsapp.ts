/**
 * RapidAPI WhatsApp Business Integration
 * Sends messages, documents, and PDFs via WhatsApp
 */

import axios, { AxiosInstance } from "axios";

export interface WhatsAppTextMessage {
  phone: string;
  message: string;
}

export interface WhatsAppMediaMessage {
  phone: string;
  mediaUrl?: string;
  mediaBase64?: string;
  filename?: string;
  caption?: string;
  mediaType: "image" | "document" | "video" | "audio";
}

export interface WhatsAppTemplateMessage {
  phone: string;
  templateName: string;
  templateParams: Record<string, string>;
  language?: string;
}

export interface WhatsAppSendResult {
  success: boolean;
  messageId?: string;
  status?: string;
  error?: string;
  timestamp?: string;
}

export interface WhatsAppStatus {
  connected: boolean;
  phoneNumber?: string;
  lastSeen?: string;
  error?: string;
}

class RapidAPIWhatsAppService {
  private client: AxiosInstance;
  private apiKey: string;
  private apiHost: string;
  private productId: string;
  private phoneId: string;

  constructor() {
    this.apiKey = process.env.RAPIDAPI_KEY || "";
    this.apiHost = process.env.RAPIDAPI_WHATSAPP_HOST || "maytapi-whatsapp.p.rapidapi.com";
    this.productId = process.env.WHATSAPP_PRODUCT_ID || "";
    this.phoneId = process.env.WHATSAPP_PHONE_ID || "";

    this.client = axios.create({
      baseURL: `https://${this.apiHost}`,
      headers: {
        "Content-Type": "application/json",
        "X-RapidAPI-Key": this.apiKey,
        "X-RapidAPI-Host": this.apiHost,
      },
      timeout: 30000,
    });

    if (this.apiKey) {
      console.log("RapidAPI WhatsApp service initialized");
    } else {
      console.warn("RapidAPI WhatsApp: API key not configured");
    }
  }

  /**
   * Normalize Portuguese phone number to international format
   */
  private normalizePhone(phone: string): string {
    let cleaned = phone.replace(/\D/g, "");

    if (cleaned.startsWith("9") && cleaned.length === 9) {
      cleaned = "351" + cleaned;
    }

    if (!cleaned.startsWith("351") && cleaned.length === 9) {
      cleaned = "351" + cleaned;
    }

    return cleaned;
  }

  /**
   * Send text message
   */
  async sendText(phone: string, message: string): Promise<WhatsAppSendResult> {
    try {
      if (!this.apiKey) {
        throw new Error("WhatsApp API key not configured");
      }

      const normalizedPhone = this.normalizePhone(phone);

      const response = await this.client.post(
        `/${this.productId}/${this.phoneId}/sendMessage`,
        {
          to_number: normalizedPhone,
          type: "text",
          message: message,
        }
      );

      return {
        success: response.data.success !== false,
        messageId: response.data.data?.msgId || response.data.messageId,
        status: response.data.status || "sent",
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error("WhatsApp send text error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Failed to send message",
      };
    }
  }

  /**
   * Send PDF document
   */
  async sendPDF(
    phone: string,
    pdfBuffer: Buffer,
    filename: string = "document.pdf",
    caption?: string
  ): Promise<WhatsAppSendResult> {
    try {
      if (!this.apiKey) {
        throw new Error("WhatsApp API key not configured");
      }

      const normalizedPhone = this.normalizePhone(phone);
      const base64Pdf = pdfBuffer.toString("base64");

      const response = await this.client.post(
        `/${this.productId}/${this.phoneId}/sendMessage`,
        {
          to_number: normalizedPhone,
          type: "document",
          message: caption || "",
          document: {
            base64: base64Pdf,
            filename: filename,
          },
        }
      );

      return {
        success: response.data.success !== false,
        messageId: response.data.data?.msgId || response.data.messageId,
        status: "sent",
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error("WhatsApp send PDF error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Failed to send PDF",
      };
    }
  }

  /**
   * Send image
   */
  async sendImage(
    phone: string,
    imageUrl: string,
    caption?: string
  ): Promise<WhatsAppSendResult> {
    try {
      if (!this.apiKey) {
        throw new Error("WhatsApp API key not configured");
      }

      const normalizedPhone = this.normalizePhone(phone);

      const response = await this.client.post(
        `/${this.productId}/${this.phoneId}/sendMessage`,
        {
          to_number: normalizedPhone,
          type: "image",
          message: caption || "",
          image: imageUrl,
        }
      );

      return {
        success: response.data.success !== false,
        messageId: response.data.data?.msgId || response.data.messageId,
        status: "sent",
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error("WhatsApp send image error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Failed to send image",
      };
    }
  }

  /**
   * Send property listing with images and PDF
   */
  async sendPropertyListing(
    phone: string,
    propertyTitle: string,
    propertyDetails: string,
    imageUrls: string[],
    pdfBuffer?: Buffer
  ): Promise<WhatsAppSendResult[]> {
    const results: WhatsAppSendResult[] = [];

    const textResult = await this.sendText(phone, propertyDetails);
    results.push(textResult);

    if (imageUrls.length > 0) {
      const mainImage = imageUrls[0];
      const imageResult = await this.sendImage(phone, mainImage, propertyTitle);
      results.push(imageResult);
    }

    if (pdfBuffer) {
      const pdfFilename = `${propertyTitle.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`;
      const pdfResult = await this.sendPDF(phone, pdfBuffer, pdfFilename);
      results.push(pdfResult);
    }

    return results;
  }

  /**
   * Send template message (for WhatsApp Business API)
   */
  async sendTemplate(
    phone: string,
    templateName: string,
    params: Record<string, string>,
    language: string = "pt_PT"
  ): Promise<WhatsAppSendResult> {
    try {
      if (!this.apiKey) {
        throw new Error("WhatsApp API key not configured");
      }

      const normalizedPhone = this.normalizePhone(phone);

      const response = await this.client.post(
        `/${this.productId}/${this.phoneId}/sendMessage`,
        {
          to_number: normalizedPhone,
          type: "template",
          template: {
            name: templateName,
            language: { code: language },
            components: Object.entries(params).map(([key, value]) => ({
              type: "body",
              parameters: [{ type: "text", text: value }],
            })),
          },
        }
      );

      return {
        success: response.data.success !== false,
        messageId: response.data.data?.msgId || response.data.messageId,
        status: "sent",
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error("WhatsApp send template error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Failed to send template",
      };
    }
  }

  /**
   * Get connection status
   */
  async getStatus(): Promise<WhatsAppStatus> {
    try {
      if (!this.apiKey) {
        return { connected: false, error: "API key not configured" };
      }

      const response = await this.client.get(
        `/${this.productId}/${this.phoneId}/status`
      );

      return {
        connected: response.data.status === "connected",
        phoneNumber: response.data.phoneNumber,
        lastSeen: response.data.lastSeen,
      };
    } catch (error) {
      return {
        connected: false,
        error: error instanceof Error ? error.message : "Status check failed",
      };
    }
  }

  /**
   * Check if service is available
   */
  isAvailable(): boolean {
    return !!this.apiKey;
  }
}

export const rapidApiWhatsApp = new RapidAPIWhatsAppService();
