/**
 * Health Check Service
 * Validates environment configuration and checks all API integrations status
 */

import { rapidApiWhatsApp } from "./rapidapi-whatsapp";
import { rapidApiGeocode } from "./rapidapi-geocode";
import { rapidApiPropertyEnrich } from "./rapidapi-property-enrich";
import { notificationService } from "./notification-service";

export interface ServiceStatus {
  name: string;
  status: "operational" | "degraded" | "offline" | "not_configured";
  lastChecked: string;
  latency?: number;
  error?: string;
  details?: Record<string, any>;
}

export interface HealthCheckResult {
  status: "healthy" | "degraded" | "unhealthy";
  timestamp: string;
  services: ServiceStatus[];
  environment: EnvironmentStatus;
}

export interface EnvironmentStatus {
  database: boolean;
  openai: boolean;
  rapidapi: boolean;
  objectStorage: boolean;
  smtp: boolean;
  whatsapp: boolean;
  missingVars: string[];
}

class HealthCheckService {
  private lastCheck: HealthCheckResult | null = null;
  private checkInterval: NodeJS.Timeout | null = null;

  /**
   * Validate required environment variables
   */
  validateEnvironment(): EnvironmentStatus {
    const missingVars: string[] = [];

    // Database
    const hasDatabase = !!(process.env.DATABASE_URL || process.env.PGHOST);
    if (!hasDatabase) missingVars.push("DATABASE_URL");

    // OpenAI
    const hasOpenAI = !!(
      process.env.AI_INTEGRATIONS_OPENAI_API_KEY &&
      process.env.AI_INTEGRATIONS_OPENAI_BASE_URL
    );
    if (!process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
      missingVars.push("AI_INTEGRATIONS_OPENAI_API_KEY");
    }

    // RapidAPI
    const hasRapidAPI = !!process.env.RAPIDAPI_KEY;
    if (!hasRapidAPI) missingVars.push("RAPIDAPI_KEY");

    // Object Storage
    const hasObjectStorage = !!process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
    if (!hasObjectStorage) missingVars.push("DEFAULT_OBJECT_STORAGE_BUCKET_ID");

    // SMTP Email
    const hasSMTP = !!(
      (process.env.SMTP_USER || process.env.EMAIL_USER) &&
      (process.env.SMTP_PASS || process.env.EMAIL_PASS)
    );

    // WhatsApp specific
    const hasWhatsApp = !!(
      process.env.RAPIDAPI_KEY &&
      process.env.WHATSAPP_PRODUCT_ID &&
      process.env.WHATSAPP_PHONE_ID
    );
    if (!process.env.WHATSAPP_PRODUCT_ID) missingVars.push("WHATSAPP_PRODUCT_ID");
    if (!process.env.WHATSAPP_PHONE_ID) missingVars.push("WHATSAPP_PHONE_ID");

    return {
      database: hasDatabase,
      openai: hasOpenAI,
      rapidapi: hasRapidAPI,
      objectStorage: hasObjectStorage,
      smtp: hasSMTP,
      whatsapp: hasWhatsApp,
      missingVars,
    };
  }

  /**
   * Check OpenAI service status
   */
  async checkOpenAI(): Promise<ServiceStatus> {
    const startTime = Date.now();
    try {
      const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
      const baseUrl = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;

      if (!apiKey || !baseUrl) {
        return {
          name: "OpenAI",
          status: "not_configured",
          lastChecked: new Date().toISOString(),
          error: "API key or base URL not configured",
        };
      }

      // Simple connectivity test
      const response = await fetch(`${baseUrl}/models`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(5000),
      });

      const latency = Date.now() - startTime;

      if (response.ok) {
        return {
          name: "OpenAI",
          status: "operational",
          lastChecked: new Date().toISOString(),
          latency,
        };
      } else {
        return {
          name: "OpenAI",
          status: "degraded",
          lastChecked: new Date().toISOString(),
          latency,
          error: `HTTP ${response.status}`,
        };
      }
    } catch (error) {
      return {
        name: "OpenAI",
        status: "offline",
        lastChecked: new Date().toISOString(),
        latency: Date.now() - startTime,
        error: error instanceof Error ? error.message : "Connection failed",
      };
    }
  }

  /**
   * Check WhatsApp RapidAPI status
   */
  async checkWhatsApp(): Promise<ServiceStatus> {
    const startTime = Date.now();
    try {
      if (!rapidApiWhatsApp.isAvailable()) {
        return {
          name: "WhatsApp (RapidAPI)",
          status: "not_configured",
          lastChecked: new Date().toISOString(),
          error: "API key not configured",
        };
      }

      const status = await rapidApiWhatsApp.getStatus();
      const latency = Date.now() - startTime;

      return {
        name: "WhatsApp (RapidAPI)",
        status: status.connected ? "operational" : "degraded",
        lastChecked: new Date().toISOString(),
        latency,
        details: {
          phoneNumber: status.phoneNumber,
          lastSeen: status.lastSeen,
        },
        error: status.error,
      };
    } catch (error) {
      return {
        name: "WhatsApp (RapidAPI)",
        status: "offline",
        lastChecked: new Date().toISOString(),
        latency: Date.now() - startTime,
        error: error instanceof Error ? error.message : "Connection failed",
      };
    }
  }

  /**
   * Check Geocoding RapidAPI status
   */
  async checkGeocoding(): Promise<ServiceStatus> {
    const startTime = Date.now();
    try {
      // Check if API key is configured
      const hasApiKey = !!process.env.RAPIDAPI_KEY;
      
      // Test with a simple geocode request
      const result = await rapidApiGeocode.geocodeAddress("Setubal, Portugal");
      const latency = Date.now() - startTime;

      if (result.success) {
        return {
          name: "Geocoding (RapidAPI)",
          status: hasApiKey ? "operational" : "degraded",
          lastChecked: new Date().toISOString(),
          latency,
          details: {
            usingFallback: !hasApiKey,
          },
        };
      } else {
        return {
          name: "Geocoding (RapidAPI)",
          status: hasApiKey ? "offline" : "degraded",
          lastChecked: new Date().toISOString(),
          latency,
          error: result.error,
          details: {
            usingFallback: !hasApiKey,
          },
        };
      }
    } catch (error) {
      return {
        name: "Geocoding (RapidAPI)",
        status: "offline",
        lastChecked: new Date().toISOString(),
        latency: Date.now() - startTime,
        error: error instanceof Error ? error.message : "Connection failed",
      };
    }
  }

  /**
   * Check Property Enrichment RapidAPI status
   */
  async checkPropertyEnrichment(): Promise<ServiceStatus> {
    const startTime = Date.now();
    try {
      if (!rapidApiPropertyEnrich.isAvailable()) {
        return {
          name: "Property Enrichment (RapidAPI)",
          status: "not_configured",
          lastChecked: new Date().toISOString(),
          error: "API key not configured",
        };
      }

      return {
        name: "Property Enrichment (RapidAPI)",
        status: "operational",
        lastChecked: new Date().toISOString(),
        latency: Date.now() - startTime,
      };
    } catch (error) {
      return {
        name: "Property Enrichment (RapidAPI)",
        status: "offline",
        lastChecked: new Date().toISOString(),
        latency: Date.now() - startTime,
        error: error instanceof Error ? error.message : "Connection failed",
      };
    }
  }

  /**
   * Check Email service status
   */
  async checkEmail(): Promise<ServiceStatus> {
    const startTime = Date.now();
    try {
      const serviceStatus = notificationService.getServiceStatus();

      if (!serviceStatus.email) {
        return {
          name: "Email (SMTP)",
          status: "not_configured",
          lastChecked: new Date().toISOString(),
          error: "SMTP credentials not configured",
        };
      }

      return {
        name: "Email (SMTP)",
        status: "operational",
        lastChecked: new Date().toISOString(),
        latency: Date.now() - startTime,
      };
    } catch (error) {
      return {
        name: "Email (SMTP)",
        status: "offline",
        lastChecked: new Date().toISOString(),
        latency: Date.now() - startTime,
        error: error instanceof Error ? error.message : "Connection failed",
      };
    }
  }

  /**
   * Check Database connectivity
   */
  async checkDatabase(): Promise<ServiceStatus> {
    const startTime = Date.now();
    try {
      const hasDatabase = !!(process.env.DATABASE_URL || process.env.PGHOST);

      if (!hasDatabase) {
        return {
          name: "PostgreSQL Database",
          status: "not_configured",
          lastChecked: new Date().toISOString(),
          error: "Database URL not configured",
        };
      }

      // The database connection is managed by storage, assume operational if env is set
      return {
        name: "PostgreSQL Database",
        status: "operational",
        lastChecked: new Date().toISOString(),
        latency: Date.now() - startTime,
        details: {
          host: process.env.PGHOST || "configured",
          database: process.env.PGDATABASE || "configured",
        },
      };
    } catch (error) {
      return {
        name: "PostgreSQL Database",
        status: "offline",
        lastChecked: new Date().toISOString(),
        latency: Date.now() - startTime,
        error: error instanceof Error ? error.message : "Connection failed",
      };
    }
  }

  /**
   * Run full health check
   */
  async runHealthCheck(): Promise<HealthCheckResult> {
    const environment = this.validateEnvironment();

    // Run all checks in parallel
    const [database, openai, whatsapp, geocoding, propertyEnrich, email] =
      await Promise.all([
        this.checkDatabase(),
        this.checkOpenAI(),
        this.checkWhatsApp(),
        this.checkGeocoding(),
        this.checkPropertyEnrichment(),
        this.checkEmail(),
      ]);

    const services = [database, openai, whatsapp, geocoding, propertyEnrich, email];

    // Determine overall status
    const offlineCount = services.filter((s) => s.status === "offline").length;
    const degradedCount = services.filter((s) => s.status === "degraded").length;
    const notConfiguredCount = services.filter(
      (s) => s.status === "not_configured"
    ).length;

    let overallStatus: "healthy" | "degraded" | "unhealthy";
    if (offlineCount > 0) {
      overallStatus = "unhealthy";
    } else if (degradedCount > 0 || notConfiguredCount > 2) {
      overallStatus = "degraded";
    } else {
      overallStatus = "healthy";
    }

    this.lastCheck = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      services,
      environment,
    };

    return this.lastCheck;
  }

  /**
   * Get last health check result (cached)
   */
  getLastCheck(): HealthCheckResult | null {
    return this.lastCheck;
  }

  /**
   * Start periodic health checks
   */
  startPeriodicChecks(intervalMs: number = 300000): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }

    // Run initial check
    this.runHealthCheck().catch(console.error);

    // Schedule periodic checks
    this.checkInterval = setInterval(() => {
      this.runHealthCheck().catch(console.error);
    }, intervalMs);

    console.log(`Health checks scheduled every ${intervalMs / 1000}s`);
  }

  /**
   * Stop periodic health checks
   */
  stopPeriodicChecks(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }
}

export const healthCheckService = new HealthCheckService();
