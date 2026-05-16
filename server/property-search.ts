/**
 * Property Search Service
 * Advanced property search with multiple filters
 */

import type { Property } from "@shared/schema";

export interface SearchFilters {
  query?: string;
  location?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
  maxBedrooms?: number;
  minBathrooms?: number;
  maxBathrooms?: number;
  minArea?: number;
  maxArea?: number;
  propertyType?: string;
  type?: "sale" | "rent";
  status?: string;
  featured?: boolean;
  sortBy?: "price_asc" | "price_desc" | "newest" | "area_desc" | "views_desc";
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  properties: Property[];
  total: number;
  filters: SearchFilters;
  page: number;
  totalPages: number;
}

export class PropertySearchService {
  /**
   * Search properties with advanced filters
   */
  searchProperties(
    allProperties: Property[],
    filters: SearchFilters
  ): SearchResult {
    let filtered = [...allProperties];

    // Text search (query)
    if (filters.query) {
      const query = filters.query.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.title.toLowerCase().includes(query) ||
          p.description?.toLowerCase().includes(query) ||
          p.location.toLowerCase().includes(query) ||
          p.city.toLowerCase().includes(query) ||
          p.address?.toLowerCase().includes(query)
      );
    }

    // Location filter
    if (filters.location) {
      const location = filters.location.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.location.toLowerCase().includes(location) ||
          p.city.toLowerCase().includes(location) ||
          p.address?.toLowerCase().includes(location)
      );
    }

    // City filter
    if (filters.city) {
      const city = filters.city.toLowerCase();
      filtered = filtered.filter((p) =>
        p.city.toLowerCase().includes(city)
      );
    }

    // Price range
    if (filters.minPrice !== undefined) {
      filtered = filtered.filter((p) => p.price >= filters.minPrice!);
    }
    if (filters.maxPrice !== undefined) {
      filtered = filtered.filter((p) => p.price <= filters.maxPrice!);
    }

    // Bedrooms range
    if (filters.minBedrooms !== undefined) {
      filtered = filtered.filter((p) => p.bedrooms >= filters.minBedrooms!);
    }
    if (filters.maxBedrooms !== undefined) {
      filtered = filtered.filter((p) => p.bedrooms <= filters.maxBedrooms!);
    }

    // Bathrooms range
    if (filters.minBathrooms !== undefined) {
      filtered = filtered.filter((p) => p.bathrooms >= filters.minBathrooms!);
    }
    if (filters.maxBathrooms !== undefined) {
      filtered = filtered.filter((p) => p.bathrooms <= filters.maxBathrooms!);
    }

    // Area range
    if (filters.minArea !== undefined) {
      filtered = filtered.filter((p) => p.area >= filters.minArea!);
    }
    if (filters.maxArea !== undefined) {
      filtered = filtered.filter((p) => p.area <= filters.maxArea!);
    }

    // Property type
    if (filters.propertyType) {
      filtered = filtered.filter(
        (p) => p.propertyType === filters.propertyType
      );
    }

    // Sale/Rent type
    if (filters.type) {
      filtered = filtered.filter((p) => p.type === filters.type);
    }

    // Status
    if (filters.status) {
      filtered = filtered.filter((p) => p.status === filters.status);
    }

    // Featured only
    if (filters.featured !== undefined) {
      filtered = filtered.filter((p) => p.featured === filters.featured);
    }

    // Total before pagination
    const total = filtered.length;

    // Sorting
    filtered = this.sortProperties(filtered, filters.sortBy || "newest");

    // Pagination
    const limit = filters.limit || 20;
    const offset = filters.offset || 0;
    const page = Math.floor(offset / limit) + 1;
    const totalPages = Math.ceil(total / limit);

    filtered = filtered.slice(offset, offset + limit);

    return {
      properties: filtered,
      total,
      filters,
      page,
      totalPages,
    };
  }

  /**
   * Sort properties by criteria
   */
  private sortProperties(
    properties: Property[],
    sortBy: string
  ): Property[] {
    switch (sortBy) {
      case "price_asc":
        return properties.sort((a, b) => a.price - b.price);
      case "price_desc":
        return properties.sort((a, b) => b.price - a.price);
      case "area_desc":
        return properties.sort((a, b) => b.area - a.area);
      case "views_desc":
        return properties.sort((a, b) => b.views - a.views);
      case "newest":
      default:
        return properties.sort((a, b) => {
          const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return dateB - dateA;
        });
    }
  }

  /**
   * Get unique cities from properties
   */
  getUniqueCities(properties: Property[]): string[] {
    const cities = new Set<string>();
    for (const p of properties) {
      if (p.city) cities.add(p.city);
    }
    return Array.from(cities).sort();
  }

  /**
   * Get unique property types
   */
  getUniquePropertyTypes(properties: Property[]): string[] {
    const types = new Set<string>();
    for (const p of properties) {
      if (p.propertyType) types.add(p.propertyType);
    }
    return Array.from(types).sort();
  }

  /**
   * Get price range from properties
   */
  getPriceRange(properties: Property[]): { min: number; max: number } {
    if (properties.length === 0) return { min: 0, max: 0 };
    const prices = properties.map((p) => p.price);
    return {
      min: Math.min(...prices),
      max: Math.max(...prices),
    };
  }

  /**
   * Get search suggestions based on partial query
   */
  getSuggestions(properties: Property[], query: string, limit: number = 5): string[] {
    if (!query || query.length < 2) return [];

    const suggestions = new Set<string>();
    const queryLower = query.toLowerCase();

    for (const p of properties) {
      // Check title words
      const words = p.title.split(/\s+/);
      for (const word of words) {
        if (word.toLowerCase().startsWith(queryLower) && word.length > 2) {
          suggestions.add(word);
        }
      }

      // Check city
      if (p.city.toLowerCase().startsWith(queryLower)) {
        suggestions.add(p.city);
      }

      // Check location
      const locationParts = p.location.split(/[,\s]+/);
      for (const part of locationParts) {
        if (part.toLowerCase().startsWith(queryLower) && part.length > 2) {
          suggestions.add(part);
        }
      }

      if (suggestions.size >= limit * 2) break;
    }

    return Array.from(suggestions).slice(0, limit);
  }
}

export const propertySearch = new PropertySearchService();
