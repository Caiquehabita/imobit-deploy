/**
 * Private Listing Entry Service
 * Allows property owners to submit listings for evaluation
 * Detects opportunities by comparing with market data
 */

import { ideallistaValuationService } from "./idealista-valuation";
import { storage } from "./storage";

export interface OwnerPropertyData {
  ownerName: string;
  ownerPhone: string;
  ownerEmail?: string;
  address: string;
  city: string;
  area: number;
  bedrooms: number;
  bathrooms: number;
  price: number;
  propertyType?: string;
  description?: string;
  features?: string[];
}

export interface OwnerLead {
  id: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail?: string;
  address: string;
  price: number;
  source: "private-entry";
  status: "new";
  metadata: {
    propertyType: string;
    bedrooms: number;
    bathrooms: number;
    area: number;
    city: string;
    description?: string;
    features?: string[];
    submittedAt: string;
  };
}

export interface OpportunityDetection {
  propertyAddress: string;
  ownerPrice: number;
  estimatedMarketPrice: number;
  priceDifference: number;
  priceDifferencePercentage: number;
  opportunityType: "overpriced" | "underpriced" | "market-aligned";
  confidenceLevel: "low" | "medium" | "high";
  recommendation: string;
  marketInsights: string[];
  estimatedPricePerSqm: number;
  marketPricePerSqm: number;
  potentialProfit?: number;
  potentialLoss?: number;
}

export interface PrivateListingEntry {
  entryId: string;
  ownerLead: OwnerLead;
  opportunity: OpportunityDetection;
  qualityScore: number;
  qualityBreakdown: {
    completenessScore: number;
    marketFitScore: number;
    priceAlignmentScore: number;
    opportunityScore: number;
  };
  actionItems: string[];
  nextSteps: string[];
  createdAt: Date;
}

/**
 * Private Listing Entry Service
 */
export class PrivateListingEntryService {
  /**
   * Submit a property from an owner
   */
  async submitProperty(propertyData: OwnerPropertyData): Promise<PrivateListingEntry> {
    try {
      // 1. Validate input
      this.validatePropertyData(propertyData);

      // 2. Get market valuation
      const valuation = await ideallistaValuationService.valuateProperty({
        address: propertyData.address,
        city: propertyData.city,
        area: propertyData.area,
        bedrooms: propertyData.bedrooms,
        bathrooms: propertyData.bathrooms,
        type: "sale",
        propertyType: propertyData.propertyType || "apartment",
      });

      // 3. Detect opportunity
      const opportunity = this.detectOpportunity(propertyData, valuation);

      // 4. Calculate quality score
      const qualityScore = this.calculateQualityScore(propertyData, opportunity);

      // 5. Create owner lead
      const ownerLead = await this.createOwnerLead(propertyData, opportunity, qualityScore);

      // 6. Generate action items
      const actionItems = this.generateActionItems(opportunity, qualityScore);
      const nextSteps = this.generateNextSteps(opportunity, qualityScore);

      return {
        entryId: ownerLead.id,
        ownerLead,
        opportunity,
        qualityScore,
        qualityBreakdown: this.getQualityBreakdown(propertyData, opportunity),
        actionItems,
        nextSteps,
        createdAt: new Date(),
      };
    } catch (error) {
      console.error("Error submitting private property:", error);
      throw error;
    }
  }

  /**
   * Validate property data
   */
  private validatePropertyData(data: OwnerPropertyData): void {
    if (!data.ownerName || !data.ownerPhone) {
      throw new Error("Owner name and phone are required");
    }

    if (!data.address || !data.city) {
      throw new Error("Address and city are required");
    }

    if (!data.area || data.area < 10) {
      throw new Error("Area must be at least 10 m²");
    }

    if (data.bedrooms === undefined || data.bathrooms === undefined) {
      throw new Error("Bedrooms and bathrooms are required");
    }

    if (!data.price || data.price < 1000) {
      throw new Error("Price must be at least €1,000");
    }
  }

  /**
   * Detect market opportunity
   */
  private detectOpportunity(
    propertyData: OwnerPropertyData,
    valuation: any
  ): OpportunityDetection {
    const ownerPrice = propertyData.price;
    const estimatedMarketPrice = valuation.estimatedPrice;
    const priceDifference = ownerPrice - estimatedMarketPrice;
    const priceDifferencePercentage = (priceDifference / estimatedMarketPrice) * 100;

    let opportunityType: "overpriced" | "underpriced" | "market-aligned";
    if (priceDifferencePercentage > 10) {
      opportunityType = "overpriced";
    } else if (priceDifferencePercentage < -10) {
      opportunityType = "underpriced";
    } else {
      opportunityType = "market-aligned";
    }

    const recommendation = this.generateRecommendation(
      opportunityType,
      priceDifferencePercentage,
      ownerPrice,
      estimatedMarketPrice
    );

    const marketInsights = this.generateMarketInsights(
      propertyData,
      valuation,
      priceDifferencePercentage
    );

    const potentialProfit =
      opportunityType === "underpriced" ? Math.abs(priceDifference) : undefined;
    const potentialLoss =
      opportunityType === "overpriced" ? Math.abs(priceDifference) : undefined;

    return {
      propertyAddress: propertyData.address,
      ownerPrice,
      estimatedMarketPrice,
      priceDifference,
      priceDifferencePercentage,
      opportunityType,
      confidenceLevel: valuation.confidenceLevel,
      recommendation,
      marketInsights,
      estimatedPricePerSqm: valuation.estimatedPricePerSqm,
      marketPricePerSqm: valuation.estimatedPricePerSqm,
      potentialProfit,
      potentialLoss,
    };
  }

  /**
   * Generate recommendation text
   */
  private generateRecommendation(
    type: string,
    percentage: number,
    ownerPrice: number,
    marketPrice: number
  ): string {
    if (type === "underpriced") {
      const diff = marketPrice - ownerPrice;
      return `Excelente oportunidade! Este imóvel está €${Math.round(diff)} abaixo do preço de mercado (${Math.abs(Math.round(percentage))}%). Recomenda-se aumentar o preço para aumentar a rentabilidade.`;
    } else if (type === "overpriced") {
      const diff = ownerPrice - marketPrice;
      return `Atenção: Este imóvel está €${Math.round(diff)} acima do preço de mercado (${Math.round(percentage)}%). Reduzir o preço aumentará o interesse de compradores e acelerará a venda.`;
    } else {
      return `O preço está bem alinhado com o mercado. Mantendo o preço atual, o imóvel deve atrair interesse genuíno de compradores.`;
    }
  }

  /**
   * Generate market insights
   */
  private generateMarketInsights(
    propertyData: OwnerPropertyData,
    valuation: any,
    percentage: number
  ): string[] {
    const insights: string[] = [];

    // Insight 1: Comparables
    insights.push(
      `Análise baseada em ${valuation.comparables.length} imóveis comparáveis em ${propertyData.city}`
    );

    // Insight 2: Price per sqm
    const ownerPricePerSqm = propertyData.price / propertyData.area;
    insights.push(
      `Preço/m² do proprietário: €${Math.round(ownerPricePerSqm)} vs mercado: €${valuation.estimatedPricePerSqm}`
    );

    // Insight 3: Market trend
    if (valuation.marketAnalysis.marketTrend === "rising") {
      insights.push("Mercado em alta - bom momento para vender acima da média");
    } else if (valuation.marketAnalysis.marketTrend === "falling") {
      insights.push("Mercado em queda - considere preços competitivos");
    }

    // Insight 4: Supply
    insights.push(`Nível de oferta: ${valuation.marketAnalysis.supplyLevel}`);

    // Insight 5: Opportunity
    if (percentage < -15) {
      insights.push(
        "🎯 OPORTUNIDADE: Este imóvel é uma compra excelente para investidores"
      );
    } else if (percentage > 15) {
      insights.push(
        "⚠️ RISCO: Reduzir preço para competir melhor no mercado"
      );
    }

    return insights;
  }

  /**
   * Calculate quality score (0-100)
   */
  private calculateQualityScore(
    propertyData: OwnerPropertyData,
    opportunity: OpportunityDetection
  ): number {
    const breakdown = this.getQualityBreakdown(propertyData, opportunity);

    return Math.round(
      (breakdown.completenessScore * 0.2 +
        breakdown.marketFitScore * 0.3 +
        breakdown.priceAlignmentScore * 0.3 +
        breakdown.opportunityScore * 0.2) /
        100
    ) * 10; // Scale to 0-100
  }

  /**
   * Get quality score breakdown
   */
  private getQualityBreakdown(propertyData: OwnerPropertyData, opportunity: OpportunityDetection) {
    // Completeness: data quality (0-100)
    let completenessScore = 60; // Base score
    if (propertyData.description) completenessScore += 15;
    if (propertyData.features && propertyData.features.length > 0) completenessScore += 15;
    if (propertyData.ownerEmail) completenessScore += 10;
    completenessScore = Math.min(100, completenessScore);

    // Market fit: property characteristics (0-100)
    let marketFitScore = 70; // Base score
    if (propertyData.area > 200) marketFitScore += 15;
    if (propertyData.bedrooms >= 3) marketFitScore += 10;
    if (propertyData.bathrooms >= 2) marketFitScore += 5;
    marketFitScore = Math.min(100, marketFitScore);

    // Price alignment: how aligned is owner price with market (0-100)
    const priceDiffPercentage = Math.abs(opportunity.priceDifferencePercentage);
    let priceAlignmentScore = Math.max(0, 100 - priceDiffPercentage * 3);

    // Opportunity score: investment potential (0-100)
    let opportunityScore = 50; // Base score
    if (opportunity.opportunityType === "underpriced" && opportunity.potentialProfit) {
      opportunityScore = Math.min(100, 50 + (opportunity.potentialProfit / opportunity.estimatedMarketPrice) * 50);
    } else if (opportunity.opportunityType === "market-aligned") {
      opportunityScore = 75;
    } else if (opportunity.opportunityType === "overpriced") {
      opportunityScore = Math.max(20, 50 - (opportunity.potentialLoss || 0) / opportunity.estimatedMarketPrice * 30);
    }

    return {
      completenessScore: Math.round(completenessScore),
      marketFitScore: Math.round(marketFitScore),
      priceAlignmentScore: Math.round(priceAlignmentScore),
      opportunityScore: Math.round(opportunityScore),
    };
  }

  /**
   * Create lead for owner
   */
  private async createOwnerLead(
    propertyData: OwnerPropertyData,
    opportunity: OpportunityDetection,
    qualityScore: number
  ): Promise<OwnerLead> {
    const lead = await storage.createLead({
      name: propertyData.ownerName,
      phone: propertyData.ownerPhone,
      email: propertyData.ownerEmail,
      propertyInterest: `${propertyData.address}, ${propertyData.city}`,
      source: "private-entry",
      status: "new",
      notes: `Proprietário submeteu imóvel - Qualidade: ${qualityScore}/100 - ${opportunity.opportunityType}`,
      metadata: {
        propertyType: propertyData.propertyType || "apartment",
        bedrooms: propertyData.bedrooms,
        bathrooms: propertyData.bathrooms,
        area: propertyData.area,
        city: propertyData.city,
        ownerPrice: propertyData.price,
        description: propertyData.description,
        features: propertyData.features,
        submittedAt: new Date().toISOString(),
        opportunityType: opportunity.opportunityType,
        qualityScore,
      } as any,
    });

    return {
      id: lead.id,
      ownerName: lead.name,
      ownerPhone: lead.phone,
      ownerEmail: lead.email || undefined,
      address: propertyData.address,
      price: propertyData.price,
      source: "private-entry",
      status: "new",
      metadata: {
        propertyType: propertyData.propertyType || "apartment",
        bedrooms: propertyData.bedrooms,
        bathrooms: propertyData.bathrooms,
        area: propertyData.area,
        city: propertyData.city,
        description: propertyData.description,
        features: propertyData.features,
        submittedAt: new Date().toISOString(),
      },
    };
  }

  /**
   * Generate action items for agent/consultant
   */
  private generateActionItems(opportunity: OpportunityDetection, qualityScore: number): string[] {
    const items: string[] = [];

    // Standard actions
    items.push("📞 Contactar proprietário para confirmar detalhes");
    items.push("📸 Agendar visita e fotografar propriedade");

    // Opportunity-specific actions
    if (opportunity.opportunityType === "underpriced") {
      items.push("💰 Avaliar potencial de renegociação de preço com proprietário");
      items.push("🎯 Identificar investidores para apresentação");
    } else if (opportunity.opportunityType === "overpriced") {
      items.push("📊 Apresentar análise de mercado ao proprietário");
      items.push("💡 Sugerir estratégia de redução de preço");
    } else {
      items.push("✅ Propriedade pronta para listagem imediata");
    }

    // Quality-based actions
    if (qualityScore < 50) {
      items.push("📝 Solicitar informações adicionais ao proprietário");
    } else if (qualityScore >= 80) {
      items.push("⭐ Considerar como destaque/premium listing");
    }

    return items;
  }

  /**
   * Generate next steps for owner
   */
  private generateNextSteps(opportunity: OpportunityDetection, qualityScore: number): string[] {
    const steps: string[] = [];

    steps.push("1. Aguardar contacto do nosso agente para confirmação");
    steps.push("2. Agendar visita da propriedade");

    if (opportunity.opportunityType === "overpriced") {
      steps.push("3. Considerar feedback sobre preço de mercado");
      steps.push("4. Ajustar preço se apropriado");
    } else if (opportunity.opportunityType === "underpriced") {
      steps.push("3. Possibilidade de renegociação de preço");
    }

    steps.push("4. Preparar documentação de venda/renda");
    steps.push("5. Publicação da propriedade na plataforma");

    return steps;
  }
}

export const privateListingService = new PrivateListingEntryService();
