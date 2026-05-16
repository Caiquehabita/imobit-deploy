/**
 * Idealista Property Search Service
 * Searches for properties on Idealista and syncs them to local database
 */

interface IdeallistaProperty {
  propertyCode: string;
  title: string;
  description?: string;
  price: number;
  propertyType: string;
  rooms?: number;
  bathrooms?: number;
  size?: number;
  address: string;
  municipality: string;
  province?: string;
  latitude?: number;
  longitude?: number;
  images?: Array<{ url: string }>;
  externalReference?: string;
  url?: string;
}

export class IdeallistaSearchService {
  private apiKey: string;
  private rapidApiHost: string;
  private rapidApiKey: string;
  private baseUrl = "https://api.idealista.com/api/3.0/searchProperties";

  constructor() {
    this.apiKey = process.env.IDEALISTA_API_KEY || "";
    this.rapidApiKey = process.env.RAPIDAPI_KEY || "";
    this.rapidApiHost = process.env.RAPIDAPI_HOST || "idealista-es.p.rapidapi.com";

    if (!this.apiKey) {
      console.warn("⚠️ IDEALISTA_API_KEY not configured");
    }
  }

  /**
   * Search for properties on Idealista by location
   */
  async searchProperties(
    location: string,
    filters?: {
      minPrice?: number;
      maxPrice?: number;
      minSize?: number;
      maxSize?: number;
      minRooms?: number;
      maxRooms?: number;
      propertyType?: string;
    }
  ): Promise<IdeallistaProperty[]> {
    try {
      // Build query parameters
      const params = new URLSearchParams({
        country: "es", // Portugal would be "pt" but Idealista ES covers more
        language: "pt", // Portuguese language
        locationId: this.getLocationId(location),
        numPage: "1",
        maxResults: "30",
        order: "price",
        sort: "asc",
      });

      if (filters?.minPrice) params.append("minPrice", filters.minPrice.toString());
      if (filters?.maxPrice) params.append("maxPrice", filters.maxPrice.toString());
      if (filters?.minSize) params.append("minSize", filters.minSize.toString());
      if (filters?.maxSize) params.append("maxSize", filters.maxSize.toString());
      if (filters?.minRooms) params.append("minRooms", filters.minRooms.toString());
      if (filters?.maxRooms) params.append("maxRooms", filters.maxRooms.toString());
      if (filters?.propertyType) params.append("propertyType", filters.propertyType);

      const url = `${this.baseUrl}?${params.toString()}`;

      const response = await fetch(url, {
        method: "GET",
        headers: {
          "X-RapidAPI-Key": this.rapidApiKey,
          "X-RapidAPI-Host": this.rapidApiHost,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        console.error(`Idealista API error: ${response.status} ${response.statusText}`);
        return [];
      }

      const data = await response.json();
      return data.elementList || [];
    } catch (error) {
      console.error("❌ Idealista search error:", error);
      return [];
    }
  }

  /**
   * Search properties by specific criteria in Setúbal region
   */
  async searchSetubalProperties(filters?: {
    minPrice?: number;
    maxPrice?: number;
  }): Promise<IdeallistaProperty[]> {
    return this.searchProperties("Setúbal, Portugal", filters);
  }

  /**
   * Convert Idealista property to our internal format
   */
  convertToProperty(ideallistaProperty: IdeallistaProperty): any {
    const imageUrls = ideallistaProperty.images
      ? ideallistaProperty.images.map((img) => img.url)
      : [];

    return {
      title: ideallistaProperty.title,
      description: ideallistaProperty.description || "",
      price: ideallistaProperty.price,
      type: this.mapPropertyType(ideallistaProperty.propertyType),
      propertyType: ideallistaProperty.propertyType.toLowerCase(),
      status: "available",
      location: `${ideallistaProperty.municipality}, ${ideallistaProperty.province || ""}`.trim(),
      address: ideallistaProperty.address,
      city: ideallistaProperty.municipality,
      state: ideallistaProperty.province || "",
      zipCode: "",
      bedrooms: ideallistaProperty.rooms || 0,
      bathrooms: ideallistaProperty.bathrooms || 0,
      area: ideallistaProperty.size || 0,
      images: imageUrls,
      features: [
        `Referência: ${ideallistaProperty.propertyCode}`,
        ideallistaProperty.url ? `URL: ${ideallistaProperty.url}` : "",
      ].filter(Boolean),
      metadata: {
        ideallistaId: ideallistaProperty.propertyCode,
        ideallistaUrl: ideallistaProperty.url,
        externalReference: ideallistaProperty.externalReference,
        latitude: ideallistaProperty.latitude,
        longitude: ideallistaProperty.longitude,
      },
    };
  }

  /**
   * Map Idealista property types to our types
   */
  private mapPropertyType(ideallistaType: string): "sale" | "rent" {
    // Idealista provides sale/rent in the property - default to sale
    return "sale";
  }

  /**
   * Get location ID for common Portuguese locations
   */
  private getLocationId(location: string): string {
    const locationMap: { [key: string]: string } = {
      "Setúbal, Portugal": "50007", // Setúbal location ID
      "Lisboa, Portugal": "50005",
      "Porto, Portugal": "50006",
      Portugal: "7",
    };

    // Try to find matching location
    for (const [key, id] of Object.entries(locationMap)) {
      if (location.toLowerCase().includes(key.toLowerCase())) {
        return id;
      }
    }

    // Default to Setúbal
    return "50007";
  }
}

export const ideallistaSearchService = new IdeallistaSearchService();
