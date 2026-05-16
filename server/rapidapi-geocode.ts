/**
 * RapidAPI Geocoding Service
 * Validates and geocodes Portuguese addresses
 */

import axios, { AxiosInstance } from "axios";

export interface GeocodingResult {
  success: boolean;
  address?: {
    formatted: string;
    street?: string;
    number?: string;
    postalCode?: string;
    city?: string;
    district?: string;
    country: string;
  };
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  confidence?: number;
  error?: string;
}

export interface AddressValidation {
  isValid: boolean;
  isPortuguese: boolean;
  suggestions?: string[];
  normalizedAddress?: string;
  error?: string;
}

export interface ReverseGeocodeResult {
  success: boolean;
  address?: string;
  city?: string;
  district?: string;
  postalCode?: string;
  error?: string;
}

export interface DistanceResult {
  success: boolean;
  distanceKm?: number;
  durationMinutes?: number;
  route?: string;
  error?: string;
}

class RapidAPIGeocodeService {
  private client: AxiosInstance;
  private apiKey: string;
  private apiHost: string;

  private portugueseDistricts = [
    "Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco",
    "Coimbra", "Évora", "Faro", "Guarda", "Leiria", "Lisboa",
    "Portalegre", "Porto", "Santarém", "Setúbal", "Viana do Castelo",
    "Vila Real", "Viseu", "Açores", "Madeira"
  ];

  private setubalMunicipalities = [
    "Alcácer do Sal", "Alcochete", "Almada", "Barreiro", "Grândola",
    "Moita", "Montijo", "Palmela", "Santiago do Cacém", "Seixal",
    "Sesimbra", "Setúbal", "Sines"
  ];

  constructor() {
    this.apiKey = process.env.RAPIDAPI_KEY || "";
    this.apiHost = process.env.RAPIDAPI_GEOCODE_HOST || "address-validation.p.rapidapi.com";

    this.client = axios.create({
      baseURL: `https://${this.apiHost}`,
      headers: {
        "Content-Type": "application/json",
        "X-RapidAPI-Key": this.apiKey,
        "X-RapidAPI-Host": this.apiHost,
      },
      timeout: 15000,
    });

    if (this.apiKey) {
      console.log("RapidAPI Geocoding service initialized");
    } else {
      console.warn("RapidAPI Geocoding: API key not configured");
    }
  }

  /**
   * Geocode an address to coordinates
   */
  async geocodeAddress(address: string): Promise<GeocodingResult> {
    try {
      if (!this.apiKey) {
        return this.fallbackGeocode(address);
      }

      const response = await this.client.get("/api/v1/geocode", {
        params: {
          address: address,
          country: "PT",
          language: "pt",
        },
      });

      if (response.data && response.data.results?.length > 0) {
        const result = response.data.results[0];
        return {
          success: true,
          address: {
            formatted: result.formatted_address,
            street: result.street,
            number: result.street_number,
            postalCode: result.postal_code,
            city: result.city,
            district: result.state || result.district,
            country: "Portugal",
          },
          coordinates: {
            latitude: result.latitude,
            longitude: result.longitude,
          },
          confidence: result.confidence || 0.8,
        };
      }

      return this.fallbackGeocode(address);
    } catch (error) {
      console.error("Geocoding error:", error);
      return this.fallbackGeocode(address);
    }
  }

  /**
   * Fallback geocoding using known Portuguese locations
   */
  private fallbackGeocode(address: string): GeocodingResult {
    const normalizedAddress = address.toLowerCase();

    const knownLocations: Record<string, { lat: number; lng: number; city: string; district: string }> = {
      "setubal": { lat: 38.5244, lng: -8.8882, city: "Setúbal", district: "Setúbal" },
      "almada": { lat: 38.6796, lng: -9.1565, city: "Almada", district: "Setúbal" },
      "seixal": { lat: 38.6406, lng: -9.1017, city: "Seixal", district: "Setúbal" },
      "barreiro": { lat: 38.6631, lng: -9.0729, city: "Barreiro", district: "Setúbal" },
      "moita": { lat: 38.6474, lng: -8.9881, city: "Moita", district: "Setúbal" },
      "montijo": { lat: 38.7072, lng: -8.9739, city: "Montijo", district: "Setúbal" },
      "palmela": { lat: 38.5679, lng: -8.9008, city: "Palmela", district: "Setúbal" },
      "sesimbra": { lat: 38.4444, lng: -9.1011, city: "Sesimbra", district: "Setúbal" },
      "alcochete": { lat: 38.7541, lng: -8.9606, city: "Alcochete", district: "Setúbal" },
      "lisboa": { lat: 38.7223, lng: -9.1393, city: "Lisboa", district: "Lisboa" },
      "cascais": { lat: 38.6979, lng: -9.4215, city: "Cascais", district: "Lisboa" },
      "sintra": { lat: 38.8029, lng: -9.3817, city: "Sintra", district: "Lisboa" },
      "porto": { lat: 41.1579, lng: -8.6291, city: "Porto", district: "Porto" },
      "faro": { lat: 37.0194, lng: -7.9322, city: "Faro", district: "Faro" },
    };

    for (const [key, location] of Object.entries(knownLocations)) {
      if (normalizedAddress.includes(key)) {
        return {
          success: true,
          address: {
            formatted: address,
            city: location.city,
            district: location.district,
            country: "Portugal",
          },
          coordinates: {
            latitude: location.lat,
            longitude: location.lng,
          },
          confidence: 0.6,
        };
      }
    }

    return {
      success: false,
      error: "Address not found",
    };
  }

  /**
   * Validate a Portuguese address
   */
  async validateAddress(address: string): Promise<AddressValidation> {
    try {
      const normalizedAddress = address.toLowerCase().trim();

      const isPortuguese = this.isPortugueseAddress(normalizedAddress);

      if (!this.apiKey) {
        return {
          isValid: isPortuguese,
          isPortuguese,
          normalizedAddress: this.normalizePortugueseAddress(address),
        };
      }

      const response = await this.client.post("/api/v1/validate", {
        address: address,
        country: "PT",
      });

      return {
        isValid: response.data.valid === true,
        isPortuguese: true,
        normalizedAddress: response.data.normalized_address || address,
        suggestions: response.data.suggestions || [],
      };
    } catch (error) {
      const isPortuguese = this.isPortugueseAddress(address.toLowerCase());
      return {
        isValid: isPortuguese,
        isPortuguese,
        normalizedAddress: this.normalizePortugueseAddress(address),
      };
    }
  }

  /**
   * Check if address appears to be Portuguese
   */
  private isPortugueseAddress(address: string): boolean {
    const hasPortuguese = address.includes("portugal");
    const hasDistrict = this.portugueseDistricts.some(d => 
      address.includes(d.toLowerCase())
    );
    const hasPostalCode = /\d{4}[-\s]?\d{3}/.test(address);
    const hasSetubal = this.setubalMunicipalities.some(m =>
      address.includes(m.toLowerCase())
    );

    return hasPortuguese || hasDistrict || hasPostalCode || hasSetubal;
  }

  /**
   * Normalize Portuguese address format
   */
  private normalizePortugueseAddress(address: string): string {
    let normalized = address
      .replace(/rua\s+/gi, "Rua ")
      .replace(/avenida\s+/gi, "Av. ")
      .replace(/travessa\s+/gi, "Tv. ")
      .replace(/largo\s+/gi, "Lg. ")
      .replace(/praceta\s+/gi, "Pct. ")
      .replace(/urbanizacao\s+/gi, "Urb. ")
      .replace(/quinta\s+/gi, "Qt. ");

    normalized = normalized.replace(
      /(\d{4})[\s-]?(\d{3})/g,
      "$1-$2"
    );

    return normalized.trim();
  }

  /**
   * Reverse geocode coordinates to address
   */
  async reverseGeocode(latitude: number, longitude: number): Promise<ReverseGeocodeResult> {
    try {
      if (!this.apiKey) {
        return this.fallbackReverseGeocode(latitude, longitude);
      }

      const response = await this.client.get("/api/v1/reverse", {
        params: {
          lat: latitude,
          lng: longitude,
          language: "pt",
        },
      });

      if (response.data) {
        return {
          success: true,
          address: response.data.formatted_address,
          city: response.data.city,
          district: response.data.state,
          postalCode: response.data.postal_code,
        };
      }

      return this.fallbackReverseGeocode(latitude, longitude);
    } catch (error) {
      return this.fallbackReverseGeocode(latitude, longitude);
    }
  }

  /**
   * Fallback reverse geocoding
   */
  private fallbackReverseGeocode(lat: number, lng: number): ReverseGeocodeResult {
    if (lat >= 38.4 && lat <= 38.8 && lng >= -9.2 && lng <= -8.8) {
      return {
        success: true,
        address: "Margem Sul",
        district: "Setúbal",
        city: lat > 38.6 ? "Almada" : "Setúbal",
      };
    }

    if (lat >= 38.6 && lat <= 38.85 && lng >= -9.3 && lng <= -9.0) {
      return {
        success: true,
        address: "Lisboa",
        district: "Lisboa",
        city: "Lisboa",
      };
    }

    return {
      success: false,
      error: "Location not in coverage area",
    };
  }

  /**
   * Calculate distance between two addresses
   */
  async calculateDistance(
    origin: string,
    destination: string
  ): Promise<DistanceResult> {
    try {
      const originGeo = await this.geocodeAddress(origin);
      const destGeo = await this.geocodeAddress(destination);

      if (!originGeo.success || !destGeo.success || !originGeo.coordinates || !destGeo.coordinates) {
        return {
          success: false,
          error: "Could not geocode one or both addresses",
        };
      }

      const distanceKm = this.haversineDistance(
        originGeo.coordinates.latitude,
        originGeo.coordinates.longitude,
        destGeo.coordinates.latitude,
        destGeo.coordinates.longitude
      );

      const durationMinutes = Math.round(distanceKm * 1.5);

      return {
        success: true,
        distanceKm: Math.round(distanceKm * 10) / 10,
        durationMinutes,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Distance calculation failed",
      };
    }
  }

  /**
   * Haversine formula to calculate distance between coordinates
   */
  private haversineDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371;
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) *
        Math.cos(this.toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRad(deg: number): number {
    return deg * (Math.PI / 180);
  }

  /**
   * Get nearby cities for property search
   */
  getNearbyCities(city: string, radiusKm: number = 20): string[] {
    const cityLower = city.toLowerCase();

    const cityGroups: Record<string, string[]> = {
      setubal: ["Setúbal", "Palmela", "Azeitão", "Sesimbra"],
      almada: ["Almada", "Seixal", "Corroios", "Costa da Caparica"],
      barreiro: ["Barreiro", "Moita", "Lavradio", "Alhos Vedros"],
      seixal: ["Seixal", "Almada", "Barreiro", "Amora"],
      montijo: ["Montijo", "Alcochete", "Pinhal Novo"],
      lisboa: ["Lisboa", "Oeiras", "Cascais", "Sintra", "Amadora", "Loures"],
    };

    for (const [key, cities] of Object.entries(cityGroups)) {
      if (cityLower.includes(key) || cities.some(c => cityLower.includes(c.toLowerCase()))) {
        return cities;
      }
    }

    return [city];
  }

  /**
   * Check if service is available
   */
  isAvailable(): boolean {
    return true;
  }
}

export const rapidApiGeocode = new RapidAPIGeocodeService();
