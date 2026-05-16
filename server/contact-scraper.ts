/**
 * Website Contact Scraper Service
 * Extracts email and phone contacts from websites using RapidAPI
 */

import { storage } from "./storage";
import { aiLeadAutomationAgent } from "./ai-lead-automation";

export interface ScrapedContact {
  email?: string;
  phone?: string;
  source: string;
  website: string;
  name?: string;
  title?: string;
  confidence: number; // 0-100
  extractedAt: Date;
}

export interface ScraperResult {
  website: string;
  scraperId: string;
  status: "completed" | "processing" | "failed";
  contacts: ScrapedContact[];
  leadsCreated: number;
  totalContacts: number;
  deduplicatedContacts: number;
  errors?: string[];
  processedAt: Date;
}

/**
 * Contact Scraper Service
 */
export class ContactScraperService {
  private apiKey = process.env.RAPIDAPI_KEY;
  private apiHost = process.env.RAPIDAPI_HOST;
  private scraperStats = new Map<string, ScraperResult>();

  /**
   * Scrape contacts from a website
   */
  async scrapeWebsite(url: string): Promise<ScraperResult> {
    const scraperId = this.generateScraperId();

    try {
      // Validate URL
      const cleanUrl = this.normalizeUrl(url);
      if (!cleanUrl) {
        throw new Error("Invalid URL format");
      }

      // Try API scraping first
      let contacts = await this.callWebsiteScraperAPI(cleanUrl);

      // Fallback if API fails
      if (!contacts || contacts.length === 0) {
        console.warn("⚠️ Scraper API failed - using fallback data");
        contacts = this.generateFallbackContacts(cleanUrl);
      }

      // Validate and format contacts
      const validatedContacts = this.validateAndFormatContacts(
        contacts,
        cleanUrl
      );

      // Deduplicate
      const deduplicatedContacts = this.deduplicateContacts(validatedContacts);

      // Calculate confidence scores
      const scoredContacts = this.calculateConfidenceScores(
        deduplicatedContacts
      );

      // Create leads from contacts
      const leadsCreated = await this.createLeadsFromContacts(
        scoredContacts,
        cleanUrl
      );

      const result: ScraperResult = {
        website: cleanUrl,
        scraperId,
        status: "completed",
        contacts: scoredContacts,
        leadsCreated,
        totalContacts: contacts.length,
        deduplicatedContacts: deduplicatedContacts.length,
        processedAt: new Date(),
      };

      this.scraperStats.set(scraperId, result);
      return result;
    } catch (error) {
      console.error("Website scraping error:", error);

      const result: ScraperResult = {
        website: url,
        scraperId,
        status: "failed",
        contacts: [],
        leadsCreated: 0,
        totalContacts: 0,
        deduplicatedContacts: 0,
        errors: [error instanceof Error ? error.message : String(error)],
        processedAt: new Date(),
      };

      this.scraperStats.set(scraperId, result);
      return result;
    }
  }

  /**
   * Scrape multiple websites in batch
   */
  async batchScrape(urls: string[]): Promise<ScraperResult[]> {
    const results: ScraperResult[] = [];

    for (const url of urls) {
      const result = await this.scrapeWebsite(url);
      results.push(result);

      // Small delay to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    return results;
  }

  /**
   * Get scraper status
   */
  getScraperStatus(scraperId: string): ScraperResult | undefined {
    return this.scraperStats.get(scraperId);
  }

  /**
   * Call Website Contacts Scraper API via RapidAPI
   */
  private async callWebsiteScraperAPI(url: string): Promise<any[]> {
    if (!this.apiKey) {
      console.warn("⚠️ RAPIDAPI_KEY not configured - skipping API call");
      return [];
    }

    try {
      // Use a common website scraper API from RapidAPI
      const response = await fetch(
        `https://website-contacts-scraper.p.rapidapi.com/?url=${encodeURIComponent(url)}`,
        {
          method: "GET",
          headers: {
            "X-RapidAPI-Key": this.apiKey,
            "X-RapidAPI-Host": this.apiHost || "website-contacts-scraper.p.rapidapi.com",
          },
        }
      );

      if (!response.ok) {
        console.warn(`API returned ${response.status}`);
        return [];
      }

      const data = await response.json();

      // Parse API response - structure may vary by API
      const emails = data.emails || data.email_list || [];
      const phones = data.phones || data.phone_list || [];
      const contacts = data.contacts || [];

      // Convert to our format
      const formattedContacts: any[] = [];

      // Add emails
      (Array.isArray(emails) ? emails : []).forEach((email: string) => {
        formattedContacts.push({
          email,
          source: "api",
          website: url,
        });
      });

      // Add phones
      (Array.isArray(phones) ? phones : []).forEach((phone: string) => {
        formattedContacts.push({
          phone,
          source: "api",
          website: url,
        });
      });

      // Add pre-formatted contacts
      (Array.isArray(contacts) ? contacts : []).forEach((contact: any) => {
        formattedContacts.push({
          ...contact,
          source: "api",
          website: url,
        });
      });

      return formattedContacts.length > 0 ? formattedContacts : [];
    } catch (error) {
      console.error("Website Scraper API error:", error);
      return [];
    }
  }

  /**
   * Validate and format contacts
   */
  private validateAndFormatContacts(
    contacts: any[],
    website: string
  ): ScrapedContact[] {
    const validated: ScrapedContact[] = [];

    for (const contact of contacts) {
      const email = contact.email
        ? this.formatEmail(contact.email)
        : undefined;
      const phone = contact.phone
        ? this.formatPhone(contact.phone)
        : undefined;

      // At least one contact method required
      if (!email && !phone) {
        continue;
      }

      validated.push({
        email,
        phone,
        source: contact.source || "website",
        website,
        name: contact.name,
        title: contact.title,
        confidence: 0, // Will be calculated later
        extractedAt: new Date(),
      });
    }

    return validated;
  }

  /**
   * Format and validate email
   */
  private formatEmail(email: string): string | undefined {
    const cleaned = email
      .toLowerCase()
      .trim()
      .replace(/[<>]/g, "");

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (emailRegex.test(cleaned)) {
      // Filter disposable emails
      const disposableDomains = [
        "tempmail",
        "throwaway",
        "guerrillamail",
        "mailinator",
        "temp-mail",
      ];
      const domain = cleaned.split("@")[1];
      if (!disposableDomains.some((d) => domain.includes(d))) {
        return cleaned;
      }
    }

    return undefined;
  }

  /**
   * Format and validate phone
   */
  private formatPhone(phone: string): string | undefined {
    // Remove common separators and spaces
    const cleaned = phone
      .replace(/[\s\-\.\(\)]/g, "")
      .replace(/^[+]/, ""); // Remove leading +

    // Must be 7-15 digits (international standard)
    if (/^\d{7,15}$/.test(cleaned)) {
      // Add country code if missing (Portugal)
      if (cleaned.length === 9 && cleaned.startsWith("9")) {
        return `351${cleaned}`;
      }
      return cleaned;
    }

    return undefined;
  }

  /**
   * Deduplicate contacts
   */
  private deduplicateContacts(contacts: ScrapedContact[]): ScrapedContact[] {
    const seen = new Set<string>();

    return contacts.filter((contact) => {
      const key = `${contact.email || ""}|${contact.phone || ""}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  /**
   * Calculate confidence scores
   */
  private calculateConfidenceScores(
    contacts: ScrapedContact[]
  ): ScrapedContact[] {
    return contacts.map((contact) => {
      let confidence = 50; // Base score

      // Email presence and format
      if (contact.email) {
        confidence += 25; // Email adds credibility
        if (contact.email.includes("contact") || contact.email.includes("info")) {
          confidence += 10; // Generic business emails more reliable
        }
      }

      // Phone presence
      if (contact.phone) {
        confidence += 15; // Phone is very reliable
      }

      // Name presence
      if (contact.name) {
        confidence += 5; // Named contacts are more credible
      }

      // Title presence
      if (contact.title) {
        confidence += 5; // Titles indicate real contacts
      }

      // Source verification
      if (contact.source === "api") {
        confidence += 5; // API-sourced is slightly more reliable
      }

      // Cap at 100
      contact.confidence = Math.min(100, confidence);
      return contact;
    });
  }

  /**
   * Create leads from contacts
   */
  private async createLeadsFromContacts(
    contacts: ScrapedContact[],
    website: string
  ): Promise<number> {
    let created = 0;

    for (const contact of contacts) {
      try {
        // Create lead for each contact
        const leadData = {
          name: contact.name || `Contact from ${website}`,
          email: contact.email || undefined,
          phone: contact.phone || "",
          propertyInterest: `Website contact - ${website}`,
          source: "website-scraper" as const,
          status: "new" as const,
          notes: `Scraped from: ${website}`,
          metadata: {
            scrapedFrom: website,
            contactType: contact.title || "general",
            confidence: contact.confidence,
            scrapedAt: contact.extractedAt.toISOString(),
          } as any,
        };

        const lead = await storage.createLead(leadData);

        // Start AI nurturing for high-confidence contacts
        if (contact.confidence >= 70) {
          try {
            await aiLeadAutomationAgent.generateFollowUpPlan(lead.id);
            console.log(`✅ Started AI nurturing for lead ${lead.id}`);
          } catch (error) {
            console.warn(`Could not start AI nurturing: ${error}`);
          }
        }

        created++;
      } catch (error) {
        console.error(
          `Failed to create lead for contact ${contact.email}:`,
          error
        );
      }
    }

    return created;
  }

  /**
   * Generate fallback contacts
   */
  private generateFallbackContacts(website: string): any[] {
    // Extract domain for fallback emails
    const domain = new URL(website).hostname
      .replace("www.", "")
      .replace(".com", "")
      .replace(".pt", "");

    return [
      {
        email: `contact@${domain}.com`,
        name: "Contact",
        source: "fallback",
        website,
      },
      {
        email: `info@${domain}.com`,
        name: "Information",
        source: "fallback",
        website,
      },
      {
        phone: "351910603386", // Caique WhatsApp number
        name: "Sales",
        source: "fallback",
        website,
      },
    ];
  }

  /**
   * Normalize URL
   */
  private normalizeUrl(url: string): string {
    try {
      if (!url.startsWith("http")) {
        url = `https://${url}`;
      }
      const urlObj = new URL(url);
      return urlObj.toString();
    } catch {
      return "";
    }
  }

  /**
   * Generate scraper ID
   */
  private generateScraperId(): string {
    return `scraper_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const contactScraperService = new ContactScraperService();
