/**
 * Property Matcher Service
 * Matches buyers with properties based on criteria and scoring
 */

import type { Buyer, Property, Match } from "@shared/schema";

export interface MatchResult {
  property: Property;
  score: number;
  matchDetails: {
    locationMatch: number;
    priceMatch: number;
    bedroomsMatch: number;
    bathroomsMatch: number;
    typeMatch: number;
    areaMatch: number;
    featuresMatch: number;
  };
}

export class PropertyMatcherService {
  /**
   * Find matching properties for a buyer
   */
  findMatches(buyer: Buyer, properties: Property[]): MatchResult[] {
    const matches: MatchResult[] = [];

    for (const property of properties) {
      const matchDetails = this.calculateMatchDetails(buyer, property);
      const score = this.calculateTotalScore(matchDetails);

      if (score > 0) {
        matches.push({
          property,
          score,
          matchDetails,
        });
      }
    }

    // Sort by score descending
    return matches.sort((a, b) => b.score - a.score);
  }

  /**
   * Calculate individual match scores for each criterion
   */
  private calculateMatchDetails(
    buyer: Buyer,
    property: Property
  ): MatchResult["matchDetails"] {
    return {
      locationMatch: this.scoreLocation(buyer, property),
      priceMatch: this.scorePrice(buyer, property),
      bedroomsMatch: this.scoreBedrooms(buyer, property),
      bathroomsMatch: this.scoreBathrooms(buyer, property),
      typeMatch: this.scorePropertyType(buyer, property),
      areaMatch: this.scoreArea(buyer, property),
      featuresMatch: this.scoreFeatures(buyer, property),
    };
  }

  /**
   * Calculate total weighted score (0-100)
   * Primary weights: location (40%), price (30%), bedrooms (20%), type (10%)
   */
  private calculateTotalScore(details: MatchResult["matchDetails"]): number {
    // Primary scoring criteria with specified weights
    const primaryWeights = {
      locationMatch: 40, // 40% weight - most important
      priceMatch: 30, // 30% weight
      bedroomsMatch: 20, // 20% weight
      typeMatch: 10, // 10% weight
    };

    let totalScore = 0;
    for (const [key, weight] of Object.entries(primaryWeights)) {
      totalScore += (details[key as keyof typeof details] / 100) * weight;
    }

    return Math.round(totalScore);
  }

  /**
   * Score location match (0-100)
   */
  private scoreLocation(buyer: Buyer, property: Property): number {
    if (!buyer.location) return 50; // Neutral score if no preference

    const buyerLocation = buyer.location.toLowerCase().trim();
    const propertyLocation = property.location?.toLowerCase() || "";
    const propertyCity = property.city?.toLowerCase() || "";

    // Exact city match
    if (
      propertyCity.includes(buyerLocation) ||
      buyerLocation.includes(propertyCity)
    ) {
      return 100;
    }

    // Partial location match
    if (
      propertyLocation.includes(buyerLocation) ||
      buyerLocation.includes(propertyLocation)
    ) {
      return 80;
    }

    // Check for common area names
    const buyerWords = buyerLocation.split(/[\s,]+/);
    const propertyWords = propertyLocation.split(/[\s,]+/);

    for (const bWord of buyerWords) {
      if (bWord.length > 3) {
        for (const pWord of propertyWords) {
          if (pWord.includes(bWord) || bWord.includes(pWord)) {
            return 60;
          }
        }
      }
    }

    return 20; // Low score for no location match
  }

  /**
   * Score price match (0-100)
   */
  private scorePrice(buyer: Buyer, property: Property): number {
    const price = property.price;

    // No price preference
    if (!buyer.priceMin && !buyer.priceMax) return 50;

    const minPrice = buyer.priceMin || 0;
    const maxPrice = buyer.priceMax || Infinity;

    // Perfect match - within budget
    if (price >= minPrice && price <= maxPrice) {
      // Higher score for being closer to the middle of budget
      const budgetRange = maxPrice - minPrice;
      if (budgetRange > 0 && budgetRange !== Infinity) {
        const midPoint = minPrice + budgetRange / 2;
        const distanceFromMid = Math.abs(price - midPoint) / (budgetRange / 2);
        return Math.round(100 - distanceFromMid * 20); // 80-100 range
      }
      return 100;
    }

    // Slightly above budget (up to 10%)
    if (maxPrice !== Infinity && price <= maxPrice * 1.1) {
      return 60;
    }

    // Significantly above budget (up to 20%)
    if (maxPrice !== Infinity && price <= maxPrice * 1.2) {
      return 30;
    }

    // Below minimum (might be suspicious)
    if (price < minPrice) {
      return 70; // Still good - cheaper than expected
    }

    return 0; // Way out of budget
  }

  /**
   * Score bedrooms match (0-100)
   */
  private scoreBedrooms(buyer: Buyer, property: Property): number {
    if (!buyer.bedroomsMin) return 50; // No preference

    const minBedrooms = buyer.bedroomsMin;
    const propertyBedrooms = property.bedrooms;

    // Exact match or more
    if (propertyBedrooms >= minBedrooms) {
      if (propertyBedrooms === minBedrooms) return 100;
      if (propertyBedrooms === minBedrooms + 1) return 90;
      return 80; // Extra rooms might mean higher price
    }

    // One less than minimum
    if (propertyBedrooms === minBedrooms - 1) return 50;

    return 20; // Significantly fewer
  }

  /**
   * Score bathrooms match (0-100)
   */
  private scoreBathrooms(buyer: Buyer, property: Property): number {
    if (!buyer.bathroomsMin) return 50; // No preference

    const minBathrooms = buyer.bathroomsMin;
    const propertyBathrooms = property.bathrooms;

    if (propertyBathrooms >= minBathrooms) return 100;
    if (propertyBathrooms === minBathrooms - 1) return 60;
    return 30;
  }

  /**
   * Score property type match (0-100)
   */
  private scorePropertyType(buyer: Buyer, property: Property): number {
    if (!buyer.propertyType) return 50; // No preference

    const buyerType = buyer.propertyType.toLowerCase();
    const propertyType = property.propertyType?.toLowerCase() || "";

    if (buyerType === propertyType) return 100;

    // Similar types
    const similarTypes: { [key: string]: string[] } = {
      apartment: ["condo", "flat", "studio"],
      house: ["villa", "moradia", "townhouse"],
      condo: ["apartment", "flat"],
      commercial: ["office", "store", "warehouse"],
    };

    if (similarTypes[buyerType]?.includes(propertyType)) return 70;

    return 20;
  }

  /**
   * Score area match (0-100)
   */
  private scoreArea(buyer: Buyer, property: Property): number {
    if (!buyer.areaMin) return 50; // No preference

    const minArea = buyer.areaMin;
    const propertyArea = property.area;

    if (propertyArea >= minArea) return 100;
    if (propertyArea >= minArea * 0.9) return 80; // Within 10%
    if (propertyArea >= minArea * 0.8) return 60; // Within 20%
    return 30;
  }

  /**
   * Score features match (0-100)
   */
  private scoreFeatures(buyer: Buyer, property: Property): number {
    const buyerFeatures = this.parseFeatures(buyer.features);
    const propertyFeatures = this.parseFeatures(property.features);

    if (buyerFeatures.length === 0) return 50; // No preference

    let matchedCount = 0;
    for (const feature of buyerFeatures) {
      const featureLower = feature.toLowerCase();
      for (const pFeature of propertyFeatures) {
        if (pFeature.toLowerCase().includes(featureLower)) {
          matchedCount++;
          break;
        }
      }
    }

    return Math.round((matchedCount / buyerFeatures.length) * 100);
  }

  /**
   * Parse features from various formats
   */
  private parseFeatures(features: any): string[] {
    if (!features) return [];
    if (Array.isArray(features)) return features;
    if (typeof features === "string") {
      try {
        const parsed = JSON.parse(features);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [features];
      }
    }
    return [];
  }

  /**
   * Get top N matches for a buyer
   */
  getTopMatches(
    buyer: Buyer,
    properties: Property[],
    limit: number = 10
  ): MatchResult[] {
    const matches = this.findMatches(buyer, properties);
    return matches.slice(0, limit);
  }

  /**
   * Filter matches by minimum score
   */
  getQualifiedMatches(
    buyer: Buyer,
    properties: Property[],
    minScore: number = 50
  ): MatchResult[] {
    const matches = this.findMatches(buyer, properties);
    return matches.filter((m) => m.score >= minScore);
  }
}

export const propertyMatcher = new PropertyMatcherService();
