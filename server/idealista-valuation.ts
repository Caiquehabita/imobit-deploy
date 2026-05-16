/**
 * Idealista Property Valuation Service
 * Uses comparative method to estimate property values
 * Integrates with property database for comparable analysis
 */

export interface CompariableProperty {
  id: string;
  title: string;
  address: string;
  city: string;
  price: number;
  pricePerSqm: number;
  area: number;
  bedrooms: number;
  bathrooms: number;
  type: "sale" | "rent";
  propertyType: string;
  similarity: number; // 0-100
  createdAt: Date;
}

export interface PropertyValuation {
  propertyId?: string;
  address: string;
  city: string;
  area: number;
  bedrooms: number;
  bathrooms: number;
  type: "sale" | "rent";
  propertyType: string;
  estimatedPrice: number;
  estimatedPricePerSqm: number;
  priceRange: {
    min: number;
    max: number;
  };
  errorMargin: number; // percentage
  confidenceLevel: "low" | "medium" | "high";
  comparables: CompariableProperty[];
  marketAnalysis: {
    averagePricePerSqm: number;
    marketTrend: "rising" | "stable" | "falling";
    supplyLevel: "high" | "medium" | "low";
    recommendedPriceRange: {
      min: number;
      max: number;
    };
    marketInsights: string[];
  };
  valuationDate: Date;
  source: "api" | "fallback";
}

export interface ValuationRequest {
  address: string;
  city: string;
  area: number;
  bedrooms: number;
  bathrooms: number;
  type: "sale" | "rent";
  propertyType?: string;
}

/**
 * Idealista Valuation Service
 * Provides property valuation using comparative market analysis
 */
export class IdeallistaValuationService {
  private apiKey = process.env.IDEALISTA_API_KEY;
  private apiUrl = "https://api.idealista.com/api/3.0";

  /**
   * Main method: Valuate a property
   */
  async valuateProperty(request: ValuationRequest): Promise<PropertyValuation> {
    try {
      if (!this.apiKey) {
        console.warn("⚠️ Idealista API key not configured - using fallback");
        return this.generateFallbackValuation(request);
      }

      return await this.callIdeallistaApi(request);
    } catch (error) {
      console.error("Error valuating property via API:", error);
      return this.generateFallbackValuation(request);
    }
  }

  /**
   * Call Idealista API for comparables
   */
  private async callIdeallistaApi(
    request: ValuationRequest
  ): Promise<PropertyValuation> {
    try {
      // Idealista API search endpoint
      const searchParams = new URLSearchParams({
        operation: "search",
        format: "json",
        sort: "price",
        propertyType: request.propertyType || "apartment",
        municipalityName: request.city,
        transactionType: request.type === "sale" ? "sale" : "rent",
        minSize: String(request.area - 20),
        maxSize: String(request.area + 20),
        minRooms: String(Math.max(0, request.bedrooms - 1)),
        maxRooms: String(request.bedrooms + 1),
      });

      const response = await fetch(
        `${this.apiUrl}/search?${searchParams.toString()}`,
        {
          headers: {
            apikey: this.apiKey,
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`API returned ${response.status}`);
      }

      const data = (await response.json()) as any;
      return this.processApiResponse(data, request);
    } catch (error) {
      console.error("Idealista API error:", error);
      throw error;
    }
  }

  /**
   * Process API response and generate valuation
   */
  private processApiResponse(
    data: any,
    request: ValuationRequest
  ): PropertyValuation {
    const elements = data.elementList || [];

    if (elements.length === 0) {
      return this.generateFallbackValuation(request);
    }

    // Filter and score comparables
    const comparables: CompariableProperty[] = elements
      .slice(0, 10)
      .map((elem: any) => ({
        id: elem.propertyCode,
        title: elem.propertyType,
        address: elem.address,
        city: elem.municipality,
        price: elem.price,
        pricePerSqm: elem.pricePerSquareMeter || elem.price / (elem.size || 1),
        area: elem.size || 0,
        bedrooms: elem.rooms || 0,
        bathrooms: elem.bathrooms || 0,
        type: request.type,
        propertyType: elem.propertyType,
        similarity: this.calculateSimilarity(elem, request),
        createdAt: new Date(elem.publicationDate || Date.now()),
      }))
      .filter((comp: CompariableProperty) => comp.similarity >= 60)
      .sort((a: CompariableProperty, b: CompariableProperty) => b.similarity - a.similarity);

    if (comparables.length === 0) {
      return this.generateFallbackValuation(request);
    }

    // Calculate valuation
    return this.calculateValuation(comparables, request, "api");
  }

  /**
   * Calculate similarity score between property and comparable
   * 0-100 scale
   */
  private calculateSimilarity(comparable: any, request: ValuationRequest): number {
    let score = 100;

    // Area difference (max -20 points)
    const areaDiff = Math.abs(comparable.size - request.area);
    score -= Math.min(20, (areaDiff / request.area) * 100);

    // Bedrooms difference (max -15 points)
    const bedroomDiff = Math.abs((comparable.rooms || 0) - request.bedrooms);
    score -= bedroomDiff * 5;

    // Bathrooms difference (max -10 points)
    const bathroomDiff = Math.abs((comparable.bathrooms || 0) - request.bathrooms);
    score -= bathroomDiff * 3;

    // Property type (if exact match +5, if different -5)
    if (comparable.propertyType?.toLowerCase() !== request.propertyType?.toLowerCase()) {
      score -= 5;
    }

    return Math.max(0, score);
  }

  /**
   * Calculate final valuation from comparables
   */
  private calculateValuation(
    comparables: CompariableProperty[],
    request: ValuationRequest,
    source: "api" | "fallback"
  ): PropertyValuation {
    // Weight by similarity score
    const totalWeight = comparables.reduce((sum, c) => sum + c.similarity, 0);
    const weightedPricePerSqm = comparables.reduce(
      (sum, c) => sum + (c.pricePerSqm * c.similarity) / totalWeight,
      0
    );

    const estimatedPricePerSqm = Math.round(weightedPricePerSqm);
    const estimatedPrice = estimatedPricePerSqm * request.area;

    // Calculate error margin based on number of comparables and their scatter
    const avgPrice = comparables.reduce((sum, c) => sum + c.price, 0) / comparables.length;
    const variance = comparables.reduce(
      (sum, c) => sum + Math.pow(c.price - avgPrice, 2),
      0
    ) / comparables.length;
    const stdDev = Math.sqrt(variance);
    const coefficientOfVariation = stdDev / avgPrice;
    let errorMargin = Math.min(15, 5 + coefficientOfVariation * 100);

    // Reduce error if we have many similar comparables
    if (comparables.filter((c) => c.similarity >= 80).length >= 3) {
      errorMargin *= 0.7;
    }

    const priceMin = Math.round(estimatedPrice * (1 - errorMargin / 100));
    const priceMax = Math.round(estimatedPrice * (1 + errorMargin / 100));

    // Market analysis
    const marketInsights = this.generateMarketInsights(comparables, request);
    const trend = this.analyzeMarketTrend(comparables);
    const supply = this.analyzeSupplyLevel(comparables);

    return {
      address: request.address,
      city: request.city,
      area: request.area,
      bedrooms: request.bedrooms,
      bathrooms: request.bathrooms,
      type: request.type,
      propertyType: request.propertyType || "apartment",
      estimatedPrice: Math.round(estimatedPrice),
      estimatedPricePerSqm,
      priceRange: { min: priceMin, max: priceMax },
      errorMargin: Math.round(errorMargin * 10) / 10,
      confidenceLevel:
        comparables.length >= 5 && errorMargin <= 10
          ? "high"
          : comparables.length >= 3
            ? "medium"
            : "low",
      comparables,
      marketAnalysis: {
        averagePricePerSqm: Math.round(
          comparables.reduce((sum, c) => sum + c.pricePerSqm, 0) / comparables.length
        ),
        marketTrend: trend,
        supplyLevel: supply,
        recommendedPriceRange: { min: priceMin, max: priceMax },
        marketInsights,
      },
      valuationDate: new Date(),
      source,
    };
  }

  /**
   * Analyze market trend from recent comparables
   */
  private analyzeMarketTrend(
    comparables: CompariableProperty[]
  ): "rising" | "stable" | "falling" {
    const now = Date.now();
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

    const recent = comparables.filter((c) => c.createdAt.getTime() > thirtyDaysAgo);
    const older = comparables.filter((c) => c.createdAt.getTime() <= thirtyDaysAgo);

    if (recent.length < 2 || older.length < 2) {
      return "stable";
    }

    const recentAvg = recent.reduce((sum, c) => sum + c.pricePerSqm, 0) / recent.length;
    const olderAvg = older.reduce((sum, c) => sum + c.pricePerSqm, 0) / older.length;

    const change = ((recentAvg - olderAvg) / olderAvg) * 100;

    if (change > 2) return "rising";
    if (change < -2) return "falling";
    return "stable";
  }

  /**
   * Analyze supply level
   */
  private analyzeSupplyLevel(comparables: CompariableProperty[]): "high" | "medium" | "low" {
    if (comparables.length >= 10) return "high";
    if (comparables.length >= 5) return "medium";
    return "low";
  }

  /**
   * Generate market insights
   */
  private generateMarketInsights(
    comparables: CompariableProperty[],
    request: ValuationRequest
  ): string[] {
    const insights: string[] = [];

    const avgPrice = comparables.reduce((sum, c) => sum + c.pricePerSqm, 0) / comparables.length;
    const priceRange = {
      min: Math.min(...comparables.map((c) => c.pricePerSqm)),
      max: Math.max(...comparables.map((c) => c.pricePerSqm)),
    };

    insights.push(`Preço médio de mercado: €${Math.round(avgPrice)}/m²`);

    if (request.propertyType === "apartment") {
      insights.push(
        "Apartamentos em ${request.city} têm grande procura no mercado atual"
      );
    }

    if (comparables.length >= 5) {
      insights.push("Análise baseada em múltiplos comparáveis - resultado fiável");
    }

    const recentComparables = comparables.filter(
      (c) => Date.now() - c.createdAt.getTime() < 30 * 24 * 60 * 60 * 1000
    );
    if (recentComparables.length >= 3) {
      insights.push("Mercado com atividade recente de vendas");
    }

    insights.push(
      `Variação de preço de €${Math.round(priceRange.min)}/m² a €${Math.round(priceRange.max)}/m²`
    );

    if (request.bedrooms >= 3) {
      insights.push("Propriedades com 3+ quartos têm procura moderada a alta");
    }

    return insights;
  }

  /**
   * Fallback valuation using Portuguese market data
   * Provides reasonable estimates when API is unavailable
   */
  private generateFallbackValuation(request: ValuationRequest): PropertyValuation {
    // Market data for Portugal regions (average €/m²)
    const regionPrices: Record<string, number> = {
      setúbal: 2500,
      lisboa: 5500,
      porto: 4200,
      braga: 2200,
      covilhã: 1800,
      guarda: 1600,
      default: 2800,
    };

    const basePrice = regionPrices[request.city.toLowerCase()] || regionPrices.default;

    // Adjust for property type
    const typeMultipliers: Record<string, number> = {
      apartment: 1.0,
      house: 1.2,
      townhouse: 1.1,
      commercial: 0.9,
      land: 0.6,
    };

    const typeMultiplier = typeMultipliers[request.propertyType?.toLowerCase() || "apartment"] || 1.0;

    // Adjust for bedrooms
    const bedroomMultiplier = 0.95 + request.bedrooms * 0.05;

    const estimatedPricePerSqm = Math.round(basePrice * typeMultiplier * bedroomMultiplier);
    const estimatedPrice = estimatedPricePerSqm * request.area;

    const comparables: CompariableProperty[] = [
      {
        id: "fallback-1",
        title: `${request.propertyType} similar`,
        address: "Exemplo de imóvel comparable 1",
        city: request.city,
        price: estimatedPrice - Math.round(estimatedPrice * 0.1),
        pricePerSqm: estimatedPricePerSqm - 200,
        area: request.area + 5,
        bedrooms: request.bedrooms,
        bathrooms: request.bathrooms,
        type: request.type,
        propertyType: request.propertyType || "apartment",
        similarity: 85,
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      },
      {
        id: "fallback-2",
        title: `${request.propertyType} similar`,
        address: "Exemplo de imóvel comparable 2",
        city: request.city,
        price: estimatedPrice + Math.round(estimatedPrice * 0.1),
        pricePerSqm: estimatedPricePerSqm + 200,
        area: request.area - 5,
        bedrooms: request.bedrooms,
        bathrooms: request.bathrooms,
        type: request.type,
        propertyType: request.propertyType || "apartment",
        similarity: 82,
        createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      },
    ];

    const errorMargin = 12; // Higher uncertainty with fallback

    return {
      address: request.address,
      city: request.city,
      area: request.area,
      bedrooms: request.bedrooms,
      bathrooms: request.bathrooms,
      type: request.type,
      propertyType: request.propertyType || "apartment",
      estimatedPrice: Math.round(estimatedPrice),
      estimatedPricePerSqm,
      priceRange: {
        min: Math.round(estimatedPrice * 0.88),
        max: Math.round(estimatedPrice * 1.12),
      },
      errorMargin,
      confidenceLevel: "medium",
      comparables,
      marketAnalysis: {
        averagePricePerSqm: estimatedPricePerSqm,
        marketTrend: "stable",
        supplyLevel: "medium",
        recommendedPriceRange: {
          min: Math.round(estimatedPrice * 0.88),
          max: Math.round(estimatedPrice * 1.12),
        },
        marketInsights: [
          `Preço médio de mercado em ${request.city}: €${estimatedPricePerSqm}/m²`,
          `Estimativa baseada em dados históricos de mercado português`,
          `Recomenda-se análise com dados mais atualizados quando possível`,
          `Faixa de preço recomendada: €${Math.round(estimatedPrice * 0.88)} - €${Math.round(estimatedPrice * 1.12)}`,
        ],
      },
      valuationDate: new Date(),
      source: "fallback",
    };
  }

  /**
   * Market analysis for a city/region
   */
  async analyzeMarket(city: string, propertyType?: string): Promise<{
    city: string;
    propertyType: string;
    averagePrice: number;
    averagePricePerSqm: number;
    trend: "rising" | "stable" | "falling";
    supplyLevel: "high" | "medium" | "low";
    topListings: CompariableProperty[];
    marketInsights: string[];
  }> {
    const request: ValuationRequest = {
      address: city,
      city,
      area: 100,
      bedrooms: 2,
      bathrooms: 1,
      type: "sale",
      propertyType: propertyType || "apartment",
    };

    try {
      const valuation = await this.valuateProperty(request);
      return {
        city,
        propertyType: propertyType || "apartment",
        averagePrice: valuation.estimatedPrice,
        averagePricePerSqm: valuation.estimatedPricePerSqm,
        trend: valuation.marketAnalysis.marketTrend,
        supplyLevel: valuation.marketAnalysis.supplyLevel,
        topListings: valuation.comparables.slice(0, 5),
        marketInsights: valuation.marketAnalysis.marketInsights,
      };
    } catch {
      return {
        city,
        propertyType: propertyType || "apartment",
        averagePrice: 280000,
        averagePricePerSqm: 2800,
        trend: "stable",
        supplyLevel: "medium",
        topListings: [],
        marketInsights: ["Dados indisponíveis - use fallback"],
      };
    }
  }
}

export const ideallistaValuationService = new IdeallistaValuationService();
