/**
 * WhatsApp Automation Service
 * Handles automated WhatsApp message sending with templates, retries, and fallback
 */

import { rapidApiService } from "./rapidapi";
import { aiLeadAutomationAgent } from "./ai-lead-automation";
import { storage } from "./storage";
import OpenAI from "openai";

export interface WhatsAppMessage {
  phone: string;
  message: string;
  leadId?: string;
  type: "welcome" | "valuation" | "follow-up" | "custom" | "broadcast";
  templateId?: string;
  variables?: Record<string, string>;
}

export interface MessageDelivery {
  id: string;
  leadId?: string;
  phone: string;
  message: string;
  type: string;
  status: "pending" | "sent" | "failed" | "fallback_sms";
  attempts: number;
  lastAttempt: Date;
  sentAt?: Date;
  error?: string;
  messageId?: string;
}

export interface MessageTemplate {
  id: string;
  name: string;
  description: string;
  content: string;
  variables: string[];
  category: "welcome" | "valuation" | "follow-up";
}

/**
 * WhatsApp Automation Service
 */
export class WhatsAppAutomationService {
  private openai: OpenAI | null = null;
  private deliveryLog: Map<string, MessageDelivery> = new Map();
  private maxRetries = 3;
  private retryDelay = 5000; // 5 seconds

  constructor(openai?: OpenAI) {
    this.openai = openai || null;
  }

  setOpenAI(openai: OpenAI) {
    this.openai = openai;
  }

  /**
   * Get predefined message templates
   */
  getTemplates(): MessageTemplate[] {
    return [
      {
        id: "welcome",
        name: "Welcome Message",
        description: "Initial greeting to new lead",
        content:
          "Olá {name}! Bem-vindo à Imobit LeadFlow. Estamos aqui para ajudá-lo a encontrar o imóvel perfeito. Como posso ajudá-lo hoje?",
        variables: ["name"],
        category: "welcome",
      },
      {
        id: "valuation",
        name: "Valuation Request",
        description: "Request for property valuation",
        content:
          "Olá {name}! Gostaríamos de fazer uma avaliação gratuita do seu imóvel em {location}. Pode confirmar seu interesse?",
        variables: ["name", "location"],
        category: "valuation",
      },
      {
        id: "follow-up",
        name: "Follow-up Message",
        description: "Automated follow-up after initial contact",
        content:
          "Olá {name}! Apenas para confirmar - ainda tem interesse em {property}? Estamos prontos para ajudar!",
        variables: ["name", "property"],
        category: "follow-up",
      },
      {
        id: "appointment",
        name: "Appointment Reminder",
        description: "Reminder for scheduled appointment",
        content:
          "Olá {name}! Recordamos que tem uma visita marcada em {date} às {time}. Local: {address}. Até lá!",
        variables: ["name", "date", "time", "address"],
        category: "follow-up",
      },
      {
        id: "special-offer",
        name: "Special Offer",
        description: "Promotional message for new properties",
        content:
          "Novidade! {property} em {city} por apenas €{price}. Tem interesse? Responda SIM para mais informações!",
        variables: ["property", "city", "price"],
        category: "follow-up",
      },
    ];
  }

  /**
   * Send WhatsApp message with automatic retry and SMS fallback
   */
  async sendWhatsAppMessage(
    message: WhatsAppMessage
  ): Promise<MessageDelivery> {
    const deliveryId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const delivery: MessageDelivery = {
      id: deliveryId,
      leadId: message.leadId,
      phone: message.phone,
      message: message.message,
      type: message.type,
      status: "pending",
      attempts: 0,
      lastAttempt: new Date(),
    };

    // Try WhatsApp with retries
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      delivery.attempts = attempt;
      delivery.lastAttempt = new Date();

      try {
        const result = await this.sendViaWhatsAppAPI(
          message.phone,
          message.message
        );

        if (result.success) {
          delivery.status = "sent";
          delivery.sentAt = new Date();
          delivery.messageId = result.messageId;
          console.log(`✅ WhatsApp message sent to ${message.phone}`);
          this.deliveryLog.set(deliveryId, delivery);
          return delivery;
        }

        // Wait before retry
        if (attempt < this.maxRetries) {
          await new Promise((resolve) =>
            setTimeout(resolve, this.retryDelay * attempt)
          );
        }
      } catch (error) {
        console.warn(
          `WhatsApp attempt ${attempt} failed:`,
          error instanceof Error ? error.message : String(error)
        );
      }
    }

    // Fallback to SMS
    console.warn(`WhatsApp failed for ${message.phone}, falling back to SMS`);
    return this.sendViaSmsFallback(
      message.phone,
      message.message,
      deliveryId,
      message.leadId
    );
  }

  /**
   * Broadcast message to multiple leads
   */
  async broadcastMessage(
    leads: any[],
    templateId: string,
    customVariables?: Record<string, string>
  ): Promise<{ sent: number; failed: number; results: MessageDelivery[] }> {
    const templates = this.getTemplates();
    const template = templates.find((t) => t.id === templateId);

    if (!template) {
      throw new Error(`Template ${templateId} not found`);
    }

    const results: MessageDelivery[] = [];
    let sent = 0;
    let failed = 0;

    for (const lead of leads) {
      try {
        if (!lead.phone) {
          console.warn(`Skipping lead ${lead.id} - no phone number`);
          failed++;
          continue;
        }

        // Replace variables in template
        let messageContent = template.content;
        const variables = {
          name: lead.name || "Cliente",
          location: lead.propertyInterest || "em Portugal",
          property: lead.propertyInterest || "este imóvel",
          ...customVariables,
        };

        for (const [key, value] of Object.entries(variables)) {
          messageContent = messageContent.replace(`{${key}}`, String(value));
        }

        const delivery = await this.sendWhatsAppMessage({
          phone: lead.phone,
          message: messageContent,
          leadId: lead.id,
          type: "broadcast",
          templateId,
        });

        results.push(delivery);

        if (delivery.status === "sent" || delivery.status === "fallback_sms") {
          sent++;
        } else {
          failed++;
        }

        // Rate limiting - wait between messages
        await new Promise((resolve) => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`Failed to send to lead ${lead.id}:`, error);
        failed++;
      }
    }

    console.log(
      `📊 Broadcast complete: ${sent} sent, ${failed} failed out of ${leads.length}`
    );

    return { sent, failed, results };
  }

  /**
   * Send message with AI-generated content
   */
  async sendAIDynamicMessage(
    leadId: string,
    type: "welcome" | "follow-up" | "custom"
  ): Promise<MessageDelivery | null> {
    try {
      const lead = await storage.getLead(leadId);
      if (!lead) {
        throw new Error(`Lead ${leadId} not found`);
      }

      // Generate AI message
      const aiMessage = await this.generateAIMessage(lead, type);

      // Send the message
      const delivery = await this.sendWhatsAppMessage({
        phone: lead.phone,
        message: aiMessage,
        leadId,
        type,
      });

      return delivery;
    } catch (error) {
      console.error("AI message generation failed:", error);
      return null;
    }
  }

  /**
   * Generate dynamic message using AI
   */
  private async generateAIMessage(
    lead: any,
    type: "welcome" | "follow-up" | "custom"
  ): Promise<string> {
    if (!this.openai) {
      return this.generateFallbackMessage(lead, type);
    }

    try {
      const prompt =
        type === "welcome"
          ? `Generate a friendly WhatsApp welcome message for a real estate lead named ${lead.name} interested in ${lead.propertyInterest}. Keep it short (max 2 sentences) and in Portuguese.`
          : type === "follow-up"
            ? `Generate a friendly WhatsApp follow-up message for a real estate lead named ${lead.name}. Lead status: ${lead.status}. Encourage them to continue engagement. Keep it short and in Portuguese.`
            : `Generate a personalized WhatsApp message for real estate lead ${lead.name}. Context: ${lead.notes || "New lead"}. Keep it professional and in Portuguese.`;

      const response = await this.openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.8,
        max_tokens: 100,
      });

      return (
        response.choices[0]?.message?.content ||
        this.generateFallbackMessage(lead, type)
      );
    } catch (error) {
      console.warn("AI message generation failed, using fallback:", error);
      return this.generateFallbackMessage(lead, type);
    }
  }

  /**
   * Generate fallback message without AI
   */
  private generateFallbackMessage(
    lead: any,
    type: "welcome" | "follow-up" | "custom"
  ): string {
    if (type === "welcome") {
      return `Olá ${lead.name}! Bem-vindo à Imobit. Estou aqui para ajudá-lo a encontrar o imóvel perfeito. Como posso ajudar?`;
    } else if (type === "follow-up") {
      return `Olá ${lead.name}! Apenas para acompanhar - ainda tem interesse em ${lead.propertyInterest}? Estou à disposição!`;
    }
    return `Olá ${lead.name}! Aqui é a Imobit. Podemos ajudá-lo com algo?`;
  }

  /**
   * Send via WhatsApp API
   */
  private async sendViaWhatsAppAPI(
    phone: string,
    message: string
  ): Promise<{ success: boolean; messageId?: string }> {
    try {
      // Format phone
      const formattedPhone = phone.startsWith("+") ? phone : `+${phone}`;

      // Use RapidAPI WhatsApp service
      const response = await fetch(
        "https://whatsapp-api-send-message.p.rapidapi.com/send",
        {
          method: "POST",
          headers: {
            "X-RapidAPI-Key": process.env.RAPIDAPI_KEY || "",
            "X-RapidAPI-Host":
              process.env.RAPIDAPI_HOST || "whatsapp-api-send-message.p.rapidapi.com",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            phone: formattedPhone,
            message: message,
          }),
        }
      );

      if (!response.ok) {
        return { success: false };
      }

      const data = await response.json();
      return {
        success: data.success || data.status === "sent",
        messageId: data.messageId || data.id,
      };
    } catch (error) {
      console.error("WhatsApp API error:", error);
      return { success: false };
    }
  }

  /**
   * Send via SMS fallback
   */
  private async sendViaSmsFallback(
    phone: string,
    message: string,
    deliveryId: string,
    leadId?: string
  ): Promise<MessageDelivery> {
    const delivery: MessageDelivery = {
      id: deliveryId,
      leadId,
      phone,
      message,
      type: "fallback_sms",
      status: "fallback_sms",
      attempts: this.maxRetries,
      lastAttempt: new Date(),
      error: "WhatsApp failed - using SMS fallback",
    };

    try {
      // Format phone
      const formattedPhone = phone.startsWith("+") ? phone : `+${phone}`;

      // Send via SMS API
      const response = await fetch(
        "https://sms-api-gateway.p.rapidapi.com/send",
        {
          method: "POST",
          headers: {
            "X-RapidAPI-Key": process.env.RAPIDAPI_KEY || "",
            "X-RapidAPI-Host":
              process.env.RAPIDAPI_HOST || "sms-api-gateway.p.rapidapi.com",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            to: formattedPhone,
            message: message,
          }),
        }
      );

      if (response.ok) {
        const data = await response.json();
        delivery.sentAt = new Date();
        delivery.messageId = data.messageId || data.id;
        console.log(`📱 SMS fallback sent to ${phone}`);
      } else {
        delivery.status = "failed";
        delivery.error = `SMS API returned ${response.status}`;
        console.error(`SMS send failed: ${response.status}`);
      }
    } catch (error) {
      delivery.status = "failed";
      delivery.error = error instanceof Error ? error.message : "Unknown error";
      console.error("SMS fallback error:", error);
    }

    this.deliveryLog.set(deliveryId, delivery);
    return delivery;
  }

  /**
   * Get delivery status
   */
  getDeliveryStatus(deliveryId: string): MessageDelivery | undefined {
    return this.deliveryLog.get(deliveryId);
  }

  /**
   * Get all deliveries for a lead
   */
  getLeadDeliveries(leadId: string): MessageDelivery[] {
    return Array.from(this.deliveryLog.values()).filter(
      (d) => d.leadId === leadId
    );
  }

  /**
   * Send automatic welcome message when lead is created
   */
  async sendWelcomeMessage(lead: any): Promise<MessageDelivery | null> {
    if (!lead.phone) {
      console.warn(`Lead ${lead.id} has no phone - skipping welcome message`);
      return null;
    }

    try {
      return await this.sendAIDynamicMessage(lead.id, "welcome");
    } catch (error) {
      console.error("Failed to send welcome message:", error);
      return null;
    }
  }
}

export const whatsappAutomationService = new WhatsAppAutomationService();
