/**
 * Notification Service
 * Sends notifications via WhatsApp and Email
 * Uses RapidAPI WhatsApp integration for message delivery
 */

import nodemailer from "nodemailer";
import type { Property, Buyer } from "@shared/schema";
import { rapidApiWhatsApp } from "./rapidapi-whatsapp";

export interface WhatsAppMessage {
  phone: string;
  message: string;
  mediaUrl?: string;
  pdfBuffer?: Buffer;
}

export interface EmailMessage {
  to: string;
  subject: string;
  body: string;
  html?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }>;
}

export interface NotificationResult {
  success: boolean;
  channel: "whatsapp" | "email";
  recipient: string;
  messageId?: string;
  error?: string;
}

export interface ServiceChannelStatus {
  available: boolean;
  configured: boolean;
  lastError?: string;
  lastChecked?: string;
}

export interface NotificationStatus {
  whatsapp: ServiceChannelStatus;
  email: ServiceChannelStatus;
}

export class NotificationService {
  private emailTransporter: nodemailer.Transporter | null = null;
  private whatsappApiKey: string;
  private whatsappApiHost: string;
  private lastWhatsappError: string | undefined;
  private lastEmailError: string | undefined;
  private whatsappAvailable: boolean = false;
  private emailAvailable: boolean = false;

  constructor() {
    this.whatsappApiKey = process.env.RAPIDAPI_KEY || "";
    this.whatsappApiHost = process.env.RAPIDAPI_HOST || "maytapi-whatsapp.p.rapidapi.com";
    this.whatsappAvailable = !!this.whatsappApiKey;
    this.initializeEmail();
  }

  /**
   * Initialize email transporter
   */
  private initializeEmail(): void {
    const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
    const smtpPort = parseInt(process.env.SMTP_PORT || "587");
    const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
    const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

    if (smtpUser && smtpPass) {
      this.emailTransporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      this.emailAvailable = true;
      console.log("Email transporter initialized");
    } else {
      this.emailAvailable = false;
      console.warn("Email credentials not configured - email disabled");
    }
  }

  /**
   * Send WhatsApp message via RapidAPI WhatsApp service
   */
  async sendWhatsApp(
    phone: string,
    message: string,
    pdfBuffer?: Buffer
  ): Promise<NotificationResult> {
    try {
      const normalizedPhone = this.normalizePhone(phone);

      if (!rapidApiWhatsApp.isAvailable() && !this.whatsappApiKey) {
        throw new Error("WhatsApp API key not configured");
      }

      const textResult = await rapidApiWhatsApp.sendText(phone, message);

      if (!textResult.success) {
        throw new Error(textResult.error || "Failed to send WhatsApp message");
      }

      if (pdfBuffer) {
        await rapidApiWhatsApp.sendPDF(phone, pdfBuffer, "imovel.pdf");
      }

      return {
        success: true,
        channel: "whatsapp",
        recipient: normalizedPhone,
        messageId: textResult.messageId,
      };
    } catch (error) {
      console.error("WhatsApp send error:", error);
      this.lastWhatsappError = error instanceof Error ? error.message : "Unknown error";
      return {
        success: false,
        channel: "whatsapp",
        recipient: phone,
        error: this.lastWhatsappError,
      };
    }
  }

  /**
   * Send email with optional PDF attachment
   */
  async sendEmail(
    email: string,
    subject: string,
    body: string,
    pdfBuffer?: Buffer,
    pdfFilename?: string
  ): Promise<NotificationResult> {
    try {
      if (!this.emailTransporter) {
        throw new Error("Email transporter not configured");
      }

      const mailOptions: nodemailer.SendMailOptions = {
        from: `IMOBIT <${process.env.SMTP_USER || "noreply@imobit.com"}>`,
        to: email,
        subject: subject,
        text: body,
        html: this.formatEmailHtml(body),
      };

      // Add PDF attachment if provided
      if (pdfBuffer) {
        mailOptions.attachments = [
          {
            filename: pdfFilename || "imovel.pdf",
            content: pdfBuffer,
            contentType: "application/pdf",
          },
        ];
      }

      const result = await this.emailTransporter.sendMail(mailOptions);

      return {
        success: true,
        channel: "email",
        recipient: email,
        messageId: result.messageId,
      };
    } catch (error) {
      console.error("Email send error:", error);
      this.lastEmailError = error instanceof Error ? error.message : "Unknown error";
      return {
        success: false,
        channel: "email",
        recipient: email,
        error: this.lastEmailError,
      };
    }
  }

  /**
   * Send property notification to buyer
   */
  async sendPropertyNotification(
    buyer: Buyer,
    property: Property,
    pdfBuffer?: Buffer,
    channel: "whatsapp" | "email" | "both" = "both"
  ): Promise<NotificationResult[]> {
    const results: NotificationResult[] = [];

    const message = this.formatPropertyMessage(buyer, property);
    const subject = `Imovel encontrado para si: ${property.title}`;

    // Send WhatsApp
    if ((channel === "whatsapp" || channel === "both") && buyer.phone) {
      const whatsappResult = await this.sendWhatsApp(
        buyer.phone,
        message,
        pdfBuffer
      );
      results.push(whatsappResult);
    }

    // Send Email
    if ((channel === "email" || channel === "both") && buyer.email) {
      const emailResult = await this.sendEmail(
        buyer.email,
        subject,
        message,
        pdfBuffer,
        `${property.title.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`
      );
      results.push(emailResult);
    }

    return results;
  }

  /**
   * Format property message for buyer
   */
  private formatPropertyMessage(buyer: Buyer, property: Property): string {
    const price = new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(property.price);

    return `Ola ${buyer.name}!

Encontramos um imovel que corresponde aos seus criterios:

${property.title}
Localizacao: ${property.location}, ${property.city}
Preco: ${price}
Quartos: ${property.bedrooms} | WC: ${property.bathrooms} | Area: ${property.area}m2

${property.description ? property.description.substring(0, 200) + "..." : ""}

Para mais informacoes ou agendar uma visita, entre em contacto:
Tel: +351 910 603 386
Email: caiqueimobit@gmail.com
Site: imobitc.com

IMOBIT - A sua imobiliaria de confianca`;
  }

  /**
   * Format email body as HTML
   */
  private formatEmailHtml(body: string): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .header { background: #1e3a5f; color: white; padding: 20px; text-align: center; }
    .header h1 { margin: 0; color: #f59e0b; }
    .content { padding: 20px; }
    .footer { background: #f3f4f6; padding: 15px; text-align: center; font-size: 12px; color: #666; }
    .cta { background: #f59e0b; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block; margin: 15px 0; }
  </style>
</head>
<body>
  <div class="header">
    <h1>IMOBIT</h1>
    <p>A sua imobiliaria de confianca</p>
  </div>
  <div class="content">
    ${body.replace(/\n/g, "<br>")}
  </div>
  <div class="footer">
    <p>IMOBIT | +351 910 603 386 | caiqueimobit@gmail.com</p>
    <p>Setubal, Portugal | imobitc.com</p>
  </div>
</body>
</html>`;
  }

  /**
   * Normalize phone number to international format
   */
  private normalizePhone(phone: string): string {
    // Remove all non-numeric characters
    let cleaned = phone.replace(/\D/g, "");

    // Add Portugal country code if not present
    if (cleaned.startsWith("9") && cleaned.length === 9) {
      cleaned = "351" + cleaned;
    }

    // Ensure it starts with country code
    if (!cleaned.startsWith("351") && cleaned.length === 9) {
      cleaned = "351" + cleaned;
    }

    return cleaned;
  }

  /**
   * Check if services are available (legacy - use getDetailedStatus for more info)
   */
  getServiceStatus(): {
    whatsapp: boolean;
    email: boolean;
  } {
    return {
      whatsapp: !!this.whatsappApiKey,
      email: !!this.emailTransporter,
    };
  }

  /**
   * Get detailed status of all notification channels
   */
  getDetailedStatus(): NotificationStatus {
    return {
      whatsapp: {
        available: this.whatsappAvailable,
        configured: !!this.whatsappApiKey,
        lastError: this.lastWhatsappError,
        lastChecked: new Date().toISOString(),
      },
      email: {
        available: this.emailAvailable,
        configured: !!this.emailTransporter,
        lastError: this.lastEmailError,
        lastChecked: new Date().toISOString(),
      },
    };
  }

  /**
   * Check actual connectivity to notification services
   */
  async checkConnectivity(): Promise<NotificationStatus> {
    const status: NotificationStatus = {
      whatsapp: {
        available: false,
        configured: !!this.whatsappApiKey,
        lastChecked: new Date().toISOString(),
      },
      email: {
        available: false,
        configured: !!this.emailTransporter,
        lastChecked: new Date().toISOString(),
      },
    };

    // Check WhatsApp connectivity - always check if API key is configured
    if (this.whatsappApiKey) {
      try {
        if (rapidApiWhatsApp.isAvailable()) {
          const whatsappStatus = await rapidApiWhatsApp.getStatus();
          status.whatsapp.available = whatsappStatus.connected;
          if (!whatsappStatus.connected && whatsappStatus.error) {
            status.whatsapp.lastError = whatsappStatus.error;
            this.lastWhatsappError = whatsappStatus.error;
          } else if (whatsappStatus.connected) {
            this.lastWhatsappError = undefined; // Clear error on success
          }
        } else {
          status.whatsapp.available = false;
          const errorMsg = "WhatsApp service not properly configured (missing RAPIDAPI_HOST or credentials)";
          status.whatsapp.lastError = errorMsg;
          this.lastWhatsappError = errorMsg;
        }
      } catch (error) {
        status.whatsapp.available = false;
        const errorMsg = error instanceof Error ? error.message : "Connection failed";
        status.whatsapp.lastError = errorMsg;
        this.lastWhatsappError = errorMsg;
      }
    } else {
      status.whatsapp.lastError = "RAPIDAPI_KEY not configured";
      this.lastWhatsappError = "RAPIDAPI_KEY not configured";
    }

    // Check Email connectivity
    if (this.emailTransporter) {
      try {
        await this.emailTransporter.verify();
        status.email.available = true;
        this.lastEmailError = undefined; // Clear error on success
      } catch (error) {
        status.email.available = false;
        const errorMsg = error instanceof Error ? error.message : "SMTP verification failed";
        status.email.lastError = errorMsg;
        this.lastEmailError = errorMsg;
      }
    } else {
      status.email.lastError = "Email not configured (missing SMTP credentials)";
      this.lastEmailError = "Email not configured (missing SMTP credentials)";
    }

    // Update internal state
    this.whatsappAvailable = status.whatsapp.available;
    this.emailAvailable = status.email.available;

    return status;
  }
}

export const notificationService = new NotificationService();
