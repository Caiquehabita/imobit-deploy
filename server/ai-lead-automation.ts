/**
 * AI Lead Automation Agent
 * Handles automatic lead qualification, nurturing, and follow-up
 * Integrates with OpenAI for intelligent decision-making
 */

import OpenAI from "openai";
import { storage } from "./storage";
import type { Lead, Property, Appointment } from "@shared/schema";

interface QualificationScore {
  leadId: string;
  qualityScore: number; // 0-100
  category: "hot" | "warm" | "cold" | "unqualified";
  scoringFactors: {
    contactQuality: number;
    propertyMatch: number;
    engagementLevel: number;
    conversionProbability: number;
  };
  recommendation: string;
  nextAction: string;
}

interface NurturingContent {
  leadId: string;
  contentType: "email" | "whatsapp" | "sms" | "property_recommendation";
  subject?: string;
  content: string;
  sendingTime: Date;
  priority: "low" | "medium" | "high";
}

interface FollowUpPlan {
  leadId: string;
  currentStatus: string;
  daysSinceContact: number;
  suggestedActions: {
    action: string;
    urgency: "low" | "medium" | "high";
    reason: string;
    estimatedConversionBoost: number; // percentage
  }[];
  riskOfLoss: number; // 0-100
  opportunityScore: number; // 0-100
}

interface LeadInsight {
  leadId: string;
  summary: string;
  strengths: string[];
  concerns: string[];
  aiRecommendations: string[];
  estimatedClosingProbability: number;
  estimatedTimeToClose: string; // e.g., "7-14 days"
}

export class AILeadAutomationAgent {
  private openai: OpenAI | null = null;

  constructor(openai?: OpenAI) {
    this.openai = openai || null;
  }

  setOpenAI(openai: OpenAI) {
    this.openai = openai;
  }

  /**
   * Qualify a lead automatically using AI
   */
  async qualifyLead(lead: Lead): Promise<QualificationScore> {
    if (!this.openai) {
      return this.qualifyLeadFallback(lead);
    }

    try {
      const recentMessages = await storage.getAllMessages(lead.id);
      const messagesText = recentMessages
        .slice(-5)
        .map((m: any) => `${m.senderType}: ${m.content}`)
        .join("\n");

      let property = null;
      if (lead.interestedPropertyId) {
        property = await storage.getProperty(lead.interestedPropertyId);
      }

      const prompt = `You are an expert real estate lead qualification specialist. Analyze this lead and provide a qualification score.

Lead Information:
- Name: ${lead.name}
- Email: ${lead.email}
- Phone: ${lead.phone}
- Property Interest: ${lead.propertyInterest}
- Source: ${lead.source}
- Current Status: ${lead.status}
- Notes: ${lead.notes || "None"}
- Days in System: ${lead.createdAt ? Math.floor((Date.now() - lead.createdAt.getTime()) / (1000 * 60 * 60 * 24)) : 0}

Recent Messages:
${messagesText || "No recent messages"}

${
  property
    ? `
Property of Interest:
- Title: ${property.title}
- Price: €${property.price}
- Location: ${property.city}
- Type: ${property.propertyType}
`
    : ""
}

Provide a JSON response with:
{
  "qualityScore": <0-100>,
  "category": "<hot|warm|cold|unqualified>",
  "scoringFactors": {
    "contactQuality": <0-100>,
    "propertyMatch": <0-100>,
    "engagementLevel": <0-100>,
    "conversionProbability": <0-100>
  },
  "recommendation": "<brief recommendation>",
  "nextAction": "<specific action to take>"
}`;

      const response = await this.openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
      });

      const content = response.choices[0]?.message?.content || "";
      const jsonMatch = content.match(/\{[\s\S]*\}/);

      if (!jsonMatch) {
        return this.qualifyLeadFallback(lead);
      }

      const result = JSON.parse(jsonMatch[0]);

      return {
        leadId: lead.id,
        qualityScore: result.qualityScore || 50,
        category: result.category || "warm",
        scoringFactors: result.scoringFactors || {
          contactQuality: 50,
          propertyMatch: 50,
          engagementLevel: 50,
          conversionProbability: 50,
        },
        recommendation: result.recommendation || "Review this lead manually",
        nextAction: result.nextAction || "Schedule follow-up call",
      };
    } catch (error) {
      console.error("Error qualifying lead with AI:", error);
      return this.qualifyLeadFallback(lead);
    }
  }

  /**
   * Fallback lead qualification (no AI)
   */
  private qualifyLeadFallback(lead: Lead): QualificationScore {
    let score = 50;
    const factors = {
      contactQuality: 50,
      propertyMatch: 50,
      engagementLevel: 50,
      conversionProbability: 50,
    };

    // Contact quality
    if (lead.email && lead.phone) {
      factors.contactQuality = 80;
      score += 10;
    } else if (lead.email || lead.phone) {
      factors.contactQuality = 60;
      score += 5;
    }

    // Engagement level
    if (lead.status === "contacted") {
      factors.engagementLevel = 70;
      score += 8;
    } else if (lead.status === "qualified") {
      factors.engagementLevel = 90;
      score += 15;
    }

    // Days in system
    const daysInSystem = lead.createdAt
      ? Math.floor(
          (Date.now() - lead.createdAt.getTime()) / (1000 * 60 * 60 * 24)
        )
      : 0;
    if (daysInSystem > 30) {
      score -= 10;
    }

    // Determine category
    let category: "hot" | "warm" | "cold" | "unqualified";
    if (score >= 80) {
      category = "hot";
    } else if (score >= 60) {
      category = "warm";
    } else if (score >= 40) {
      category = "cold";
    } else {
      category = "unqualified";
    }

    return {
      leadId: lead.id,
      qualityScore: Math.min(100, Math.max(0, score)),
      category,
      scoringFactors: factors,
      recommendation: `Lead classified as ${category}. Prioritize accordingly.`,
      nextAction:
        category === "hot" ? "Call immediately" : "Schedule follow-up",
    };
  }

  /**
   * Generate nurturing content for a lead
   */
  async generateNurturingContent(lead: Lead): Promise<NurturingContent[]> {
    if (!this.openai) {
      return this.generateNurturingContentFallback(lead);
    }

    try {
      const contents: NurturingContent[] = [];

      const prompt = `You are a real estate marketing expert. Create personalized nurturing content for this lead.

Lead Information:
- Name: ${lead.name}
- Interest: ${lead.propertyInterest}
- Phone: ${lead.phone}
- Email: ${lead.email}
- Source: ${lead.source}
- Status: ${lead.status}

Generate 3 different nurturing messages in this JSON format:
[
  {
    "contentType": "<email|whatsapp|sms>",
    "subject": "<email subject or empty>",
    "content": "<message content - max 160 chars for SMS, max 1000 for others>",
    "priority": "<low|medium|high>"
  },
  ...
]

Each message should:
- Be personalized to ${lead.name}
- Reference their property interest
- Include a call-to-action
- Be appropriate for the channel`;

      const response = await this.openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.8,
      });

      const content = response.choices[0]?.message?.content || "";
      const jsonMatch = content.match(/\[[\s\S]*\]/);

      if (!jsonMatch) {
        return this.generateNurturingContentFallback(lead);
      }

      const messages = JSON.parse(jsonMatch[0]);

      for (const msg of messages) {
        contents.push({
          leadId: lead.id,
          contentType: msg.contentType || "email",
          subject: msg.subject,
          content: msg.content,
          sendingTime: new Date(),
          priority: msg.priority || "medium",
        });
      }

      return contents;
    } catch (error) {
      console.error("Error generating nurturing content:", error);
      return this.generateNurturingContentFallback(lead);
    }
  }

  /**
   * Fallback nurturing content generation
   */
  private generateNurturingContentFallback(lead: Lead): NurturingContent[] {
    return [
      {
        leadId: lead.id,
        contentType: "email",
        subject: `${lead.name}, encontrámos o imóvel perfeito para si`,
        content: `Olá ${lead.name},

Temos excelentes notícias! Encontrámos ${lead.propertyInterest || "imóveis"} que podem ser do seu interesse em Setúbal.

Clique para ver as opções disponíveis ou agende uma visita.

Atenciosamente,
Equipa Imobit LeadFlow`,
        sendingTime: new Date(),
        priority: "high",
      },
      {
        leadId: lead.id,
        contentType: "whatsapp",
        content: `Olá ${lead.name}! Temos excelentes oportunidades de imóveis em Setúbal. Quer conhecer as opções disponíveis?`,
        sendingTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        priority: "medium",
      },
      {
        leadId: lead.id,
        contentType: "property_recommendation",
        content: `Baseado no seu interesse, recomendamos que visite nosso catálogo atualizado com as melhores ofertas da região.`,
        sendingTime: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        priority: "low",
      },
    ];
  }

  /**
   * Generate follow-up plan for a lead
   */
  async generateFollowUpPlan(lead: Lead): Promise<FollowUpPlan> {
    if (!this.openai) {
      return this.generateFollowUpPlanFallback(lead);
    }

    try {
      const allAppointments = await storage.getAllAppointments();
      const appointments = allAppointments.filter((a: any) => a.leadId === lead.id);
      const messages = await storage.getAllMessages(lead.id);
      const daysSinceContact = await this.calculateDaysSinceContact(lead);

      const appointmentsText = appointments
        .slice(-3)
        .map(
          (a: any) =>
            `${a.status} - ${a.scheduledAt.toLocaleDateString()} at ${a.scheduledAt.toLocaleTimeString()}`
        )
        .join("\n");

      const prompt = `You are a real estate sales expert. Create a follow-up strategy for this lead.

Lead Information:
- Name: ${lead.name}
- Status: ${lead.status}
- Days Since Contact: ${daysSinceContact}
- Interest: ${lead.propertyInterest}
- Messages Sent: ${messages.length}
- Recent Appointments:
${appointmentsText || "None"}

Generate a follow-up plan in this JSON format:
{
  "suggestedActions": [
    {
      "action": "<specific action>",
      "urgency": "<low|medium|high>",
      "reason": "<why this action>",
      "estimatedConversionBoost": <0-50>
    },
    ...
  ],
  "riskOfLoss": <0-100>,
  "opportunityScore": <0-100>
}

Provide 3-5 specific, actionable follow-up suggestions.`;

      const response = await this.openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
      });

      const content = response.choices[0]?.message?.content || "";
      const jsonMatch = content.match(/\{[\s\S]*\}/);

      if (!jsonMatch) {
        return this.generateFollowUpPlanFallback(lead);
      }

      const result = JSON.parse(jsonMatch[0]);

      return {
        leadId: lead.id,
        currentStatus: lead.status,
        daysSinceContact,
        suggestedActions: result.suggestedActions || [],
        riskOfLoss: result.riskOfLoss || 30,
        opportunityScore: result.opportunityScore || 60,
      };
    } catch (error) {
      console.error("Error generating follow-up plan:", error);
      return this.generateFollowUpPlanFallback(lead);
    }
  }

  /**
   * Fallback follow-up plan generation
   */
  private generateFollowUpPlanFallback(lead: Lead): FollowUpPlan {
    const daysSinceContact = lead.updatedAt ? Math.floor(
      (Date.now() - lead.updatedAt.getTime()) / (1000 * 60 * 60 * 24)
    ) : 0;

    const suggestedActions = [];

    if (daysSinceContact > 7) {
      suggestedActions.push({
        action: "Send personalized property recommendations",
        urgency: "high" as const,
        reason: "Lead is inactive for more than a week",
        estimatedConversionBoost: 25,
      });
    }

    if (lead.status === "new") {
      suggestedActions.push({
        action: "Initial contact via WhatsApp",
        urgency: "high" as const,
        reason: "First contact increases lead engagement",
        estimatedConversionBoost: 30,
      });
    } else if (lead.status === "contacted") {
      suggestedActions.push({
        action: "Schedule property viewing",
        urgency: "medium" as const,
        reason: "Move lead closer to conversion",
        estimatedConversionBoost: 40,
      });
    }

    suggestedActions.push({
      action: "Send market insights newsletter",
      urgency: "low" as const,
      reason: "Keep lead engaged with valuable content",
      estimatedConversionBoost: 10,
    });

    return {
      leadId: lead.id,
      currentStatus: lead.status,
      daysSinceContact,
      suggestedActions,
      riskOfLoss: daysSinceContact > 14 ? 70 : 40,
      opportunityScore: lead.status === "qualified" ? 85 : 60,
    };
  }

  /**
   * Generate detailed lead insights
   */
  async generateLeadInsights(lead: Lead): Promise<LeadInsight> {
    if (!this.openai) {
      return this.generateLeadInsightsFallback(lead);
    }

    try {
      const messages = await storage.getAllMessages(lead.id);
      const messagesText = messages
        .slice(-10)
        .map((m: any) => `${m.senderType}: ${m.content}`)
        .join("\n");

      const prompt = `You are an expert real estate analyst. Provide deep insights about this lead.

Lead Profile:
- Name: ${lead.name}
- Contact: ${lead.email} / ${lead.phone}
- Interest: ${lead.propertyInterest}
- Source: ${lead.source}
- Status: ${lead.status}
- Notes: ${lead.notes || "None"}

Communication History:
${messagesText || "No messages"}

Generate insights in this JSON format:
{
  "summary": "<2-3 sentence summary of the lead>",
  "strengths": ["<strength 1>", "<strength 2>", ...],
  "concerns": ["<concern 1>", "<concern 2>", ...],
  "aiRecommendations": ["<recommendation 1>", "<recommendation 2>", ...],
  "estimatedClosingProbability": <0-100>,
  "estimatedTimeToClose": "<timeframe>"
}`;

      const response = await this.openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.8,
      });

      const content = response.choices[0]?.message?.content || "";
      const jsonMatch = content.match(/\{[\s\S]*\}/);

      if (!jsonMatch) {
        return this.generateLeadInsightsFallback(lead);
      }

      const result = JSON.parse(jsonMatch[0]);

      return {
        leadId: lead.id,
        summary: result.summary || "Lead profile analysis",
        strengths: result.strengths || [],
        concerns: result.concerns || [],
        aiRecommendations: result.aiRecommendations || [],
        estimatedClosingProbability:
          result.estimatedClosingProbability || 50,
        estimatedTimeToClose: result.estimatedTimeToClose || "7-14 days",
      };
    } catch (error) {
      console.error("Error generating lead insights:", error);
      return this.generateLeadInsightsFallback(lead);
    }
  }

  /**
   * Fallback lead insights generation
   */
  private generateLeadInsightsFallback(lead: Lead): LeadInsight {
    return {
      leadId: lead.id,
      summary: `${lead.name} é um lead ${lead.status} interessado em ${lead.propertyInterest || "imóveis em Setúbal"}. Veio através de ${lead.source}.`,
      strengths: [
        "Contacto direto disponível",
        "Já manifestou interesse específico",
      ],
      concerns: [
        "Necessita de seguimento regular",
        "Histórico de engajamento a verificar",
      ],
      aiRecommendations: [
        "Enviar propostas personalizadas",
        "Agendar visita presencial",
      ],
      estimatedClosingProbability: 55,
      estimatedTimeToClose: "14-21 days",
    };
  }

  /**
   * Calculate days since last contact
   */
  private async calculateDaysSinceContact(lead: Lead): Promise<number> {
    try {
      const messages = await storage.getAllMessages(lead.id);
      if (messages.length === 0) {
        return lead.createdAt ? Math.floor(
          (Date.now() - lead.createdAt.getTime()) / (1000 * 60 * 60 * 24)
        ) : 0;
      }

      const lastMessage = messages[messages.length - 1];
      return lastMessage.createdAt
        ? Math.floor(
            (Date.now() - lastMessage.createdAt.getTime()) /
              (1000 * 60 * 60 * 24)
          )
        : 0;
    } catch {
      return 0;
    }
  }

  /**
   * Batch process leads for automation
   */
  async processLeadsBatch(leads: Lead[]): Promise<{
    qualifications: QualificationScore[];
    followUps: FollowUpPlan[];
    insights: LeadInsight[];
  }> {
    const qualifications = await Promise.all(
      leads.map((lead) => this.qualifyLead(lead))
    );

    const followUps = await Promise.all(
      leads.map((lead) => this.generateFollowUpPlan(lead))
    );

    const insights = await Promise.all(
      leads.map((lead) => this.generateLeadInsights(lead))
    );

    return {
      qualifications,
      followUps,
      insights,
    };
  }
}

export const aiLeadAutomationAgent = new AILeadAutomationAgent();
