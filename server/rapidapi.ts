/**
 * RapidAPI Integration Service
 * Handles WhatsApp, SMS messaging and contact validation
 */

interface RapidAPIResponse {
  success: boolean;
  data?: any;
  error?: string;
  message?: string;
}

interface ContactValidationResult {
  email?: {
    valid: boolean;
    deliverable: boolean;
    disposable: boolean;
  };
  phone?: {
    valid: boolean;
    country: string;
    type: string;
  };
}

interface WhatsAppMessage {
  phone: string;
  message: string;
  instanceId?: string;
}

interface SMSMessage {
  phone: string;
  message: string;
  countryCode?: string;
}

export class RapidAPIService {
  private baseUrl = "https://api.rapidapi.com";
  private apiKey = process.env.RAPIDAPI_KEY;
  private apiHost = process.env.RAPIDAPI_HOST;

  private async makeRequest(
    url: string,
    method: string = "GET",
    body?: any,
    headers?: Record<string, string>
  ): Promise<any> {
    if (!this.apiKey) {
      console.warn("⚠️ RAPIDAPI_KEY not configured");
      return null;
    }

    const requestHeaders: Record<string, string> = {
      "X-RapidAPI-Key": this.apiKey,
      "X-RapidAPI-Host": this.apiHost || "",
      "Content-Type": "application/json",
      ...headers,
    };

    try {
      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        console.error(
          `RapidAPI Error: ${response.status} - ${response.statusText}`
        );
        return {
          success: false,
          error: `HTTP ${response.status}`,
        };
      }

      return await response.json();
    } catch (error) {
      console.error("RapidAPI Request Error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Validate email address
   * Uses free-email-validator or similar API from RapidAPI
   */
  async validateEmail(email: string): Promise<ContactValidationResult> {
    try {
      // Using a common email validation API from RapidAPI
      const response = await this.makeRequest(
        `https://email-validator-v2.p.rapidapi.com/verify/${email}`,
        "GET"
      );

      if (response && response.is_valid_format) {
        return {
          email: {
            valid: response.is_valid_format.value,
            deliverable:
              response.mx_records && response.mx_records.length > 0,
            disposable: response.is_disposable?.value || false,
          },
        };
      }

      return {
        email: {
          valid: this.validateEmailLocally(email),
          deliverable: false,
          disposable: false,
        },
      };
    } catch (error) {
      console.error("Email validation error:", error);
      return {
        email: {
          valid: this.validateEmailLocally(email),
          deliverable: false,
          disposable: false,
        },
      };
    }
  }

  /**
   * Validate phone number
   * Uses international phone number validator from RapidAPI
   */
  async validatePhone(
    phone: string,
    countryCode?: string
  ): Promise<ContactValidationResult> {
    try {
      // Format: +351 format or with country code
      const formattedPhone = phone.startsWith("+") ? phone : `+${phone}`;

      const response = await this.makeRequest(
        `https://phone-number-validator-api.p.rapidapi.com/validate?phoneNumber=${encodeURIComponent(
          formattedPhone
        )}&countryCode=${countryCode || ""}`
      );

      if (response && response.isValid !== undefined) {
        return {
          phone: {
            valid: response.isValid,
            country: response.country || "Unknown",
            type: response.type || "mobile",
          },
        };
      }

      return {
        phone: {
          valid: this.validatePhoneLocally(phone),
          country: countryCode || "PT",
          type: "mobile",
        },
      };
    } catch (error) {
      console.error("Phone validation error:", error);
      return {
        phone: {
          valid: this.validatePhoneLocally(phone),
          country: countryCode || "PT",
          type: "mobile",
        },
      };
    }
  }

  /**
   * Send WhatsApp message
   * Uses WhatsApp Business API via RapidAPI
   */
  async sendWhatsAppMessage(
    message: WhatsAppMessage
  ): Promise<RapidAPIResponse> {
    try {
      // Ensure phone has country code
      let phone = message.phone;
      if (!phone.startsWith("+")) {
        phone = "+351" + phone.replace(/^0/, ""); // Assume Portugal if no country code
      }

      const response = await this.makeRequest(
        "https://whatsapp-api-free.p.rapidapi.com/api/SendMessage",
        "POST",
        {
          chatId: `${phone.replace(/[+\s]/g, "")}@c.us`,
          content: message.message,
        }
      );

      if (response && response.success) {
        return {
          success: true,
          data: {
            messageId: response.messageId,
            status: "sent",
            timestamp: new Date().toISOString(),
          },
          message: "WhatsApp message sent successfully",
        };
      }

      return {
        success: false,
        error: response?.error || "Failed to send WhatsApp message",
      };
    } catch (error) {
      console.error("WhatsApp sending error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Send SMS message
   * Uses SMS gateway API via RapidAPI
   */
  async sendSMS(message: SMSMessage): Promise<RapidAPIResponse> {
    try {
      // Ensure phone has country code
      let phone = message.phone;
      if (!phone.startsWith("+")) {
        const countryCode = message.countryCode || "351"; // Default Portugal
        phone = `+${countryCode}${phone.replace(/^0/, "")}`;
      }

      const response = await this.makeRequest(
        "https://sms-gateway-api.p.rapidapi.com/api/send",
        "POST",
        {
          phone_number: phone,
          message: message.message,
          country_code: message.countryCode || "PT",
        }
      );

      if (response && response.status === "sent") {
        return {
          success: true,
          data: {
            messageId: response.messageId,
            status: "sent",
            timestamp: new Date().toISOString(),
          },
          message: "SMS sent successfully",
        };
      }

      return {
        success: false,
        error: response?.error || "Failed to send SMS",
      };
    } catch (error) {
      console.error("SMS sending error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Validate multiple contacts at once
   */
  async validateContacts(
    emails?: string[],
    phones?: string[]
  ): Promise<{
    emails?: Record<string, ContactValidationResult["email"]>;
    phones?: Record<string, ContactValidationResult["phone"]>;
  }> {
    const results: {
      emails?: Record<string, ContactValidationResult["email"]>;
      phones?: Record<string, ContactValidationResult["phone"]>;
    } = {};

    if (emails && emails.length > 0) {
      results.emails = {};
      for (const email of emails) {
        const validation = await this.validateEmail(email);
        if (validation.email) {
          results.emails[email] = validation.email;
        }
      }
    }

    if (phones && phones.length > 0) {
      results.phones = {};
      for (const phone of phones) {
        const validation = await this.validatePhone(phone);
        if (validation.phone) {
          results.phones[phone] = validation.phone;
        }
      }
    }

    return results;
  }

  /**
   * Local email validation (fallback)
   */
  private validateEmailLocally(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Local phone validation (fallback)
   */
  private validatePhoneLocally(phone: string): boolean {
    // Remove common formatting characters
    const cleaned = phone.replace(/[\s\-\(\)\.]/g, "");
    // Check if it starts with + and has 7-15 digits
    // or just has 7-15 digits
    const phoneRegex = /^(\+\d{1,3})?\d{7,15}$/;
    return phoneRegex.test(cleaned);
  }

  /**
   * Get validation status for a contact
   */
  async getContactStatus(
    email?: string,
    phone?: string
  ): Promise<{
    email?: any;
    phone?: any;
    overall: "valid" | "invalid" | "partial";
  }> {
    const result: {
      email?: any;
      phone?: any;
      overall: "valid" | "invalid" | "partial";
    } = { overall: "invalid" };

    let emailValid = false;
    let phoneValid = false;

    if (email) {
      const emailValidation = await this.validateEmail(email);
      result.email = emailValidation.email;
      emailValid = emailValidation.email?.valid || false;
    }

    if (phone) {
      const phoneValidation = await this.validatePhone(phone);
      result.phone = phoneValidation.phone;
      phoneValid = phoneValidation.phone?.valid || false;
    }

    if (emailValid && phoneValid) {
      result.overall = "valid";
    } else if (emailValid || phoneValid) {
      result.overall = "partial";
    }

    return result;
  }
}

export const rapidApiService = new RapidAPIService();
