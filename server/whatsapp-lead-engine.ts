/**
 * WhatsApp Lead Engine
 * Alternative WhatsApp integration using Meta Business API
 */

import { storage } from "./storage";

interface LeadContact {
  id: string;
  name: string;
  phone: string;
  email: string;
  propertyId: string;
  interestLevel: "hot" | "warm" | "cold";
}

interface WhatsAppMessage {
  id: string;
  leadId: string;
  content: string;
  status: "sent" | "delivered" | "read" | "failed";
  timestamp: Date;
  messageType: "initial_contact" | "follow_up" | "schedule" | "reminder";
}

class WhatsAppLeadEngine {
  private apiUrl = "https://graph.facebook.com/v18.0";
  private businessPhoneId: string =
    process.env.WHATSAPP_BUSINESS_PHONE_ID || "";
  private accessToken: string = process.env.WHATSAPP_BUSINESS_TOKEN || "";
  private businessNumber: string = process.env.WHATSAPP_BUSINESS_NUMBER || "";

  async sendInitialContact(
    lead: LeadContact,
    propertyTitle: string
  ): Promise<WhatsAppMessage> {
    const message = `Ola ${lead.name}!\n\nVimos seu interesse em ${propertyTitle}. Adorariamos ajudar!\n\nQual a melhor hora para uma conversa?\n\nVisit: https://imobitc.com`;
    return this.sendMessage(lead, message, "initial_contact");
  }

  async sendFollowUp(
    lead: LeadContact,
    propertyTitle: string
  ): Promise<WhatsAppMessage> {
    const message = `Oi ${lead.name}!\n\nTemos novidades sobre ${propertyTitle}!\nGostaria de agendar uma visita?\n\nhttps://imobitc.com/schedule`;
    return this.sendMessage(lead, message, "follow_up");
  }

  async sendScheduleReminder(
    lead: LeadContact,
    appointmentTime: Date
  ): Promise<WhatsAppMessage> {
    const time = appointmentTime.toLocaleString("pt-BR");
    const message = `Lembrete: Sua visita esta marcada para ${time}!\n\nEstamos aguardando!\n\nhttps://imobitc.com`;
    return this.sendMessage(lead, message, "reminder");
  }

  private async sendMessage(
    lead: LeadContact,
    messageText: string,
    messageType: WhatsAppMessage["messageType"]
  ): Promise<WhatsAppMessage> {
    try {
      const response = await fetch(
        `${this.apiUrl}/${this.businessPhoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: lead.phone,
            type: "text",
            text: { body: messageText },
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      return {
        id: data.messages?.[0]?.id || `msg_${Date.now()}`,
        leadId: lead.id,
        content: messageText,
        status: "sent",
        timestamp: new Date(),
        messageType,
      };
    } catch (error) {
      console.error("Erro ao enviar WhatsApp:", error);
      return {
        id: `msg_${Date.now()}`,
        leadId: lead.id,
        content: messageText,
        status: "failed",
        timestamp: new Date(),
        messageType,
      };
    }
  }

  async processNewLeads(): Promise<void> {
    try {
      const leads = await storage.getAllLeads();
      const newLeads = leads.filter((l) => l.status === "new");

      for (const lead of newLeads) {
        if (lead.phone && lead.interestedPropertyId) {
          const property = await storage.getProperty(lead.interestedPropertyId);
          if (property) {
            const leadContact: LeadContact = {
              id: lead.id,
              name: lead.name,
              phone: lead.phone,
              email: lead.email || "",
              propertyId: property.id,
              interestLevel: "warm",
            };

            await this.sendInitialContact(leadContact, property.title);
            await storage.updateLead(lead.id, { status: "contacted" });

            console.log(`Initial contact sent to lead ${lead.name}`);
          }
        }
      }
    } catch (error) {
      console.error("Error processing new leads:", error);
    }
  }
}

export const whatsappLeadEngine = new WhatsAppLeadEngine();
export { WhatsAppLeadEngine };
