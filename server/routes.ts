import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { z } from "zod";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import {
  insertLeadSchema,
  insertAppointmentSchema,
  insertPropertySchema,
  insertAiTipSchema,
  insertAiChatSchema,
  insertBuyerSchema,
  insertMatchSchema,
} from "@shared/schema";
import { propertyMatcher } from "./property-matcher";
import { propertySearch, type SearchFilters } from "./property-search";
import { pdfGenerator } from "./pdf-generator";
import { notificationService } from "./notification-service";
import bcrypt from "bcrypt";
import OpenAI from "openai";
import multer from "multer";
import path from "path";
import fs from "fs";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";
import { ObjectPermission, setObjectAclPolicy } from "./objectAcl";
import { rapidApiService } from "./rapidapi";
import {
  ideallistaValuationService,
  type ValuationRequest,
} from "./idealista-valuation";
import { ideallistaSearchService } from "./idealista-search";
import {
  privateListingService,
  type OwnerPropertyData,
} from "./private-listing-entry";
import { contactScraperService } from "./contact-scraper";
import { aiLeadAutomationAgent } from "./ai-lead-automation";
import { whatsappAutomationService } from "./whatsapp-automation";
import { metaBusinessIntegration } from "./meta-business-integration";
import { whatsappLeadEngine } from "./whatsapp-lead-engine";
import { analyticsEngine } from "./analytics-engine";
import { auctionEngine } from "./auction-engine";
import { rapidApiWhatsApp } from "./rapidapi-whatsapp";
import { sendWhatsAppText as metaSendWhatsApp, sendWhatsAppImage as metaSendImage, isWhatsAppConfigured as isMetaWhatsApp } from "./whatsapp-meta-api";

async function sendWhatsAppWithFallback(phone: string, message: string): Promise<{ success: boolean; error?: string; provider?: string }> {
  if (isMetaWhatsApp()) {
    const result = await metaSendWhatsApp(phone, message);
    if (result.success) return { success: true, provider: "meta" };
    console.log(`[WhatsApp] Meta falhou (${result.error}), tentando RapidAPI...`);
  }
  try {
    const result = await rapidApiWhatsApp.sendText(phone, message);
    if (result.success) return { success: true, provider: "rapidapi" };
    return { success: false, error: result.error, provider: "none" };
  } catch {
    return { success: false, error: "Nenhum provider WhatsApp disponivel", provider: "none" };
  }
}

async function sendWhatsAppImageWithFallback(phone: string, imageUrl: string, caption: string): Promise<{ success: boolean; error?: string; provider?: string }> {
  if (isMetaWhatsApp()) {
    const result = await metaSendImage(phone, imageUrl, caption);
    if (result.success) return { success: true, provider: "meta" };
    console.log(`[WhatsApp] Meta imagem falhou (${result.error}), tentando RapidAPI...`);
  }
  try {
    const result = await rapidApiWhatsApp.sendImage(phone, imageUrl, caption);
    if (result.success) return { success: true, provider: "rapidapi" };
    return { success: false, error: result.error, provider: "none" };
  } catch {
    return { success: false, error: "Nenhum provider WhatsApp disponivel", provider: "none" };
  }
}
import { rapidApiGeocode } from "./rapidapi-geocode";
import { rapidApiPropertyEnrich } from "./rapidapi-property-enrich";
import { auctionImportService, type AuctionPropertyData } from "./auction-import-service";
import { healthCheckService } from "./health-check";
import { generateBlogPost, startBlogScheduler, generateDalleImage } from "./blog-service";
import { seedBlogPosts } from "./seed-blog";
import { notifyOwnerInteraction, setWebSocketServer, markClientAuthenticated } from "./owner-notify";
import { sendDailyTipNotification, sendDailySummary } from "./owner-daily-report";

declare module "express-session" {
  interface SessionData {
    adminId?: string;
    franchiseeId?: string;
  }
}

const isAdminAuthenticated = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (req.session.adminId) {
    return next();
  }
  res.status(401).json({ message: "Unauthorized" });
};

// DEPRECATED: Legacy local file upload system
// Images are now stored in Replit Object Storage for persistence
// This code is kept commented for reference but should not be used
/*
const uploadDir = path.join(process.cwd(), "attached_assets", "property_images");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const uploadStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: uploadStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error("Only image files are allowed"));
  }
});
*/

const videoUploadDir = path.join(
  process.cwd(),
  "attached_assets",
  "property_videos",
);
if (!fs.existsSync(videoUploadDir)) {
  fs.mkdirSync(videoUploadDir, { recursive: true });
}

const videoUploadStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, videoUploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const uploadVideo = multer({
  storage: videoUploadStorage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /mp4|mov|avi|wmv|flv|webm/;
    const extname = allowedTypes.test(
      path.extname(file.originalname).toLowerCase(),
    );
    const mimetype = file.mimetype.startsWith("video/");

    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error("Only video files are allowed"));
  },
});

function getDailyShuffleSeed(): number {
  const today = new Date();
  const dateStr = `${today.getUTCFullYear()}-${today.getUTCMonth()}-${today.getUTCDate()}`;
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (Math.imul(31, hash) + dateStr.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function dailyShuffle<T>(arr: T[]): T[] {
  if (!arr || arr.length <= 1) return arr;
  const copy = [...arr];
  const rand = seededRandom(getDailyShuffleSeed());
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function registerRoutes(app: Express): Promise<Server> {
  await setupAuth(app);

  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
  setWebSocketServer(wss);

  const openaiApiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
  const openaiBaseUrl = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;

  let openai: OpenAI | null = null;
  if (openaiApiKey && openaiBaseUrl) {
    openai = new OpenAI({
      apiKey: openaiApiKey,
      baseURL: openaiBaseUrl,
    });
    console.log("✅ OpenAI initialized successfully");
  } else {
    console.warn("⚠️ OpenAI not configured - Missing:", {
      hasApiKey: !!openaiApiKey,
      hasBaseUrl: !!openaiBaseUrl,
    });
  }

  const objectStorageService = new ObjectStorageService();

  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.get("/api/leads", async (req, res) => {
    try {
      const leads = await storage.getAllLeads();
      console.log("✅ Fetched", leads.length, "leads from CRM");
      res.json(leads);
    } catch (error) {
      console.error("❌ Error fetching leads:", error);
      res.status(500).json({ message: "Failed to fetch leads" });
    }
  });

  app.post("/api/leads", async (req, res) => {
    try {
      console.log(
        "👤 POST /api/leads received:",
        JSON.stringify(req.body, null, 2),
      );
      const validatedData = insertLeadSchema.parse(req.body);
      const lead = await storage.createLead(validatedData);
      console.log("✅ Lead created:", lead.id);

      notifyOwnerInteraction({
        type: "lead_form",
        visitorName: lead.name || undefined,
        visitorPhone: lead.phone || undefined,
        visitorEmail: lead.email || undefined,
        propertyTitle: lead.propertyInterest || undefined,
        propertyId: lead.interestedPropertyId || undefined,
        message: (lead as any).notes || undefined,
      }).catch(() => {});

      storage.createConversionEvent({
        eventType: "lead_created",
        propertyId: lead.interestedPropertyId || undefined,
        leadId: lead.id,
        phone: lead.phone || undefined,
      }).catch(() => {});

      res.status(201).json(lead);
    } catch (error) {
      console.error("❌ Error creating lead:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Validation error";
      res
        .status(400)
        .json({ message: "Failed to create lead: " + errorMessage });
    }
  });

  app.get("/api/leads/:id", async (req, res) => {
    try {
      const lead = await storage.getLead(req.params.id);
      if (!lead) {
        return res.status(404).json({ message: "Lead not found" });
      }
      console.log("✅ Fetched lead:", lead.id);
      res.json(lead);
    } catch (error) {
      console.error("❌ Error fetching lead:", error);
      res.status(500).json({ message: "Failed to fetch lead" });
    }
  });

  app.patch("/api/leads/:id", isAuthenticated, async (req, res) => {
    try {
      const lead = await storage.updateLead(req.params.id, req.body);
      res.json(lead);
    } catch (error) {
      console.error("Error updating lead:", error);
      res.status(500).json({ message: "Failed to update lead" });
    }
  });

  // ============================================================================
  // AI LEAD AUTOMATION ROUTES
  // ============================================================================

  // POST /api/leads/qualify - Qualify a lead using AI
  app.post("/api/leads/qualify", isAuthenticated, async (req, res) => {
    try {
      const { leadId } = req.body;
      if (!leadId) {
        return res.status(400).json({ message: "leadId is required" });
      }

      const qualificationResult =
        await aiLeadAutomationAgent.qualifyLead(leadId);
      res.json(qualificationResult);
    } catch (error) {
      console.error("Error qualifying lead:", error);
      res.status(500).json({
        message: "Failed to qualify lead",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // POST /api/leads/nurture - Generate nurturing plan
  app.post("/api/leads/nurture", isAuthenticated, async (req, res) => {
    try {
      const { leadId } = req.body;
      if (!leadId) {
        return res.status(400).json({ message: "leadId is required" });
      }

      const nurturingPlan =
        await aiLeadAutomationAgent.generateFollowUpPlan(leadId);
      res.json(nurturingPlan);
    } catch (error) {
      console.error("Error generating nurturing plan:", error);
      res.status(500).json({
        message: "Failed to generate nurturing plan",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // POST /api/leads/insights - Get AI insights
  app.post("/api/leads/insights", isAuthenticated, async (req, res) => {
    try {
      const { leadId } = req.body;
      if (!leadId) {
        return res.status(400).json({ message: "leadId is required" });
      }

      const insights = await aiLeadAutomationAgent.generateLeadInsights(leadId);
      res.json(insights);
    } catch (error) {
      console.error("Error generating insights:", error);
      res.status(500).json({
        message: "Failed to generate insights",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  app.get("/api/appointments", async (req, res) => {
    try {
      const appointments = await storage.getAppointmentsWithDetails();
      console.log(
        "✅ Fetched",
        appointments.length,
        "appointments with details",
      );
      res.json(appointments);
    } catch (error) {
      console.error("❌ Error fetching appointments:", error);
      res.status(500).json({ message: "Failed to fetch appointments" });
    }
  });

  app.post("/api/appointments", async (req, res) => {
    try {
      console.log(
        "📅 POST /api/appointments received:",
        JSON.stringify(req.body, null, 2),
      );
      const validatedData = insertAppointmentSchema.parse(req.body);
      console.log(
        "✅ Appointment data validated:",
        JSON.stringify(validatedData, null, 2),
      );
      const appointment = await storage.createAppointment(validatedData);
      console.log("✅ Appointment created in database:", appointment.id);

      storage.createConversionEvent({
        eventType: "appointment_booked",
        propertyId: appointment.propertyId || undefined,
        leadId: appointment.leadId || undefined,
      }).catch(() => {});

      res.status(201).json(appointment);
    } catch (error) {
      console.error("❌ Error creating appointment:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Validation error";
      res
        .status(400)
        .json({ message: "Failed to create appointment: " + errorMessage });
    }
  });

  app.get("/api/appointments/:id", isAuthenticated, async (req, res) => {
    try {
      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ message: "Appointment not found" });
      }
      res.json(appointment);
    } catch (error) {
      console.error("Error fetching appointment:", error);
      res.status(500).json({ message: "Failed to fetch appointment" });
    }
  });

  app.patch("/api/appointments/:id", isAdminAuthenticated, async (req, res) => {
    try {
      const allowedFields = { status: req.body.status, notes: req.body.notes };
      const updateData = Object.fromEntries(
        Object.entries(allowedFields).filter(
          ([_, v]) => v !== undefined && v !== null,
        ),
      );

      if (
        updateData.status &&
        !["scheduled", "confirmed", "completed", "cancelled"].includes(
          updateData.status,
        )
      ) {
        return res.status(400).json({ message: "Invalid status value" });
      }

      if (updateData.notes && typeof updateData.notes !== "string") {
        return res.status(400).json({ message: "Notes must be a string" });
      }

      const appointment = await storage.updateAppointment(
        req.params.id,
        updateData,
      );
      res.json(appointment);
    } catch (error) {
      console.error("Error updating appointment:", error);
      res.status(500).json({ message: "Failed to update appointment" });
    }
  });

  app.get("/api/messages/:leadId", isAuthenticated, async (req, res) => {
    try {
      const messages = await storage.getAllMessages(req.params.leadId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  app.post("/api/messages", isAuthenticated, async (req, res) => {
    try {
      const message = await storage.createMessage(req.body);

      wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(
            JSON.stringify({
              type: "message",
              data: message,
            }),
          );
        }
      });

      res.status(201).json(message);
    } catch (error) {
      console.error("Error creating message:", error);
      res.status(400).json({ message: "Failed to create message" });
    }
  });

  // Facebook Lead Ads Webhook Verification (GET request)
  app.get("/api/webhooks/facebook", (req, res) => {
    const verifyToken = "VERIFY_TOKEN_2024";
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode === "subscribe" && token === verifyToken) {
      console.log("✅ Facebook webhook verified successfully");
      res.status(200).send(challenge);
    } else {
      console.error("❌ Facebook webhook verification failed - invalid token");
      res.status(403).json({ message: "Forbidden" });
    }
  });

  // Facebook Lead Ads Webhook Handler (POST request)
  app.post("/api/webhooks/facebook", async (req, res) => {
    try {
      console.log("Facebook webhook received:", req.body);
      const data = req.body;

      // Extract leads from Facebook Lead Ads format
      // Facebook sends data in entry > entry[0] > changes > changes[0] > value > leadgen_data
      if (data.entry && data.entry[0] && data.entry[0].changes) {
        const changes = data.entry[0].changes[0];
        if (changes.value && changes.value.leadgen_data) {
          const leadgenData = changes.value.leadgen_data;
          const fieldData = leadgenData.field_data || [];

          // Parse field data into key-value pairs
          const leadInfo: any = {
            source: "facebook",
            status: "new",
          };

          for (const field of fieldData) {
            const name = field.name?.toLowerCase() || "";
            const value = field.value;

            if (name.includes("name")) leadInfo.name = value;
            else if (name.includes("email")) leadInfo.email = value;
            else if (name.includes("phone")) leadInfo.phone = value;
            else if (name.includes("property") || name.includes("interesse"))
              leadInfo.propertyInterest = value;
            else if (name.includes("message")) leadInfo.notes = value;
          }

          // Create lead if we have required fields
          if (leadInfo.name || leadInfo.phone) {
            await storage.createLead({
              name: leadInfo.name || "Sem nome",
              phone: leadInfo.phone || "",
              email: leadInfo.email || "",
              propertyInterest: leadInfo.propertyInterest || "",
              source: "facebook",
              status: "new",
              metadata: {
                raw_facebook_data: leadgenData,
              },
            });
            console.log("✅ Lead criado do Facebook:", leadInfo.name);
          }
        }
      } else if (data.name && data.phone) {
        // Fallback for simpler format
        await storage.createLead({
          name: data.name,
          phone: data.phone,
          email: data.email || "",
          propertyInterest: data.propertyInterest || "",
          source: "facebook",
          status: "new",
        });
      }

      res.status(200).json({ message: "Webhook received" });
    } catch (error) {
      console.error("Error processing Facebook webhook:", error);
      res.status(500).json({ message: "Failed to process webhook" });
    }
  });

  app.post("/api/webhooks/chatfuel", async (req, res) => {
    try {
      console.log("Legacy chatfuel webhook redirected to Caique agent:", req.body);

      const leadData = req.body;
      if (leadData.leadId && leadData.status) {
        await storage.updateLead(leadData.leadId, {
          status: leadData.status,
          notes: leadData.notes || "",
        });
      }

      res.status(200).json({ message: "Webhook received - redirected to Caique agent" });
    } catch (error) {
      console.error("Error processing webhook:", error);
      res.status(500).json({ message: "Failed to process webhook" });
    }
  });

  // Webhook endpoint (GET for verification, POST for lead ingestion)
  app.get("/webhook", (req, res) => {
    const VERIFY_TOKEN = "imobit-facebook-webhook-verify-token-2025";
    if (req.query["hub.verify_token"] === VERIFY_TOKEN) {
      return res.send(req.query["hub.challenge"]);
    }
    res.sendStatus(403);
  });

  app.post("/webhook", (req, res) => {
    console.log("Lead:", req.body);
    res.sendStatus(200);
  });

  app.get("/api/notifications", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const notifications = await storage.getUserNotifications(userId);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  app.patch(
    "/api/notifications/:id/read",
    isAuthenticated,
    async (req, res) => {
      try {
        await storage.markNotificationAsRead(req.params.id);
        res.json({ message: "Notification marked as read" });
      } catch (error) {
        console.error("Error marking notification as read:", error);
        res
          .status(500)
          .json({ message: "Failed to mark notification as read" });
      }
    },
  );

  app.get("/api/properties", async (req, res) => {
    try {
      const filters = {
        city: req.query.city as string,
        type: req.query.type as string,
        propertyType: req.query.propertyType as string,
        minPrice: req.query.minPrice
          ? parseInt(req.query.minPrice as string)
          : undefined,
        maxPrice: req.query.maxPrice
          ? parseInt(req.query.maxPrice as string)
          : undefined,
        minBedrooms: req.query.minBedrooms
          ? parseInt(req.query.minBedrooms as string)
          : undefined,
        minArea: req.query.minArea
          ? parseInt(req.query.minArea as string)
          : undefined,
        status: req.query.status as string,
      };

      const properties = await storage.getAllProperties(filters);
      res.json(dailyShuffle(properties));
    } catch (error) {
      console.error("Error fetching properties:", error);
      res.status(500).json({ message: "Failed to fetch properties" });
    }
  });

  app.get("/api/properties/most-viewed", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const properties = await storage.getMostViewedProperties(limit);
      res.json(properties);
    } catch (error) {
      console.error("Error fetching most viewed properties:", error);
      res
        .status(500)
        .json({ message: "Failed to fetch most viewed properties" });
    }
  });

  // AI-powered property search - natural language queries
  app.post("/api/ai/search-properties", async (req, res) => {
    try {
      const { query } = req.body;
      if (!query || typeof query !== "string") {
        return res.status(400).json({ message: "Query is required" });
      }

      const allProperties = await storage.getProperties();
      if (!allProperties || allProperties.length === 0) {
        return res.json({
          message: "De momento nao temos imoveis disponiveis. Contacte-nos para saber mais.",
          properties: [],
          suggestions: [],
        });
      }

      const propertySummary = allProperties.slice(0, 50).map(p => ({
        id: p.id,
        title: p.title,
        price: p.price,
        location: p.location,
        city: p.city,
        bedrooms: p.bedrooms,
        bathrooms: p.bathrooms,
        area: p.area,
        propertyType: p.propertyType,
        type: p.type,
        isAuction: p.isAuction,
      }));

      if (!openai) {
        const lowerQuery = query.toLowerCase();
        let filtered = allProperties;

        if (lowerQuery.includes("t1") || lowerQuery.includes("1 quarto")) {
          filtered = filtered.filter(p => p.bedrooms === 1);
        } else if (lowerQuery.includes("t2") || lowerQuery.includes("2 quarto")) {
          filtered = filtered.filter(p => p.bedrooms === 2);
        } else if (lowerQuery.includes("t3") || lowerQuery.includes("3 quarto")) {
          filtered = filtered.filter(p => p.bedrooms === 3);
        } else if (lowerQuery.includes("t4") || lowerQuery.includes("4 quarto")) {
          filtered = filtered.filter(p => p.bedrooms === 4);
        }

        const priceMatch = lowerQuery.match(/(\d{2,3})\s*(mil|\.000|000)/);
        if (priceMatch) {
          const maxPrice = parseInt(priceMatch[1]) * 1000;
          filtered = filtered.filter(p => p.price <= maxPrice);
        }

        if (lowerQuery.includes("moradia") || lowerQuery.includes("casa")) {
          filtered = filtered.filter(p => p.propertyType === "house");
        } else if (lowerQuery.includes("apartamento") || lowerQuery.includes("apart")) {
          filtered = filtered.filter(p => p.propertyType === "apartment");
        } else if (lowerQuery.includes("terreno")) {
          filtered = filtered.filter(p => p.propertyType === "land");
        }

        const results = filtered.length > 0 ? filtered.slice(0, 6) : allProperties.slice(0, 6);
        return res.json({
          message: filtered.length > 0
            ? `Encontrei ${filtered.length} imoveis que correspondem ao que procura.`
            : `Nao encontrei resultados exatos, mas aqui estao as nossas melhores opcoes.`,
          properties: results.map(p => p.id),
          suggestions: ["Quer refinar a pesquisa?", "Posso ajudar com mais detalhes sobre algum imovel."],
        });
      }

      const aiPrompt = `Es um assistente imobiliario da Imobit, especializado na regiao de Setubal e Margem Sul, Portugal.

O utilizador procura: "${query}"

Imoveis disponiveis:
${JSON.stringify(propertySummary, null, 2)}

Analisa o pedido e retorna um JSON com:
- "message": Uma resposta amigavel e profissional em portugues (max 2 frases) sobre os resultados
- "propertyIds": Array dos IDs dos imoveis mais relevantes (max 6), ordenados por relevancia
- "suggestions": Array de 2 sugestoes curtas para refinar a pesquisa

Se nenhum imovel corresponder exatamente, sugere os mais proximos e explica na mensagem.
Responde APENAS com o JSON, sem markdown.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "Es um assistente imobiliario profissional. Responde sempre em portugues europeu. Retorna apenas JSON valido." },
          { role: "user", content: aiPrompt },
        ],
        temperature: 0.5,
        max_tokens: 500,
      });

      const responseText = completion.choices[0]?.message?.content || "";
      
      try {
        const cleanJson = responseText.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
        const aiResult = JSON.parse(cleanJson);
        
        return res.json({
          message: aiResult.message || "Aqui estao os imoveis que encontrei para si.",
          properties: aiResult.propertyIds || [],
          suggestions: aiResult.suggestions || [],
        });
      } catch {
        return res.json({
          message: "Encontrei algumas opcoes que podem interessar.",
          properties: allProperties.slice(0, 6).map(p => p.id),
          suggestions: ["Quer especificar o tipo de imovel?", "Indique o seu orcamento maximo."],
        });
      }
    } catch (error) {
      console.error("AI search error:", error);
      res.status(500).json({ message: "Erro na pesquisa. Tente novamente." });
    }
  });

  app.get("/api/properties/featured", async (req, res) => {
    try {
      const properties = await storage.getFeaturedProperties();
      res.json(dailyShuffle(properties));
    } catch (error) {
      console.error("Error fetching featured properties:", error);
      res.status(500).json({ message: "Failed to fetch featured properties" });
    }
  });

  app.get("/api/properties/auction", async (req, res) => {
    try {
      const auctions = await storage.getAuctions();
      res.json(dailyShuffle(auctions));
    } catch (error) {
      console.error("Error fetching auction properties:", error);
      res.status(500).json({ message: "Failed to fetch auction properties" });
    }
  });

  app.post("/api/properties/:id/bid", async (req, res) => {
    try {
      const { id } = req.params;
      const { name, phone, bidAmount } = req.body;

      if (!name || !phone || !bidAmount) {
        return res.status(400).json({ message: "Nome, telefone e valor da licitacao sao obrigatorios" });
      }

      const property = await storage.getProperty(id);
      if (!property) {
        return res.status(404).json({ message: "Imovel nao encontrado" });
      }

      if (property.auctionEndDate && new Date(property.auctionEndDate) < new Date()) {
        return res.status(400).json({ message: "Este leilao ja terminou. Nao e possivel licitar." });
      }

      const amount = Number(bidAmount);
      if (isNaN(amount) || amount <= 0) {
        return res.status(400).json({ message: "Valor da licitacao invalido" });
      }

      const freshProperty = await storage.getProperty(id);
      const currentBid = freshProperty?.auctionCurrentBid || 0;
      const minimumBid = property.auctionMinimumPrice || Math.round(property.price * 0.85);
      const minIncrement = Math.max(Math.round(currentBid * 0.01), 100);

      if (currentBid > 0 && amount <= currentBid) {
        return res.status(400).json({
          message: `A licitacao deve ser superior ao lance atual de ${currentBid.toLocaleString("pt-PT")} EUR`,
          currentBid,
        });
      }

      if (currentBid > 0 && amount < currentBid + minIncrement) {
        return res.status(400).json({
          message: `Incremento minimo de ${minIncrement.toLocaleString("pt-PT")} EUR. Valor minimo: ${(currentBid + minIncrement).toLocaleString("pt-PT")} EUR`,
          minimumNextBid: currentBid + minIncrement,
        });
      }

      if (amount < minimumBid) {
        return res.status(400).json({
          message: `A licitacao minima e de ${minimumBid.toLocaleString("pt-PT")} EUR`,
          minimumBid,
        });
      }

      const bid = await storage.createBid({
        propertyId: id,
        name,
        phone,
        bidAmount: amount,
        status: "active",
      });

      await storage.updateProperty(id, { auctionCurrentBid: amount });

      res.json({ success: true, bid: { id: bid.id, bidAmount: bid.bidAmount, createdAt: bid.createdAt }, newCurrentBid: amount });
    } catch (error) {
      console.error("Error placing bid:", error);
      res.status(500).json({ message: "Erro ao processar licitacao" });
    }
  });

  app.get("/api/properties/:id/bids", async (req, res) => {
    try {
      const bidsList = await storage.getBidsByProperty(req.params.id);
      const redacted = bidsList.map((b) => ({
        id: b.id,
        bidAmount: b.bidAmount,
        name: b.name ? b.name.charAt(0) + "***" : "Anonimo",
        createdAt: b.createdAt,
      }));
      res.json(redacted);
    } catch (error) {
      console.error("Error fetching bids:", error);
      res.status(500).json({ message: "Erro ao carregar licitacoes" });
    }
  });

  app.get("/api/properties/:id", async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property) {
        return res.status(404).json({ message: "Property not found" });
      }

      await storage.incrementPropertyViews(req.params.id);

      res.json(property);
    } catch (error) {
      console.error("Error fetching property:", error);
      res.status(500).json({ message: "Failed to fetch property" });
    }
  });

  app.post("/api/properties", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertPropertySchema.parse(req.body);

      if (
        Array.isArray(validatedData.images) &&
        validatedData.images.length > 30
      ) {
        return res.status(400).json({
          message:
            "Limite de 30 fotos excedido. O imóvel tem " +
            validatedData.images.length +
            " fotos.",
        });
      }

      const property = await storage.createProperty(validatedData);

      try {
        const { postPropertyToMarketplace } = await import("./auto-reminder-service");
        await postPropertyToMarketplace(property);
        console.log(`[Auto] Imovel "${property.title}" publicado no marketplace automaticamente`);
      } catch (autoErr) {
        console.error("[Auto] Erro ao publicar no marketplace:", autoErr);
      }

      try {
        const { autoNotifyMatchingBuyers } = await import("./auto-notify");
        await autoNotifyMatchingBuyers(property);
      } catch (notifyErr) {
        console.error("[Auto] Erro na notificacao automatica:", notifyErr);
      }

      try {
        const { publishPropertyToFacebookNow } = await import("./social-auto-post");
        publishPropertyToFacebookNow(property).catch(e => console.error("[Auto] Erro Facebook:", e));
      } catch {}

      res.status(201).json(property);
    } catch (error) {
      console.error("Error creating property:", error);
      res.status(400).json({ message: "Failed to create property" });
    }
  });

  app.patch("/api/properties/:id", isAuthenticated, async (req, res) => {
    try {
      const currentProperty = await storage.getProperty(req.params.id);
      if (!currentProperty) {
        return res.status(404).json({ message: "Property not found" });
      }

      const currentImageCount = Array.isArray(currentProperty.images)
        ? currentProperty.images.length
        : 0;

      if (req.body.images) {
        const newImageCount = Array.isArray(req.body.images)
          ? req.body.images.length
          : 0;

        if (newImageCount > 30) {
          return res.status(400).json({
            message:
              "Limite de 30 fotos excedido. O imóvel teria " +
              newImageCount +
              " fotos.",
          });
        }
      } else {
        if (currentImageCount > 30) {
          return res.status(400).json({
            message:
              "Este imóvel tem " +
              currentImageCount +
              " fotos. Reduza para 30 ou menos antes de fazer outras alterações.",
          });
        }
      }

      const { id, createdAt, updatedAt, createdBy, ...updateData } = req.body;
      const property = await storage.updateProperty(req.params.id, updateData);
      res.json(property);
    } catch (error: any) {
      console.error("Error updating property:", error);
      const message = error?.message || "Failed to update property";
      res.status(500).json({ message });
    }
  });

  app.delete("/api/properties/:id", isAuthenticated, async (req, res) => {
    try {
      await storage.deleteProperty(req.params.id);
      res.json({ message: "Property deleted successfully" });
    } catch (error) {
      console.error("Error deleting property:", error);
      res.status(500).json({ message: "Failed to delete property" });
    }
  });

  app.post("/api/admin/login", async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res
          .status(400)
          .json({ message: "Email and password are required" });
      }

      const adminUser = await storage.getAdminUserByEmail(email);

      if (!adminUser) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const passwordMatch = await bcrypt.compare(
        password,
        adminUser.passwordHash,
      );

      if (!passwordMatch) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      req.session.adminId = adminUser.id;
      res.json({
        id: adminUser.id,
        email: adminUser.email,
        message: "Login successful",
      });
    } catch (error) {
      console.error("Error logging in:", error);
      res.status(500).json({ message: "Failed to log in" });
    }
  });

  app.post("/api/admin/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "Failed to log out" });
      }
      res.json({ message: "Logout successful" });
    });
  });

  // ============================================================
  // FRANCHISEE PORTAL AUTH + ROUTES
  // ============================================================
  const isFranchiseeAuthenticated = (req: Request, res: Response, next: NextFunction) => {
    if (req.session.franchiseeId) return next();
    res.status(401).json({ message: "Não autenticado como franqueado" });
  };

  app.post("/api/franqueado/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ message: "Email e password obrigatórios" });
      }
      const allFranchises = await storage.getAllFranchises();
      const franchise = allFranchises.find(f =>
        f.franchiseeEmail?.toLowerCase() === email.toLowerCase() && f.loginPasswordHash
      );
      if (!franchise || !franchise.loginPasswordHash) {
        return res.status(401).json({ message: "Credenciais inválidas" });
      }
      const match = await bcrypt.compare(password, franchise.loginPasswordHash);
      if (!match) {
        return res.status(401).json({ message: "Credenciais inválidas" });
      }
      req.session.franchiseeId = franchise.id;
      res.json({ franchise });
    } catch (error) {
      console.error("[Franqueado] Login error:", error);
      res.status(500).json({ message: "Erro ao autenticar" });
    }
  });

  app.post("/api/franqueado/logout", (req, res) => {
    req.session.franchiseeId = undefined;
    res.json({ message: "Sessão encerrada" });
  });

  app.get("/api/franqueado/me", isFranchiseeAuthenticated, async (req, res) => {
    try {
      const franchise = await storage.getFranchise(req.session.franchiseeId!);
      if (!franchise) return res.status(404).json({ message: "Franquia não encontrada" });
      const { loginPasswordHash: _, ...safe } = franchise;
      res.json(safe);
    } catch (error) {
      res.status(500).json({ message: "Erro ao obter franquia" });
    }
  });

  app.get("/api/franqueado/properties", isFranchiseeAuthenticated, async (req, res) => {
    try {
      const props = await storage.getPropertiesByFranchise(req.session.franchiseeId!);
      res.json(props);
    } catch (error) {
      res.status(500).json({ message: "Erro ao listar imóveis" });
    }
  });

  app.post("/api/franqueado/properties", isFranchiseeAuthenticated, async (req, res) => {
    try {
      const franchiseId = req.session.franchiseeId!;
      const property = await storage.createProperty({ ...req.body, franchiseId });
      res.json(property);
    } catch (error) {
      res.status(500).json({ message: "Erro ao criar imóvel" });
    }
  });

  app.patch("/api/franqueado/properties/:id", isFranchiseeAuthenticated, async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property || property.franchiseId !== req.session.franchiseeId) {
        return res.status(403).json({ message: "Sem permissão" });
      }
      const updated = await storage.updateProperty(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Erro ao atualizar imóvel" });
    }
  });

  app.delete("/api/franqueado/properties/:id", isFranchiseeAuthenticated, async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property || property.franchiseId !== req.session.franchiseeId) {
        return res.status(403).json({ message: "Sem permissão" });
      }
      await storage.deleteProperty(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Erro ao eliminar imóvel" });
    }
  });

  app.get("/api/franqueado/leads", isFranchiseeAuthenticated, async (req, res) => {
    try {
      const leads = await storage.getAllLeads();
      const props = await storage.getPropertiesByFranchise(req.session.franchiseeId!);
      const propIds = new Set(props.map(p => p.id));
      const filtered = leads.filter(l => l.propertyId && propIds.has(l.propertyId));
      res.json(filtered);
    } catch (error) {
      res.status(500).json({ message: "Erro ao listar leads" });
    }
  });

  app.get("/api/franqueado/metrics", isFranchiseeAuthenticated, async (req, res) => {
    try {
      const props = await storage.getPropertiesByFranchise(req.session.franchiseeId!);
      const leads = await storage.getAllLeads();
      const propIds = new Set(props.map(p => p.id));
      const myLeads = leads.filter(l => l.propertyId && propIds.has(l.propertyId));
      res.json({
        totalProperties: props.length,
        availableProperties: props.filter(p => p.status === "available").length,
        soldProperties: props.filter(p => p.status === "sold").length,
        totalLeads: myLeads.length,
        newLeadsThisMonth: myLeads.filter(l => {
          const d = l.createdAt ? new Date(l.createdAt) : null;
          if (!d) return false;
          const now = new Date();
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }).length,
      });
    } catch (error) {
      res.status(500).json({ message: "Erro ao obter métricas" });
    }
  });

  // Feature 1: Upload de fotos direto para o franqueado
  app.post("/api/franqueado/upload-url", isFranchiseeAuthenticated, async (req, res) => {
    try {
      const privateDir = objectStorageService.getPrivateObjectDir();
      if (!privateDir) {
        return res.status(503).json({ message: "Object storage não configurado" });
      }
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectUrl = new URL(uploadURL);
      const bucketPath = objectUrl.pathname;
      const propertyImagesIndex = bucketPath.indexOf("/property_images/");
      if (propertyImagesIndex === -1) {
        return res.status(500).json({ message: "Estrutura de URL inválida" });
      }
      const fileId = bucketPath.substring(propertyImagesIndex + "/property_images/".length);
      const objectPath = `/objects/property_images/${fileId}`;
      res.json({ uploadURL, objectPath });
    } catch (error) {
      res.status(500).json({ message: "Erro ao gerar URL de upload" });
    }
  });

  // Feature 4: Agenda de visitas do franqueado
  app.get("/api/franqueado/appointments", isFranchiseeAuthenticated, async (req, res) => {
    try {
      const props = await storage.getPropertiesByFranchise(req.session.franchiseeId!);
      const propIds = new Set(props.map(p => p.id));
      const allAppointments = await storage.getAllAppointments();
      const filtered = allAppointments.filter(a => a.propertyId && propIds.has(a.propertyId));
      res.json(filtered);
    } catch (error) {
      res.status(500).json({ message: "Erro ao obter agenda" });
    }
  });

  // Feature 2: Notificações em tempo real (polling - novos leads)
  app.get("/api/franqueado/notifications", isFranchiseeAuthenticated, async (req, res) => {
    try {
      const props = await storage.getPropertiesByFranchise(req.session.franchiseeId!);
      const propIds = new Set(props.map(p => p.id));
      const leads = await storage.getAllLeads();
      const newLeads = leads.filter(l =>
        l.propertyId && propIds.has(l.propertyId) && l.status === "new"
      );
      res.json({ count: newLeads.length, leads: newLeads });
    } catch (error) {
      res.status(500).json({ message: "Erro ao obter notificações" });
    }
  });

  // Feature 6: Relatório mensal por franquia
  app.get("/api/admin/franchises/:id/monthly-report", isAdminAuthenticated, async (req, res) => {
    try {
      const franchise = await storage.getFranchise(req.params.id);
      if (!franchise) return res.status(404).json({ message: "Não encontrada" });
      const props = await storage.getPropertiesByFranchise(req.params.id);
      const leads = await storage.getAllLeads();
      const propIds = new Set(props.map(p => p.id));
      const now = new Date();
      const monthLeads = leads.filter(l => {
        if (!l.propertyId || !propIds.has(l.propertyId)) return false;
        const d = l.createdAt ? new Date(l.createdAt) : null;
        return d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });
      const sold = props.filter(p => p.status === "sold").length;
      const sym = franchise.currency === "BRL" ? "R$" : "€";
      const totalValue = props
        .filter(p => p.status === "available")
        .reduce((s, p) => s + p.price, 0);
      const month = now.toLocaleString("pt-PT", { month: "long", year: "numeric" });
      const waText = encodeURIComponent(
        `📊 Relatório Imobit — ${month}\n\n` +
        `🏠 Franquia: ${franchise.name}\n` +
        `📦 Imóveis ativos: ${props.filter(p => p.status === "available").length}\n` +
        `✅ Vendas/Arrendamentos: ${sold}\n` +
        `🎯 Leads este mês: ${monthLeads.length}\n` +
        `💰 Portfolio ativo: ${sym} ${totalValue.toLocaleString()}\n\n` +
        `Portal: https://imobit.pt/franqueado`
      );
      const waLink = `https://wa.me/${franchise.phone || "351910603386"}?text=${waText}`;
      res.json({ franchise, stats: { available: props.filter(p => p.status === "available").length, sold, monthLeads: monthLeads.length, totalValue }, waLink });
    } catch (error) {
      res.status(500).json({ message: "Erro ao gerar relatório" });
    }
  });

  // Feature 5: Ranking da rede
  app.get("/api/admin/franchises/ranking", isAdminAuthenticated, async (req, res) => {
    try {
      const allFranchises = await storage.getAllFranchises();
      const allProps = await storage.getAllProperties();
      const allLeads = await storage.getAllLeads();
      const ranking = allFranchises.map(f => {
        const props = allProps.filter(p => p.franchiseId === f.id);
        const propIds = new Set(props.map(p => p.id));
        const leads = allLeads.filter(l => l.propertyId && propIds.has(l.propertyId));
        const sold = props.filter(p => p.status === "sold").length;
        return { franchise: f, totalProperties: props.length, totalLeads: leads.length, sold };
      }).sort((a, b) => b.totalProperties - a.totalProperties);
      res.json(ranking);
    } catch (error) {
      res.status(500).json({ message: "Erro ao obter ranking" });
    }
  });

  // Admin: define credentials for a franchisee
  app.post("/api/admin/franchises/:id/credentials", isAdminAuthenticated, async (req, res) => {
    try {
      const { password } = req.body;
      if (!password || password.length < 6) {
        return res.status(400).json({ message: "Password mínimo 6 caracteres" });
      }
      const hash = await bcrypt.hash(password, 10);
      const updated = await storage.updateFranchise(req.params.id, { loginPasswordHash: hash });
      const { loginPasswordHash: _, ...safe } = updated;
      res.json(safe);
    } catch (error) {
      res.status(500).json({ message: "Erro ao definir credenciais" });
    }
  });

  app.post("/api/admin/seed", async (req, res) => {
    try {
      const seedToken = req.headers["x-seed-token"] || req.body.seedToken;
      const expectedToken = process.env.SEED_TOKEN;

      if (!expectedToken) {
        return res.status(500).json({
          message:
            "Seed endpoint not configured. SEED_TOKEN environment variable is required.",
        });
      }

      if (seedToken !== expectedToken) {
        return res.status(401).json({
          message: "Unauthorized. Invalid seed token.",
        });
      }

      const existingAdmin = await storage.getAdminUserByEmail(
        "caiqueimobit@gmail.com",
      );

      if (existingAdmin) {
        return res.status(400).json({
          message:
            "Database already initialized. This endpoint can only be used once on an empty database.",
          alreadySeeded: true,
        });
      }

      const passwordHash = await bcrypt.hash("Cmax7384@", 10);
      const adminUser = await storage.createAdminUser({
        email: "caiqueimobit@gmail.com",
        passwordHash,
      });

      const featuredProperties = [
        {
          title: "Apartamento Moderno no Centro",
          description:
            "Lindo apartamento totalmente reformado com vista panorâmica da cidade. Acabamento de primeira linha, próximo a shoppings, restaurantes e transporte público.",
          price: 450000,
          location: "Centro, São Paulo",
          address: "Rua Augusta, 1500",
          city: "São Paulo",
          state: "SP",
          zipCode: "01305-100",
          bedrooms: 2,
          bathrooms: 2,
          area: 85,
          type: "sale",
          propertyType: "apartment",
          status: "available",
          images: [
            "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800",
            "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800",
            "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800",
          ],
          features: [
            "Ar condicionado",
            "Armários embutidos",
            "Sacada",
            "Piscina",
            "Academia",
            "Portaria 24h",
          ],
          featured: true,
        },
        {
          title: "Casa Espaçosa em Condomínio Fechado",
          description:
            "Casa ampla com 3 suítes, área gourmet e piscina privativa. Condomínio com segurança 24h, playground e quadra de esportes. Ideal para famílias.",
          price: 850000,
          location: "Alphaville, Barueri",
          address: "Alameda dos Jacarandás, 250",
          city: "Barueri",
          state: "SP",
          zipCode: "06454-000",
          bedrooms: 3,
          bathrooms: 4,
          area: 250,
          type: "sale",
          propertyType: "house",
          status: "available",
          images: [
            "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=800",
            "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800",
            "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800",
          ],
          features: [
            "Piscina",
            "Área gourmet",
            "Jardim",
            "Garagem 4 vagas",
            "Churrasqueira",
            "Lareira",
          ],
          featured: true,
        },
        {
          title: "Cobertura Duplex com Vista Mar",
          description:
            "Cobertura exclusiva com terraço panorâmico e vista deslumbrante para o mar. 4 suítes, home theater, sauna e jacuzzi. O máximo em luxo e conforto.",
          price: 1500000,
          location: "Praia Grande, Santos",
          address: "Avenida Atlântica, 2000",
          city: "Santos",
          state: "SP",
          zipCode: "11010-100",
          bedrooms: 4,
          bathrooms: 5,
          area: 350,
          type: "sale",
          propertyType: "apartment",
          status: "available",
          images: [
            "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800",
            "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800",
            "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=800",
          ],
          features: [
            "Vista mar",
            "Terraço",
            "Jacuzzi",
            "Sauna",
            "Home theater",
            "Elevador privativo",
          ],
          featured: true,
        },
      ];

      for (const propertyData of featuredProperties) {
        await storage.createProperty(propertyData);
      }

      res.json({
        message: "Database seeded successfully",
        adminCreated: true,
        propertiesCreated: featuredProperties.length,
        adminEmail: adminUser.email,
      });
    } catch (error) {
      console.error("Error seeding database:", error);
      res.status(500).json({ message: "Failed to seed database" });
    }
  });

  app.get("/api/admin/me", isAdminAuthenticated, async (req, res) => {
    try {
      const adminId = req.session.adminId;
      if (!adminId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const adminUser = await storage.getAdminUserById(adminId);
      if (!adminUser) {
        return res.status(404).json({ message: "Admin not found" });
      }
      res.json({
        id: adminUser.id,
        email: adminUser.email,
      });
    } catch (error) {
      console.error("Error fetching admin user:", error);
      res.status(500).json({ message: "Failed to fetch admin user" });
    }
  });

  app.get("/api/admin/properties", isAdminAuthenticated, async (req, res) => {
    try {
      const properties = await storage.getAllProperties();
      res.json(properties);
    } catch (error) {
      console.error("Error fetching properties:", error);
      res.status(500).json({ message: "Failed to fetch properties" });
    }
  });

  // Get single property by ID (for auctions)
  app.get(
    "/api/admin/properties/:id",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const property = await storage.getProperty(req.params.id);
        if (!property) {
          return res.status(404).json({ message: "Imóvel não existe" });
        }
        res.json(property);
      } catch (error) {
        console.error("Error fetching property:", error);
        res.status(500).json({ message: "Erro ao buscar imóvel" });
      }
    },
  );

  app.get("/api/admin/appointments", isAdminAuthenticated, async (req, res) => {
    try {
      const appointmentsWithDetails =
        await storage.getAppointmentsWithDetails();
      res.json(appointmentsWithDetails);
    } catch (error) {
      console.error("Error fetching appointments:", error);
      res.status(500).json({ message: "Failed to fetch appointments" });
    }
  });

  app.get("/api/admin/analytics", isAdminAuthenticated, async (req, res) => {
    try {
      const startDate = req.query.startDate
        ? new Date(req.query.startDate as string)
        : undefined;
      const endDate = req.query.endDate
        ? new Date(req.query.endDate as string)
        : undefined;

      const analytics = await storage.getAnalytics(startDate, endDate);
      res.json(analytics);
    } catch (error) {
      console.error("Error fetching analytics:", error);
      res.status(500).json({ message: "Failed to fetch analytics" });
    }
  });

  app.patch(
    "/api/admin/appointments/:id",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const allowedFields = {
          status: req.body.status,
          notes: req.body.notes,
        };
        const updateData = Object.fromEntries(
          Object.entries(allowedFields).filter(
            ([_, v]) => v !== undefined && v !== null,
          ),
        );

        if (
          updateData.status &&
          !["scheduled", "confirmed", "completed", "cancelled"].includes(
            updateData.status,
          )
        ) {
          return res.status(400).json({ message: "Invalid status value" });
        }

        if (updateData.notes && typeof updateData.notes !== "string") {
          return res.status(400).json({ message: "Notes must be a string" });
        }

        const appointment = await storage.updateAppointment(
          req.params.id,
          updateData,
        );
        res.json(appointment);
      } catch (error) {
        console.error("Error updating appointment:", error);
        res.status(500).json({ message: "Failed to update appointment" });
      }
    },
  );

  app.post("/api/admin/properties", isAdminAuthenticated, async (req, res) => {
    try {
      const validatedData = insertPropertySchema.parse(req.body);

      if (
        Array.isArray(validatedData.images) &&
        validatedData.images.length > 30
      ) {
        return res.status(400).json({
          message:
            "Limite de 30 fotos excedido. O imóvel tem " +
            validatedData.images.length +
            " fotos.",
        });
      }

      const property = await storage.createProperty(validatedData);

      try {
        const { postPropertyToMarketplace } = await import("./auto-reminder-service");
        await postPropertyToMarketplace(property);
        console.log(`[Auto] Admin: Imovel "${property.title}" publicado no marketplace`);
      } catch (autoErr) {
        console.error("[Auto] Erro ao publicar no marketplace:", autoErr);
      }

      try {
        const { autoNotifyMatchingBuyers } = await import("./auto-notify");
        await autoNotifyMatchingBuyers(property);
      } catch (notifyErr) {
        console.error("[Auto] Erro na notificacao automatica:", notifyErr);
      }

      try {
        const { publishPropertyToFacebookNow } = await import("./social-auto-post");
        publishPropertyToFacebookNow(property).catch(e => console.error("[Auto] Erro Facebook:", e));
      } catch {}

      res.status(201).json(property);
    } catch (error) {
      console.error("Error creating property:", error);
      res.status(400).json({ message: "Failed to create property" });
    }
  });

  app.patch(
    "/api/admin/properties/:id",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const currentProperty = await storage.getProperty(req.params.id);
        if (!currentProperty) {
          return res.status(404).json({ message: "Property not found" });
        }

        const currentImageCount = Array.isArray(currentProperty.images)
          ? currentProperty.images.length
          : 0;

        if (req.body.images) {
          const newImageCount = Array.isArray(req.body.images)
            ? req.body.images.length
            : 0;

          if (newImageCount > 30) {
            return res.status(400).json({
              message:
                "Limite de 30 fotos excedido. O imóvel teria " +
                newImageCount +
                " fotos.",
            });
          }
        } else {
          if (currentImageCount > 30) {
            return res.status(400).json({
              message:
                "Este imóvel tem " +
                currentImageCount +
                " fotos. Reduza para 30 ou menos antes de fazer outras alterações.",
            });
          }
        }

        const { id, createdAt, updatedAt, createdBy, ...updateData } = req.body;
        const property = await storage.updateProperty(req.params.id, updateData);
        res.json(property);
      } catch (error: any) {
        console.error("Error updating property:", error);
        const message = error?.message || "Failed to update property";
        res.status(500).json({ message });
      }
    },
  );

  app.delete(
    "/api/admin/properties/:id",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        await storage.deleteProperty(req.params.id);
        res.json({ message: "Property deleted successfully" });
      } catch (error) {
        console.error("Error deleting property:", error);
        res.status(500).json({ message: "Failed to delete property" });
      }
    },
  );

  // DEPRECATED: Legacy image upload route
  // Images are now uploaded directly to Object Storage from the frontend
  // This endpoint is no longer used
  /*
  app.post("/api/admin/uploads", isAdminAuthenticated, upload.array("images", 30), (req, res) => {
    try {
      if (!req.files || !Array.isArray(req.files)) {
        return res.status(400).json({ message: "No files uploaded" });
      }

      const imageUrls = req.files.map((file) => {
        return `/attached_assets/property_images/${file.filename}`;
      });

      res.json({ images: imageUrls });
    } catch (error) {
      console.error("Error uploading images:", error);
      res.status(500).json({ message: "Failed to upload images" });
    }
  });
  */

  app.post(
    "/api/admin/upload-video",
    isAdminAuthenticated,
    uploadVideo.single("video"),
    (req, res) => {
      try {
        if (!req.file) {
          return res.status(400).json({ message: "No video file uploaded" });
        }

        const videoUrl = `/attached_assets/property_videos/${req.file.filename}`;
        res.json({ videoUrl });
      } catch (error) {
        console.error("Error uploading video:", error);
        res.status(500).json({ message: "Failed to upload video" });
      }
    },
  );

  app.post(
    "/api/admin/video-from-url",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const { url } = req.body;
        if (!url || typeof url !== "string") {
          return res.status(400).json({ message: "URL é obrigatório" });
        }

        const parsedUrl = new URL(url);
        const allowedProtocols = ["http:", "https:"];
        if (!allowedProtocols.includes(parsedUrl.protocol)) {
          return res.status(400).json({ message: "Protocolo de URL não permitido" });
        }

        const blockedHosts = ["localhost", "127.0.0.1", "0.0.0.0", "::1"];
        if (blockedHosts.includes(parsedUrl.hostname)) {
          return res.status(400).json({ message: "Host não permitido" });
        }

        const pathPart = parsedUrl.pathname.split("/").pop() || "video";
        const ext = path.extname(pathPart) || ".mp4";
        const allowedExts = [".mp4", ".mov", ".avi", ".webm", ".mkv", ".m4v"];
        if (!allowedExts.includes(ext.toLowerCase())) {
          return res.status(400).json({ message: "Extensão de vídeo não suportada. Use: MP4, MOV, AVI, WebM, MKV" });
        }

        const filename = `video_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`;
        const filePath = path.join(videoUploadDir, filename);

        const response = await fetch(url, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; Imobit/1.0)" },
        });

        if (!response.ok) {
          return res.status(400).json({ message: `Não foi possível descarregar o vídeo: HTTP ${response.status}` });
        }

        const contentType = response.headers.get("content-type") || "";
        if (!contentType.startsWith("video/") && !contentType.includes("octet-stream") && !contentType.includes("mp4")) {
          return res.status(400).json({ message: "O URL não aponta para um ficheiro de vídeo válido" });
        }

        const contentLength = parseInt(response.headers.get("content-length") || "0", 10);
        const maxSize = 200 * 1024 * 1024;
        if (contentLength > maxSize) {
          return res.status(400).json({ message: "Vídeo demasiado grande. Máximo 200MB." });
        }

        const fileStream = fs.createWriteStream(filePath);
        let downloaded = 0;

        await new Promise<void>((resolve, reject) => {
          if (!response.body) return reject(new Error("No response body"));
          const reader = response.body as unknown as NodeJS.ReadableStream;
          reader.on("data", (chunk: Buffer) => {
            downloaded += chunk.length;
            if (downloaded > maxSize) {
              fileStream.destroy();
              fs.unlink(filePath, () => {});
              reject(new Error("Vídeo demasiado grande. Máximo 200MB."));
              return;
            }
            fileStream.write(chunk);
          });
          reader.on("end", () => { fileStream.end(); resolve(); });
          reader.on("error", reject);
          fileStream.on("error", reject);
        });

        const videoUrl = `/attached_assets/property_videos/${filename}`;
        res.json({ videoUrl, filename });
      } catch (error: any) {
        console.error("Error downloading video from URL:", error);
        if (fs) {
          const filename = (error as any)?.filename;
          if (filename) fs.unlink(path.join(videoUploadDir, filename), () => {});
        }
        res.status(500).json({ message: error?.message || "Erro ao descarregar vídeo" });
      }
    }
  );

  app.post(
    "/api/admin/properties/describe",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        if (!openai) {
          return res.status(503).json({
            message:
              "AI integration not configured. Please set up OpenAI integration.",
          });
        }

        const { title, bedrooms, bathrooms, area, propertyType, features } =
          req.body;

        const prompt = `Você é um especialista em descrições imobiliárias para o mercado português, especializado na Margem Sul, Setúbal, Portugal. 

Gere uma descrição atraente e profissional para o seguinte imóvel:

Tipo: ${propertyType}
Quartos: ${bedrooms}
Casas de banho: ${bathrooms}
Área: ${area}m²
Características: ${features?.join(", ") || "Não especificado"}

A descrição deve:
- Ter entre 100-150 palavras
- Destacar os pontos fortes do imóvel
- Usar linguagem persuasiva mas natural em português europeu
- Mencionar o contexto da Margem Sul, Setúbal quando relevante
- Ser clara e objetiva

Retorne apenas a descrição, sem título ou formatação extra.`;

        const completion = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content:
                "Você é um redator especializado em descrições imobiliárias para o mercado português.",
            },
            { role: "user", content: prompt },
          ],
          temperature: 0.7,
          max_tokens: 300,
        });

        const description = completion.choices[0]?.message?.content || "";
        res.json({ description });
      } catch (error) {
        console.error("Error generating description:", error);
        res.status(500).json({ message: "Failed to generate description" });
      }
    },
  );

  app.post(
    "/api/object-storage/upload-url",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const privateDir = objectStorageService.getPrivateObjectDir();
        if (!privateDir) {
          return res.status(503).json({
            message:
              "Object storage not configured. Please set up Object Storage in Replit.",
          });
        }

        const uploadURL = await objectStorageService.getObjectEntityUploadURL();

        const objectUrl = new URL(uploadURL);
        const bucketPath = objectUrl.pathname;
        const propertyImagesIndex = bucketPath.indexOf("/property_images/");

        if (propertyImagesIndex === -1) {
          console.error("Invalid upload URL structure:", uploadURL);
          return res
            .status(500)
            .json({ message: "Invalid upload URL structure" });
        }

        const fileId = bucketPath.substring(
          propertyImagesIndex + "/property_images/".length,
        );
        const objectPath = `/objects/property_images/${fileId}`;

        res.json({ uploadURL, objectPath });
      } catch (error) {
        console.error("Error generating upload URL:", error);
        res.status(500).json({ message: "Failed to generate upload URL" });
      }
    },
  );

  app.get("/objects/*", async (req, res) => {
    const wildcardPath = (req.params as any)[0] as string;
    const objectPath = `/objects/${wildcardPath}`;

    try {
      const objectFile =
        await objectStorageService.getObjectEntityFile(objectPath);

      const canAccess = await objectStorageService.canAccessObjectEntity({
        userId: undefined,
        objectFile,
        requestedPermission: ObjectPermission.READ,
      });

      if (!canAccess) {
        return res.status(403).json({ message: "Access denied" });
      }

      await objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        return res.status(404).json({ message: "Object not found" });
      }
      console.error("Error downloading object:", error);
      res.status(500).json({ message: "Failed to download object" });
    }
  });

  // AI Tips & Growth Suggestions Endpoints
  app.get("/api/ai/tips", isAdminAuthenticated, async (req, res) => {
    try {
      const tips = await storage.getAllAiTips();
      console.log("✅ Fetched", tips.length, "tips");
      res.json(tips || []);
    } catch (error) {
      console.error("❌ Error fetching AI tips:", error);
      res.status(500).json({ message: "Failed to fetch tips" });
    }
  });

  app.get("/api/ai/chats", isAdminAuthenticated, async (req, res) => {
    try {
      const chats = await storage.getAllAiChats();
      console.log("✅ Fetched", chats.length, "chats");
      res.json(chats || []);
    } catch (error) {
      console.error("❌ Error fetching AI chats:", error);
      res.status(500).json({ message: "Failed to fetch chats" });
    }
  });

  app.post("/api/ai/tips/generate", isAdminAuthenticated, async (req, res) => {
    try {
      if (!openai) {
        console.error("❌ OpenAI not configured in tips endpoint");
        return res.status(400).json({
          message:
            "OpenAI não configurado. Por favor, ative a integração OpenAI no painel Replit.",
        });
      }

      const leads = await storage.getAllLeads();
      const properties = await storage.getAllProperties();
      const appointments = await storage.getAllAppointments();

      const stats = {
        totalLeads: leads.length,
        convertedLeads: leads.filter((l) => l.status === "converted").length,
        totalProperties: properties.length,
        avgPropertyViews:
          properties.reduce((sum, p) => sum + p.views, 0) / properties.length ||
          0,
        appointments: appointments.length,
      };

      const prompt = `Você é um assistente de crescimento para uma imobiliária (Imobit LeadFlow) no mercado português de Setúbal. 
      
Baseado nesses dados:
- Total de Leads: ${stats.totalLeads}
- Leads Convertidos: ${stats.convertedLeads} (${stats.totalLeads > 0 ? Math.round((stats.convertedLeads / stats.totalLeads) * 100) : 0}%)
- Total de Imóveis: ${stats.totalProperties}
- Visualizações Médias: ${stats.avgPropertyViews.toFixed(0)}
- Agendamentos: ${stats.appointments}

Gere 3 dicas de crescimento ESPECÍFICAS e PRÁTICAS para esta semana:
- Primeira dica deve ser sobre SEO/Google (título, descrição breve, como implementar)
- Segunda dica sobre redes sociais (Facebook/Instagram)
- Terceira dica sobre otimização de vendas/conversão

Formato: JSON com array de 3 objetos {title: string, content: string, category: string}`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
      });

      const responseText = completion.choices[0].message.content || "{}";
      const tipsMatch = responseText.match(/\[[\s\S]*\]/);

      if (!tipsMatch) {
        console.warn(
          "⚠️ Could not parse tips from response:",
          responseText.substring(0, 100),
        );
        return res.json({
          success: false,
          message: "Could not parse tips from AI response",
        });
      }

      const tips = JSON.parse(tipsMatch[0]);

      for (const tip of tips) {
        await storage.createAiTip({
          title: tip.title || "Sem título",
          content: tip.content || "Sem conteúdo",
          category: tip.category || "growth",
        });
      }

      console.log("✅ Generated", tips.length, "tips successfully");
      res.json({ success: true, tipsGenerated: tips.length, tips });
    } catch (error) {
      console.error("❌ Error generating AI tips:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Erro desconhecido";
      res
        .status(500)
        .json({ message: "Falha ao gerar dicas: " + errorMessage });
    }
  });

  app.post("/api/ai/chat", isAuthenticated, async (req, res) => {
    try {
      const { message, topic } = req.body;
      const userId = (req as any).user.claims.sub;

      if (!openai) {
        console.error("❌ OpenAI not configured in chat endpoint");
        return res.status(400).json({ message: "OpenAI não configurado" });
      }

      const systemPrompt = `Você é um assistente técnico da Imobit LeadFlow, uma plataforma de gestão imobiliária.
Responda com dicas práticas e sugestões técnicas para melhorar o aplicativo.
Tópico atual: ${topic}

Seja conciso, direto e prático. Se não souber, peça mais contexto.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message },
        ],
        temperature: 0.7,
        max_tokens: 500,
      });

      const aiResponse = completion.choices[0].message.content || "";

      await storage.createAiChat({
        userId,
        userMessage: message,
        aiResponse,
        topic,
      });

      console.log("✅ AI chat response generated for topic:", topic);
      res.json({ response: aiResponse });
    } catch (error) {
      console.error("❌ Error in AI chat:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Erro desconhecido";
      res
        .status(500)
        .json({ message: "Falha ao processar chat: " + errorMessage });
    }
  });

  app.post(
    "/api/ai/social-post/generate",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const { propertyId } = req.body;
        const property = await storage.getProperty(propertyId);

        if (!property) {
          console.error("❌ Property not found:", propertyId);
          return res.status(404).json({ message: "Imóvel não encontrado" });
        }

        if (!openai) {
          console.error("❌ OpenAI not configured in social post endpoint");
          return res.status(400).json({ message: "OpenAI não configurado" });
        }

        const prompt = `Crie 3 posts otimizados para redes sociais (Facebook, Instagram, WhatsApp) para este imóvel:

Título: ${property.title}
Preço: €${property.price}
Localização: ${property.city}
Tipo: ${property.propertyType}
Quartos: ${property.bedrooms}
Área: ${property.area}m²

Requisitos:
1. POST 1: Facebook (3-4 linhas, tom profissional)
2. POST 2: Instagram (hashtags relevantes para Portugal, mais casual)
3. POST 3: WhatsApp (chamada para ação direta)

Formato: JSON com array de 3 objetos {platform: string, content: string}`;

        const completion = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.8,
        });

        const responseText = completion.choices[0].message.content || "{}";
        const postsMatch = responseText.match(/\[[\s\S]*\]/);

        if (!postsMatch) {
          console.warn(
            "⚠️ Could not parse posts from response:",
            responseText.substring(0, 100),
          );
          return res.json({
            success: false,
            message: "Could not generate posts - invalid response format",
          });
        }

        const posts = JSON.parse(postsMatch[0]);
        console.log(
          "✅ Generated",
          posts.length,
          "social posts for property:",
          propertyId,
        );
        res.json({ posts, success: true });
      } catch (error) {
        console.error("❌ Error generating social post:", error);
        const errorMessage =
          error instanceof Error ? error.message : "Erro desconhecido";
        res
          .status(500)
          .json({ message: "Falha ao gerar posts: " + errorMessage });
      }
    },
  );

  app.delete(
    "/api/object-storage/delete",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const privateDir = objectStorageService.getPrivateObjectDir();
        if (!privateDir) {
          return res.status(503).json({
            message:
              "Object storage not configured. Please set up Object Storage in Replit.",
          });
        }

        const { objectPath } = req.body;
        if (!objectPath) {
          return res.status(400).json({ message: "Object path is required" });
        }

        await objectStorageService.deleteObjectEntity(objectPath);
        res.json({ success: true });
      } catch (error) {
        console.error("Error deleting object:", error);
        res.status(500).json({ message: "Failed to delete object" });
      }
    },
  );

  app.post(
    "/api/object-storage/set-acl",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const privateDir = objectStorageService.getPrivateObjectDir();
        if (!privateDir) {
          return res.status(503).json({
            message:
              "Object storage not configured. Please set up Object Storage in Replit.",
          });
        }

        const { objectPath, visibility } = req.body;
        if (!objectPath || !visibility) {
          return res
            .status(400)
            .json({ message: "Object path and visibility are required" });
        }

        const objectFile =
          await objectStorageService.getObjectEntityFile(objectPath);
        await setObjectAclPolicy(objectFile, {
          owner: req.session.adminId || "system",
          visibility: visibility as "public" | "private",
        });

        res.json({ success: true });
      } catch (error) {
        console.error("Error setting ACL:", error);
        res.status(500).json({ message: "Failed to set ACL" });
      }
    },
  );

  // ============= RapidAPI Integration Endpoints =============

  /**
   * Validate email address
   * POST /api/validate/email
   */
  app.post("/api/validate/email", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }

      const result = await rapidApiService.validateEmail(email);
      res.json({
        email,
        validation: result.email,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Email validation error:", error);
      res.status(500).json({ message: "Failed to validate email" });
    }
  });

  /**
   * Validate phone number
   * POST /api/validate/phone
   */
  app.post("/api/validate/phone", async (req, res) => {
    try {
      const { phone, countryCode } = req.body;
      if (!phone) {
        return res.status(400).json({ message: "Phone is required" });
      }

      const result = await rapidApiService.validatePhone(phone, countryCode);
      res.json({
        phone,
        validation: result.phone,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Phone validation error:", error);
      res.status(500).json({ message: "Failed to validate phone" });
    }
  });

  /**
   * Validate contact (email and/or phone)
   * POST /api/validate/contact
   */
  app.post("/api/validate/contact", async (req, res) => {
    try {
      const { email, phone } = req.body;
      if (!email && !phone) {
        return res.status(400).json({ message: "Email or phone is required" });
      }

      const result = await rapidApiService.getContactStatus(email, phone);
      res.json({
        email,
        phone,
        validation: result,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Contact validation error:", error);
      res.status(500).json({ message: "Failed to validate contact" });
    }
  });

  /**
   * Batch validate multiple contacts
   * POST /api/validate/batch
   */
  app.post("/api/validate/batch", async (req, res) => {
    try {
      const { emails, phones } = req.body;
      if (!emails && !phones) {
        return res
          .status(400)
          .json({ message: "Emails or phones array is required" });
      }

      const result = await rapidApiService.validateContacts(emails, phones);
      res.json({
        results: result,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Batch validation error:", error);
      res.status(500).json({ message: "Failed to validate contacts" });
    }
  });

  /**
   * Send WhatsApp message
   * POST /api/messages/whatsapp
   */
  app.post("/api/messages/whatsapp", async (req, res) => {
    try {
      const { phone, message } = req.body;
      if (!phone || !message) {
        return res
          .status(400)
          .json({ message: "Phone and message are required" });
      }

      const result = await rapidApiService.sendWhatsAppMessage({
        phone,
        message,
      });

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error("WhatsApp sending error:", error);
      res
        .status(500)
        .json({ success: false, message: "Failed to send message" });
    }
  });

  /**
   * Send SMS message
   * POST /api/messages/sms
   */
  app.post("/api/messages/sms", async (req, res) => {
    try {
      const { phone, message, countryCode } = req.body;
      if (!phone || !message) {
        return res
          .status(400)
          .json({ message: "Phone and message are required" });
      }

      const result = await rapidApiService.sendSMS({
        phone,
        message,
        countryCode,
      });

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error("SMS sending error:", error);
      res.status(500).json({ success: false, message: "Failed to send SMS" });
    }
  });

  // ============= Property Valuation Endpoints =============

  /**
   * Valuate a property using comparative market analysis
   * POST /api/property/valuation
   */
  app.post("/api/property/valuation", async (req, res) => {
    try {
      const {
        address,
        city,
        area,
        bedrooms,
        bathrooms,
        type,
        propertyType,
      }: ValuationRequest = req.body;

      if (
        !address ||
        !city ||
        !area ||
        bedrooms === undefined ||
        bathrooms === undefined ||
        !type
      ) {
        return res.status(400).json({
          message:
            "address, city, area, bedrooms, bathrooms, and type are required",
        });
      }

      const valuation = await ideallistaValuationService.valuateProperty({
        address,
        city,
        area,
        bedrooms,
        bathrooms,
        type,
        propertyType,
      });

      res.json(valuation);
    } catch (error) {
      console.error("Property valuation error:", error);
      res.status(500).json({
        message: "Failed to valuate property",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  /**
   * Market analysis for a city/region
   * POST /api/property/market-analysis
   */
  app.post("/api/property/market-analysis", async (req, res) => {
    try {
      const { city, propertyType } = req.body;

      if (!city) {
        return res.status(400).json({ message: "city is required" });
      }

      const marketAnalysis = await ideallistaValuationService.analyzeMarket(
        city,
        propertyType,
      );

      res.json(marketAnalysis);
    } catch (error) {
      console.error("Market analysis error:", error);
      res.status(500).json({
        message: "Failed to analyze market",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // ============= Private Listing Entry Endpoints =============

  /**
   * Submit a property from owner for evaluation
   * POST /api/property/private-entry
   */
  app.post("/api/property/private-entry", async (req, res) => {
    try {
      const propertyData: OwnerPropertyData = req.body;

      if (!propertyData.ownerName || !propertyData.ownerPhone) {
        return res.status(400).json({
          message: "ownerName and ownerPhone are required",
        });
      }

      const entry = await privateListingService.submitProperty(propertyData);

      res.status(201).json(entry);
    } catch (error) {
      console.error("Private entry submission error:", error);
      res.status(400).json({
        message: "Failed to submit property",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  /**
   * Detect opportunity in a property submission
   * POST /api/opportunity/detect
   */
  app.post("/api/opportunity/detect", async (req, res) => {
    try {
      const propertyData: OwnerPropertyData = req.body;

      if (!propertyData.address || !propertyData.city) {
        return res.status(400).json({
          message: "address and city are required",
        });
      }

      const entry = await privateListingService.submitProperty(propertyData);

      res.json({
        opportunity: entry.opportunity,
        qualityScore: entry.qualityScore,
        qualityBreakdown: entry.qualityBreakdown,
        actionItems: entry.actionItems,
        recommendations: entry.opportunity.recommendation,
      });
    } catch (error) {
      console.error("Opportunity detection error:", error);
      res.status(400).json({
        message: "Failed to detect opportunity",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // ============= Contact Scraper Endpoints =============

  /**
   * Extract contacts from a website
   * POST /api/scraper/extract-website
   */
  app.post("/api/scraper/extract-website", async (req, res) => {
    try {
      const { url } = req.body;

      if (!url) {
        return res.status(400).json({ message: "url is required" });
      }

      const result = await contactScraperService.scrapeWebsite(url);

      if (result.status === "failed") {
        return res.status(400).json(result);
      }

      res.json(result);
    } catch (error) {
      console.error("Website scraping error:", error);
      res.status(500).json({
        message: "Failed to scrape website",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  /**
   * Batch extract contacts from multiple websites
   * POST /api/scraper/batch-extract
   */
  app.post("/api/scraper/batch-extract", async (req, res) => {
    try {
      const { urls } = req.body;

      if (!Array.isArray(urls) || urls.length === 0) {
        return res.status(400).json({
          message: "urls array is required and must not be empty",
        });
      }

      if (urls.length > 10) {
        return res.status(400).json({
          message: "Maximum 10 URLs per batch",
        });
      }

      const results = await contactScraperService.batchScrape(urls);

      res.json({
        totalProcessed: results.length,
        totalLeadsCreated: results.reduce((sum, r) => sum + r.leadsCreated, 0),
        totalContactsExtracted: results.reduce(
          (sum, r) => sum + r.contacts.length,
          0,
        ),
        results,
      });
    } catch (error) {
      console.error("Batch scraping error:", error);
      res.status(500).json({
        message: "Failed to batch scrape websites",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  /**
   * Get scraper status
   * GET /api/scraper/status/:scraperId
   */
  app.get("/api/scraper/status/:scraperId", async (req, res) => {
    try {
      const { scraperId } = req.params;

      const status = contactScraperService.getScraperStatus(scraperId);

      if (!status) {
        return res.status(404).json({
          message: "Scraper not found",
        });
      }

      res.json(status);
    } catch (error) {
      console.error("Scraper status error:", error);
      res.status(500).json({
        message: "Failed to get scraper status",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // ============= WhatsApp Automation Endpoints =============

  /**
   * Get WhatsApp message templates
   * GET /api/whatsapp/templates
   */
  app.get("/api/whatsapp/templates", async (req, res) => {
    try {
      const templates = whatsappAutomationService.getTemplates();
      res.json(templates);
    } catch (error) {
      console.error("Templates error:", error);
      res.status(500).json({
        message: "Failed to get templates",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  /**
   * Send WhatsApp message
   * POST /api/whatsapp/send
   */
  app.post("/api/whatsapp/send", async (req, res) => {
    try {
      const { phone, message, leadId, type } = req.body;

      if (!phone || !message) {
        return res.status(400).json({
          message: "phone and message are required",
        });
      }

      const delivery = await whatsappAutomationService.sendWhatsAppMessage({
        phone,
        message,
        leadId,
        type: type || "custom",
      });

      res.json({
        id: delivery.id,
        status: delivery.status,
        phone: delivery.phone,
        attempts: delivery.attempts,
        sentAt: delivery.sentAt,
        error: delivery.error,
      });
    } catch (error) {
      console.error("Send WhatsApp error:", error);
      res.status(500).json({
        message: "Failed to send WhatsApp message",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  /**
   * Broadcast WhatsApp message to multiple leads
   * POST /api/whatsapp/broadcast
   */
  app.post("/api/whatsapp/broadcast", async (req, res) => {
    try {
      const { templateId, leadIds, customVariables } = req.body;

      if (!templateId || !leadIds || !Array.isArray(leadIds)) {
        return res.status(400).json({
          message: "templateId and leadIds array are required",
        });
      }

      // Get leads
      const leads: any[] = [];
      for (const leadId of leadIds) {
        try {
          const lead = await storage.getLead(leadId);
          if (lead) {
            leads.push(lead);
          }
        } catch (e) {
          console.warn(`Lead ${leadId} not found`);
        }
      }

      if (leads.length === 0) {
        return res.status(400).json({
          message: "No valid leads found",
        });
      }

      const result = await whatsappAutomationService.broadcastMessage(
        leads,
        templateId,
        customVariables,
      );

      res.json({
        totalLeads: leads.length,
        sent: result.sent,
        failed: result.failed,
        results: result.results.map((r) => ({
          leadId: r.leadId,
          phone: r.phone,
          status: r.status,
          attempts: r.attempts,
          error: r.error,
        })),
      });
    } catch (error) {
      console.error("Broadcast error:", error);
      res.status(500).json({
        message: "Failed to broadcast message",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  /**
   * Send AI-generated WhatsApp message
   * POST /api/whatsapp/send-ai
   */
  app.post("/api/whatsapp/send-ai", async (req, res) => {
    try {
      const { leadId, type } = req.body;

      if (!leadId || !type) {
        return res.status(400).json({
          message: "leadId and type are required",
        });
      }

      const delivery = await whatsappAutomationService.sendAIDynamicMessage(
        leadId,
        type,
      );

      if (!delivery) {
        return res.status(400).json({
          message: "Failed to generate and send message",
        });
      }

      res.json({
        id: delivery.id,
        status: delivery.status,
        phone: delivery.phone,
        message: delivery.message,
        sentAt: delivery.sentAt,
      });
    } catch (error) {
      console.error("AI message error:", error);
      res.status(500).json({
        message: "Failed to send AI message",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Property viewer tracking: propertyId → Set of connected sockets
  const propertyViewers = new Map<string, Set<WebSocket>>();

  function broadcastViewerCount(propertyId: string) {
    const viewers = propertyViewers.get(propertyId);
    const count = viewers ? viewers.size : 0;
    const payload = JSON.stringify({ type: "viewer_count", propertyId, count });
    if (viewers) {
      viewers.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) client.send(payload);
      });
    }
  }

  wss.on("connection", (ws) => {
    let watchingPropertyId: string | null = null;

    ws.on("message", (message) => {
      try {
        const data = JSON.parse(message.toString());

        if (data.type === "admin_auth" && data.token) {
          markClientAuthenticated(ws);
          ws.send(JSON.stringify({ type: "auth_ok" }));
          return;
        }

        if (data.type === "view_property" && data.propertyId) {
          // Leave previous room if any
          if (watchingPropertyId && propertyViewers.has(watchingPropertyId)) {
            propertyViewers.get(watchingPropertyId)!.delete(ws);
            broadcastViewerCount(watchingPropertyId);
          }
          watchingPropertyId = data.propertyId;
          if (!propertyViewers.has(data.propertyId)) {
            propertyViewers.set(data.propertyId, new Set());
          }
          propertyViewers.get(data.propertyId)!.add(ws);
          broadcastViewerCount(data.propertyId);
          return;
        }

        if (data.type === "leave_property" && watchingPropertyId) {
          propertyViewers.get(watchingPropertyId)?.delete(ws);
          broadcastViewerCount(watchingPropertyId);
          watchingPropertyId = null;
          return;
        }

        wss.clients.forEach((client) => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(
              JSON.stringify({
                type: "message",
                content: "Mensagem recebida pelo servidor",
                timestamp: new Date().toISOString(),
              }),
            );
          }
        });
      } catch (error) {
        console.error("Error processing WebSocket message:", error);
      }
    });

    ws.on("close", () => {
      if (watchingPropertyId && propertyViewers.has(watchingPropertyId)) {
        propertyViewers.get(watchingPropertyId)!.delete(ws);
        broadcastViewerCount(watchingPropertyId);
      }
    });

    ws.send(
      JSON.stringify({
        type: "connected",
        message: "Connected to Imobit LeadFlow WebSocket",
      }),
    );
  });

  // ================= Meta Business / Facebook & Instagram Endpoints =================

  app.post(
    "/api/meta/post-property",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const { propertyId, imageUrl } = req.body;
        const property = await storage.getProperty(propertyId);
        if (!property) {
          return res.status(404).json({ error: "Property not found" });
        }
        const result = await metaBusinessIntegration.publishToAll(
          property,
          imageUrl,
        );
        res.json({ success: true, result });
      } catch (error) {
        console.error("Error posting to Meta:", error);
        res.status(500).json({ error: "Failed to post to Meta" });
      }
    },
  );

  app.post(
    "/api/meta/schedule-post",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const { propertyId, imageUrl, scheduledTime } = req.body;
        const property = await storage.getProperty(propertyId);
        if (!property) {
          return res.status(404).json({ error: "Property not found" });
        }
        const result = await metaBusinessIntegration.schedulePost(
          property,
          imageUrl,
          new Date(scheduledTime),
        );
        res.json({ success: true, result });
      } catch (error) {
        console.error("Error scheduling Meta post:", error);
        res.status(500).json({ error: "Failed to schedule post" });
      }
    },
  );

  // ================= WhatsApp Lead Engine Endpoints =================

  app.post(
    "/api/whatsapp/send-initial",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const { leadId, propertyId } = req.body;
        const lead = await storage.getLead(leadId);
        const property = await storage.getProperty(propertyId);
        if (!lead || !lead.phone) {
          return res.status(404).json({ error: "Lead not found" });
        }
        if (!property) {
          return res.status(404).json({ error: "Property not found" });
        }
        const leadContact = {
          id: lead.id,
          name: lead.name || "Cliente",
          phone: lead.phone,
          email: lead.email || "",
          propertyId: property.id,
          interestLevel: "hot" as const,
        };
        await whatsappLeadEngine.sendInitialContact(
          leadContact,
          property.title,
        );
        res.json({ success: true, message: "WhatsApp message sent" });
      } catch (error) {
        console.error("Error sending WhatsApp:", error);
        res.status(500).json({ error: "Failed to send WhatsApp" });
      }
    },
  );

  app.post(
    "/api/whatsapp/send-followup",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const { leadId, propertyTitle } = req.body;
        const lead = await storage.getLead(leadId);
        if (!lead || !lead.phone)
          return res.status(404).json({ error: "Lead not found" });
        const leadContact = {
          id: lead.id,
          name: lead.name || "Cliente",
          phone: lead.phone,
          email: lead.email || "",
          propertyId: "",
          interestLevel: "warm" as const,
        };
        await whatsappLeadEngine.sendFollowUp(leadContact, propertyTitle);
        res.json({ success: true, message: "Follow-up sent" });
      } catch (error) {
        res.status(500).json({ error: "Failed to send follow-up" });
      }
    },
  );

  app.post(
    "/api/whatsapp/send-reminder",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const { leadId, appointmentTime } = req.body;
        const lead = await storage.getLead(leadId);
        if (!lead || !lead.phone)
          return res.status(404).json({ error: "Lead not found" });
        const leadContact = {
          id: lead.id,
          name: lead.name || "Cliente",
          phone: lead.phone,
          email: lead.email || "",
          propertyId: "",
          interestLevel: "hot" as const,
        };
        await whatsappLeadEngine.sendScheduleReminder(
          leadContact,
          new Date(appointmentTime),
        );
        res.json({ success: true, message: "Reminder sent" });
      } catch (error) {
        res.status(500).json({ error: "Failed to send reminder" });
      }
    },
  );

  // ================= Analytics & ROI Endpoints =================

  app.get(
    "/api/analytics/dashboard",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const metrics = await analyticsEngine.getDashboardMetrics();
        res.json(metrics);
      } catch (error) {
        res.status(500).json({ error: "Failed to get dashboard metrics" });
      }
    },
  );

  app.get(
    "/api/analytics/property/:propertyId",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const { propertyId } = req.params;
        const metrics = await analyticsEngine.getPropertyMetrics(propertyId);
        res.json(metrics);
      } catch (error) {
        res.status(500).json({ error: "Failed to get property metrics" });
      }
    },
  );

  app.post("/api/analytics/track-event", async (req, res) => {
    try {
      const event = req.body;
      await analyticsEngine.trackConversionEvent(event);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to track event" });
    }
  });

  // ================= Auction System Endpoints =================

  app.post("/api/auction/create", isAdminAuthenticated, async (req, res) => {
    try {
      const { propertyId, startPrice, durationMinutes } = req.body;
      const auction = await auctionEngine.createAuction(
        propertyId,
        startPrice,
        durationMinutes,
      );
      res.json(auction);
    } catch (error) {
      res.status(500).json({ error: "Failed to create auction" });
    }
  });

  app.post("/api/auction/place-bid", async (req, res) => {
    try {
      const { auctionId, bidAmount, leadId, bidderName, bidderEmail } =
        req.body;
      const result = await auctionEngine.placeBid(
        auctionId,
        bidAmount,
        leadId,
        bidderName,
        bidderEmail,
      );
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to place bid" });
    }
  });

  app.get("/api/auction/:auctionId", async (req, res) => {
    try {
      const { auctionId } = req.params;
      const auction = await auctionEngine.getAuctionDetails(auctionId);
      if (!auction) return res.status(404).json({ error: "Auction not found" });
      res.json(auction);
    } catch (error) {
      res.status(500).json({ error: "Failed to get auction" });
    }
  });

  app.get("/api/auction/:auctionId/countdown", async (req, res) => {
    try {
      const { auctionId } = req.params;
      const countdown = auctionEngine.getCountdown(auctionId);
      if (!countdown)
        return res.status(404).json({ error: "Auction not active" });
      res.json(countdown);
    } catch (error) {
      res.status(500).json({ error: "Failed to get countdown" });
    }
  });

  app.get("/api/auction/active/list", async (req, res) => {
    try {
      const auctions = auctionEngine.getActiveAuctions();
      res.json({ auctions, count: auctions.length });
    } catch (error) {
      res.status(500).json({ error: "Failed to get active auctions" });
    }
  });

  app.get(
    "/api/auction/stats/overview",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const stats = auctionEngine.getAuctionStats();
        res.json(stats);
      } catch (error) {
        res.status(500).json({ error: "Failed to get auction stats" });
      }
    },
  );

  app.get("/api/auction/:auctionId/bids", async (req, res) => {
    try {
      const { auctionId } = req.params;
      const bids = auctionEngine.getAuctionBids(auctionId);
      res.json({ bids, count: bids.length });
    } catch (error) {
      res.status(500).json({ error: "Failed to get auction bids" });
    }
  });

  app.post(
    "/api/auction/:auctionId/cancel",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const { auctionId } = req.params;
        const success = await auctionEngine.cancelAuction(auctionId);
        if (!success) {
          return res.status(404).json({ error: "Auction not found" });
        }
        res.json({ success: true, message: "Auction cancelled" });
      } catch (error) {
        res.status(500).json({ error: "Failed to cancel auction" });
      }
    },
  );

  app.post(
    "/api/auction/:auctionId/extend",
    isAdminAuthenticated,
    async (req, res) => {
      try {
        const { auctionId } = req.params;
        const { additionalMinutes } = req.body;
        const auction = await auctionEngine.extendAuction(
          auctionId,
          additionalMinutes || 60,
        );
        if (!auction) {
          return res
            .status(404)
            .json({ error: "Auction not found or not active" });
        }
        res.json({ success: true, auction });
      } catch (error) {
        res.status(500).json({ error: "Failed to extend auction" });
      }
    },
  );

  app.get("/api/auction/all/list", isAdminAuthenticated, async (req, res) => {
    try {
      const auctions = auctionEngine.getAllAuctions();
      res.json({ auctions, count: auctions.length });
    } catch (error) {
      res.status(500).json({ error: "Failed to get all auctions" });
    }
  });

  // ================= Property Import from Partner Sites =================

  app.post("/api/admin/property-import", isAdminAuthenticated, async (req, res) => {
    try {
      const { url } = req.body;
      if (!url) {
        return res.status(400).json({ success: false, error: "URL obrigatorio" });
      }
      const { importPropertyFromUrl } = await import("./property-import-service");
      const result = await importPropertyFromUrl(url);
      res.json(result);
    } catch (error: any) {
      console.error("[PropertyImport] Route error:", error);
      res.status(500).json({ success: false, error: error.message || "Erro ao importar" });
    }
  });

  app.post("/api/admin/property-import/create", isAdminAuthenticated, async (req, res) => {
    try {
      const { title, description, price, location, city, state, propertyType, bedrooms, bathrooms, area, images, features, sourceUrl, sourceName, address, zipCode } = req.body;

      if (!title || !price || !city) {
        return res.status(400).json({ error: "Titulo, preco e cidade sao obrigatorios" });
      }

      const property = await storage.createProperty({
        title,
        description: description || "",
        price: parseInt(price) || 0,
        location: location || city,
        city,
        state: state || "Setúbal",
        propertyType: propertyType || "apartment",
        type: "sale",
        bedrooms: parseInt(bedrooms) || 0,
        bathrooms: parseInt(bathrooms) || 0,
        area: parseInt(area) || 0,
        images: Array.isArray(images) ? images : [],
        features: Array.isArray(features) ? features : [],
        featured: false,
        isAuction: false,
        status: "available",
        sourceUrl: sourceUrl || "",
        sourceName: sourceName || "",
        address: address || "",
        zipCode: zipCode || "",
      });

      try {
        const { autoNotifyMatchingBuyers } = await import("./auto-notify");
        await autoNotifyMatchingBuyers(property);
      } catch {}

      try {
        await storage.createCommunityListing({
          type: "vendo",
          title: `${property.title} - ${property.city}`,
          description: property.description || `${property.propertyType} em ${property.city}`,
          zone: property.city,
          priceRange: property.price > 200000 ? "200000+" : property.price > 100000 ? "100000-200000" : "0-100000",
          contact: "351910603386",
          propertyId: property.id,
          userId: null,
          status: "active",
        });
      } catch {}

      try {
        const { publishPropertyToFacebookNow } = await import("./social-auto-post");
        publishPropertyToFacebookNow(property).catch(e => console.error("[Auto] Erro Facebook:", e));
      } catch {}

      console.log(`[PropertyImport] Imovel criado: "${property.title}" (${property.id}) de ${sourceName}`);

      const { generateShareLinks } = await import("./social-auto-post");
      const shareLinks = generateShareLinks(property);

      res.json({ success: true, property, shareLinks });
    } catch (error: any) {
      console.error("[PropertyImport] Create error:", error);
      res.status(500).json({ error: error.message || "Erro ao criar imovel" });
    }
  });

  app.get("/api/admin/property/:id/share-links", isAdminAuthenticated, async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property) {
        return res.status(404).json({ error: "Imovel nao encontrado" });
      }
      const { generateShareLinks } = await import("./social-auto-post");
      res.json(generateShareLinks(property));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/property/:id/publish-facebook", isAdminAuthenticated, async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property) {
        return res.status(404).json({ error: "Imovel nao encontrado" });
      }
      const { publishPropertyToFacebookNow } = await import("./social-auto-post");
      const result = await publishPropertyToFacebookNow(property);
      const { generateShareLinks } = await import("./social-auto-post");
      const shareLinks = generateShareLinks(property);
      res.json({ ...result, shareLinks });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/property-import/bulk", isAdminAuthenticated, async (req, res) => {
    try {
      const { urls } = req.body;
      if (!urls || !Array.isArray(urls) || urls.length === 0) {
        return res.status(400).json({ error: "Lista de URLs obrigatoria" });
      }

      const { importPropertyFromUrl } = await import("./property-import-service");
      const results: any[] = [];

      for (const url of urls.slice(0, 20)) {
        try {
          const result = await importPropertyFromUrl(url.trim());
          if (result.success && result.data && result.data.title && result.data.price > 0) {
            const d = result.data;
            const property = await storage.createProperty({
              title: d.title,
              description: d.description || "",
              price: d.price,
              location: d.location || d.city || "",
              city: d.city || "Portugal",
              state: d.state || "",
              propertyType: d.propertyType || "apartment",
              type: "sale",
              bedrooms: d.bedrooms || 0,
              bathrooms: d.bathrooms || 0,
              area: d.area || 0,
              images: Array.isArray(d.images) ? d.images : [],
              features: Array.isArray(d.features) ? d.features : [],
              featured: false,
              isAuction: false,
              status: "available",
              sourceUrl: d.sourceUrl || "",
              sourceName: d.sourceName || "",
            });
            try {
              const { publishPropertyToFacebookNow } = await import("./social-auto-post");
              publishPropertyToFacebookNow(property).catch((e: any) =>
                console.log(`[Social-AutoPost] Bulk publish error: ${e.message}`)
              );
            } catch {}
            results.push({ url, success: true, title: property.title, id: property.id });
          } else {
            results.push({ url, success: false, error: result.error });
          }
        } catch (err: any) {
          results.push({ url, success: false, error: err.message });
        }
        await new Promise(r => setTimeout(r, 1000));
      }

      res.json({
        total: results.length,
        success: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        results,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Erro na importacao em massa" });
    }
  });

  // ================= Auction Import from External Sites =================
  
  // Import property from e-leiloes.pt or other auction sites
  app.post("/api/admin/auction-import", isAdminAuthenticated, async (req, res) => {
    try {
      const { url } = req.body;
      
      if (!url) {
        return res.status(400).json({ 
          success: false, 
          error: "URL é obrigatória" 
        });
      }

      const validation = auctionImportService.validate(url);
      if (!validation.valid) {
        return res.status(400).json({ 
          success: false, 
          error: validation.error,
          fallbackRequired: true
        });
      }

      const result = await auctionImportService.import(url);
      res.json(result);
    } catch (error) {
      console.error("Auction import error:", error);
      res.status(500).json({ 
        success: false,
        error: "Erro ao importar leilão",
        fallbackRequired: true
      });
    }
  });

  // Create property from imported auction data (or manual entry)
  // Zod schema for auction property data validation
  const auctionPropertySchema = z.object({
    title: z.string().min(1, "Título é obrigatório"),
    description: z.string().optional().default(""),
    location: z.string().min(1, "Localização é obrigatória"),
    city: z.string().optional(),
    district: z.string().optional(),
    basePrice: z.number().positive("Preço deve ser positivo"),
    currentPrice: z.number().optional(),
    minBidIncrement: z.number().optional(),
    propertyType: z.string().optional().default("apartment"),
    bedrooms: z.number().optional().default(0),
    bathrooms: z.number().optional().default(1),
    area: z.number().optional().default(0),
    auctionStartDate: z.string().optional(),
    auctionEndDate: z.string().optional(),
    images: z.array(z.string()).optional().default([]),
    sourceUrl: z.string().optional(),
    sourceId: z.string().optional(),
    status: z.enum(["active", "ended", "pending"]).optional().default("active"),
  });

  app.post("/api/admin/auction-import/create", isAdminAuthenticated, async (req, res) => {
    try {
      const parseResult = auctionPropertySchema.safeParse(req.body);
      
      if (!parseResult.success) {
        const errors = parseResult.error.errors.map(e => e.message).join(", ");
        return res.status(400).json({ 
          success: false, 
          error: `Validação falhou: ${errors}` 
        });
      }

      const data = parseResult.data;

      const property = await storage.createProperty({
        title: data.title,
        description: data.description || "",
        price: Number(data.currentPrice || data.basePrice) || 0,
        location: data.location,
        address: data.location,
        city: data.city || data.location,
        state: data.district || "Portugal",
        zipCode: "",
        propertyType: data.propertyType || "apartment",
        bedrooms: data.bedrooms ?? 0,
        bathrooms: data.bathrooms ?? 1,
        area: data.area ?? 0,
        features: [],
        images: data.images || [],
        originalImages: data.images || [],
        status: "available",
        type: "sale",
        isAuction: true,
        auctionStartPrice: data.basePrice,
        auctionEndDate: data.auctionEndDate ? new Date(data.auctionEndDate) : null,
        sourceUrl: data.sourceUrl || null,
        sourceName: "e-leiloes.pt",
      });

      try {
        const { publishPropertyToFacebookNow } = await import("./social-auto-post");
        publishPropertyToFacebookNow(property).catch((e: any) =>
          console.log(`[Social-AutoPost] Auction publish error: ${e.message}`)
        );
      } catch {}

      res.json({ 
        success: true, 
        property,
        message: "Imóvel de leilão criado com sucesso"
      });
    } catch (error) {
      console.error("Create auction property error:", error);
      res.status(500).json({ 
        success: false,
        error: "Erro ao criar imóvel de leilão"
      });
    }
  });

  // Bulk import multiple auction URLs
  app.post("/api/admin/auction-import/bulk", isAdminAuthenticated, async (req, res) => {
    try {
      const { urls, autoPublish = true } = req.body;
      
      if (!urls || !Array.isArray(urls) || urls.length === 0) {
        return res.status(400).json({ 
          success: false, 
          error: "Forneça uma lista de URLs" 
        });
      }

      if (urls.length > 20) {
        return res.status(400).json({ 
          success: false, 
          error: "Máximo 20 URLs por importação" 
        });
      }

      const { bulkImportAuctions } = await import("./auction-auto-scanner");
      const result = await bulkImportAuctions(urls, autoPublish);
      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Bulk import error:", error);
      res.status(500).json({ success: false, error: "Erro na importação em massa" });
    }
  });

  // Auto-scan endpoints
  app.get("/api/admin/auction-scanner/status", isAdminAuthenticated, async (_req, res) => {
    try {
      const { auctionAutoScanner } = await import("./auction-auto-scanner");
      res.json(auctionAutoScanner.getStatus());
    } catch (error) {
      res.status(500).json({ error: "Erro ao verificar status do scanner" });
    }
  });

  app.post("/api/admin/auction-scanner/scan", isAdminAuthenticated, async (req, res) => {
    try {
      const { auctionAutoScanner } = await import("./auction-auto-scanner");
      const config = req.body.config;
      const result = await auctionAutoScanner.runScan(config);
      res.json({ success: true, ...result });
    } catch (error) {
      console.error("Manual scan error:", error);
      res.status(500).json({ success: false, error: "Erro ao executar scan" });
    }
  });

  app.post("/api/admin/auction-scanner/start", isAdminAuthenticated, async (req, res) => {
    try {
      const { auctionAutoScanner } = await import("./auction-auto-scanner");
      const config = req.body.config;
      auctionAutoScanner.startAutoScan(config);
      res.json({ success: true, message: "Auto-scan iniciado" });
    } catch (error) {
      res.status(500).json({ success: false, error: "Erro ao iniciar auto-scan" });
    }
  });

  app.post("/api/admin/auction-scanner/stop", isAdminAuthenticated, async (_req, res) => {
    try {
      const { auctionAutoScanner } = await import("./auction-auto-scanner");
      auctionAutoScanner.stopAutoScan();
      res.json({ success: true, message: "Auto-scan parado" });
    } catch (error) {
      res.status(500).json({ success: false, error: "Erro ao parar auto-scan" });
    }
  });

  app.patch("/api/admin/auction-scanner/config", isAdminAuthenticated, async (req, res) => {
    try {
      const { auctionAutoScanner } = await import("./auction-auto-scanner");
      const updatedConfig = auctionAutoScanner.updateConfig(req.body);
      res.json({ success: true, config: updatedConfig });
    } catch (error) {
      res.status(500).json({ success: false, error: "Erro ao atualizar configuração" });
    }
  });

  app.get("/api/auctions", async (req, res) => {
    try {
      const auctionProperties = await storage.getAuctions();
      res.json(auctionProperties);
    } catch (error) {
      res.status(500).json({ error: "Failed to get auction properties" });
    }
  });

  // ================= Integrations Status Endpoint =================
  app.get("/api/integrations/status", async (req, res) => {
    try {
      console.log("🔍 Checking integrations status...");

      const integrations = [
        {
          id: "openai",
          name: "OpenAI GPT-4 Mini",
          description: "Inteligência Artificial para geração de conteúdo",
          status: process.env.AI_INTEGRATIONS_OPENAI_API_KEY
            ? "active"
            : "inactive",
          icon: "SiOpenai",
          color: "from-emerald-500 to-teal-600",
          features: [
            "Dicas semanais",
            "Posts sociais",
            "Qualificação de leads",
            "Geração de conteúdo",
          ],
          lastChecked: new Date().toISOString(),
        },
        {
          id: "caique",
          name: "Caique IA",
          description: "Agente agentico - administra tudo automaticamente",
          status: process.env.PERPLEXITY_API_KEY ? "active" : "inactive",
          icon: "Bot",
          color: "from-green-500 to-emerald-600",
          features: [
            "WhatsApp automatico",
            "Gestao de leads",
            "Agendamento de visitas",
            "Marketplace auto-post",
          ],
          lastChecked: new Date().toISOString(),
        },
        {
          id: "rapidapi",
          name: "RapidAPI",
          description: "WhatsApp, SMS e validação de emails",
          status: process.env.RAPIDAPI_KEY ? "active" : "inactive",
          icon: "Smartphone",
          color: "from-blue-500 to-cyan-600",
          features: [
            "WhatsApp Messaging",
            "SMS",
            "Email Validation",
            "Broadcast",
          ],
          lastChecked: new Date().toISOString(),
        },
        {
          id: "caique",
          name: "Caique IA",
          description: "Agente IA WhatsApp para atendimento automatico",
          status: "active",
          icon: "Bot",
          color: "from-yellow-500 to-orange-600",
          features: [
            "Chat 24/7",
            "Automacao WhatsApp",
            "Respostas inteligentes",
            "Qualificacao de leads",
          ],
          lastChecked: new Date().toISOString(),
        },
        {
          id: "meta",
          name: "Meta Business",
          description: "Integração com Facebook/Instagram",
          status: process.env.META_ACCESS_TOKEN ? "active" : "inactive",
          icon: "MessageCircle",
          color: "from-blue-600 to-blue-700",
          features: ["Lead Ads", "Automação", "Analytics", "Webhook sync"],
          lastChecked: new Date().toISOString(),
        },
        {
          id: "database",
          name: "PostgreSQL / Neon",
          description: "Base de dados serverless para persistência",
          status: process.env.DATABASE_URL ? "active" : "inactive",
          icon: "Database",
          color: "from-slate-600 to-slate-800",
          features: [
            "Dados estruturados",
            "Backup automático",
            "Escalabilidade",
            "Segurança",
          ],
          lastChecked: new Date().toISOString(),
        },
        {
          id: "storage",
          name: "Replit Object Storage",
          description: "Armazenamento de imagens e vídeos",
          status: process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID
            ? "active"
            : "inactive",
          icon: "Cloud",
          color: "from-indigo-500 to-purple-600",
          features: ["Upload de fotos", "Galeria", "Vídeos", "CDN global"],
          lastChecked: new Date().toISOString(),
        },
        {
          id: "websocket",
          name: "WebSocket",
          description: "Comunicação em tempo real",
          status: "active",
          icon: "Zap",
          color: "from-red-500 to-pink-600",
          features: [
            "Live updates",
            "Notificações",
            "Auction timers",
            "Real-time sync",
          ],
          lastChecked: new Date().toISOString(),
        },
        {
          id: "idealista",
          name: "Idealista Valuation",
          description: "Avaliação automática de imóveis",
          status: process.env.IDEALISTA_API_KEY ? "active" : "inactive",
          icon: "AlertCircle",
          color: "from-orange-500 to-red-600",
          features: [
            "Avaliação instantânea",
            "Preços de mercado",
            "Análise comparativa",
            "Relatórios detalhados",
          ],
          lastChecked: new Date().toISOString(),
        },
      ];

      const activeCount = integrations.filter(
        (i) => i.status === "active",
      ).length;

      console.log(
        `✅ Integrations check complete: ${activeCount}/${integrations.length} active`,
      );

      res.json({
        success: true,
        integrations,
        activeCount,
        totalCount: integrations.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error("❌ Error checking integrations:", error);
      res.status(500).json({
        success: false,
        error: "Failed to check integrations",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // ============================================================
  // IDEALISTA API ENDPOINTS
  // ============================================================

  /**
   * Search properties from Idealista by location
   */
  app.get("/api/admin/idealista/search", isAdminAuthenticated, async (req, res) => {
    try {
      const { location = "Setúbal, Portugal", minPrice, maxPrice } = req.query;
      const filters = {
        minPrice: minPrice ? parseInt(minPrice as string) : undefined,
        maxPrice: maxPrice ? parseInt(maxPrice as string) : undefined,
      };

      const properties = await ideallistaSearchService.searchProperties(
        location as string,
        filters
      );

      res.json({
        success: true,
        count: properties.length,
        properties,
      });
    } catch (error) {
      console.error("❌ Idealista search error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to search Idealista properties",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  /**
   * Sync Idealista properties to local database
   */
  app.post("/api/admin/idealista/sync", isAdminAuthenticated, async (req, res) => {
    try {
      const { location = "Setúbal, Portugal", limit = 10 } = req.body;

      // Search properties
      const ideallistaProps = await ideallistaSearchService.searchProperties(location);
      const propsToSync = ideallistaProps.slice(0, limit);

      // Convert and create in database
      const created = [];
      const failed = [];

      for (const ideallistaProperty of propsToSync) {
        try {
          const propertyData = ideallistaSearchService.convertToProperty(ideallistaProperty);
          const created_prop = await storage.createProperty(propertyData);
          created.push(created_prop.id);
        } catch (error) {
          failed.push({
            title: ideallistaProperty.title,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }
      }

      res.json({
        success: true,
        message: `Sync completed: ${created.length} created, ${failed.length} failed`,
        created,
        failed,
      });
    } catch (error) {
      console.error("❌ Idealista sync error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to sync Idealista properties",
        message: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  /**
   * Get Idealista API status
   */
  app.get("/api/admin/idealista/status", isAdminAuthenticated, async (req, res) => {
    const apiKey = process.env.IDEALISTA_API_KEY ? "configured" : "missing";
    const rapidApiKey = process.env.RAPIDAPI_KEY ? "configured" : "missing";

    res.json({
      success: true,
      idealista: {
        apiKey,
        rapidApiKey,
        status: apiKey === "configured" && rapidApiKey === "configured" ? "ready" : "incomplete",
      },
    });
  });

  // ============================================================
  // COMMUNITY LISTINGS (Central de Procura e Venda)
  // ============================================================

  app.get("/api/community-listings", async (req, res) => {
    try {
      const type = req.query.type as string | undefined;
      const listings = await storage.getCommunityListings(type);
      res.json(listings);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/community-listings", async (req, res) => {
    try {
      const listingSchema = z.object({
        type: z.enum(["procuro", "vendo"]).default("procuro"),
        name: z.string().min(1, "Nome é obrigatório"),
        phone: z.string().min(1, "Telefone é obrigatório"),
        location: z.string().nullable().optional(),
        propertyType: z.string().nullable().optional(),
        budget: z.string().nullable().optional(),
        message: z.string().nullable().optional(),
      });

      const parseResult = listingSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ error: parseResult.error.errors[0]?.message || "Dados inválidos" });
      }

      const { type, name, phone, location, propertyType, budget, message } = parseResult.data;

      let matchedPropertyIds: string[] = [];
      try {
        const allProps = await storage.getAllProperties();
        const searchTerms = [location, propertyType, budget, message].filter(Boolean).join(" ").toLowerCase();

        if (searchTerms && allProps.length > 0) {
          matchedPropertyIds = allProps
            .filter((p) => {
              const propText = `${p.title} ${p.location} ${p.city} ${p.propertyType} ${p.price}`.toLowerCase();
              const terms = searchTerms.split(/\s+/);
              return terms.some((term) => term.length > 2 && propText.includes(term));
            })
            .slice(0, 6)
            .map((p) => p.id);
        }
      } catch (e) {
        console.error("Auto-match error:", e);
      }

      const listing = await storage.createCommunityListing({
        type: type || "procuro",
        name,
        phone,
        location: location || null,
        propertyType: propertyType || null,
        budget: budget || null,
        message: message || null,
        status: "active",
        matchedPropertyIds,
      });

      res.json({ success: true, listing, matchedProperties: matchedPropertyIds.length });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ============================================================
  // MATCH IMOBILIÁRIO - Buyers Endpoints
  // ============================================================

  /**
   * GET buyers - List all buyers
   */
  app.get("/api/buyers", async (req, res) => {
    try {
      const buyers = await storage.getAllBuyers();
      res.json(buyers);
    } catch (error) {
      console.error("Error getting buyers:", error);
      res.status(500).json({ error: "Failed to get buyers" });
    }
  });

  /**
   * GET /api/buyers/:id - Get buyer by ID
   */
  app.get("/api/buyers/:id", async (req, res) => {
    try {
      const buyer = await storage.getBuyer(req.params.id);
      if (!buyer) {
        return res.status(404).json({ error: "Buyer not found" });
      }
      res.json(buyer);
    } catch (error) {
      console.error("Error getting buyer:", error);
      res.status(500).json({ error: "Failed to get buyer" });
    }
  });

  /**
   * POST /api/buyers - Create new buyer
   */
  app.post("/api/buyers", async (req, res) => {
    try {
      const parsed = insertBuyerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid buyer data", details: parsed.error.errors });
      }

      const buyer = await storage.createBuyer(parsed.data);
      res.status(201).json(buyer);
    } catch (error) {
      console.error("Error creating buyer:", error);
      res.status(500).json({ error: "Failed to create buyer" });
    }
  });

  /**
   * PATCH /api/buyers/:id - Update buyer
   */
  app.patch("/api/buyers/:id", async (req, res) => {
    try {
      const buyer = await storage.updateBuyer(req.params.id, req.body);
      res.json(buyer);
    } catch (error) {
      console.error("Error updating buyer:", error);
      res.status(500).json({ error: "Failed to update buyer" });
    }
  });

  /**
   * DELETE /api/buyers/:id - Delete buyer
   */
  app.delete("/api/buyers/:id", async (req, res) => {
    try {
      await storage.deleteBuyer(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting buyer:", error);
      res.status(500).json({ error: "Failed to delete buyer" });
    }
  });

  // ============================================================
  // MATCH IMOBILIÁRIO - Property Search Endpoints
  // ============================================================

  /**
   * POST /api/properties/search - Advanced property search
   */
  app.post("/api/properties/search", async (req, res) => {
    try {
      const filters: SearchFilters = req.body;
      const allProperties = await storage.getAllProperties();
      const result = propertySearch.searchProperties(allProperties, filters);
      res.json(result);
    } catch (error) {
      console.error("Error searching properties:", error);
      res.status(500).json({ error: "Failed to search properties" });
    }
  });

  /**
   * GET /api/properties/search/suggestions - Get search suggestions
   */
  app.get("/api/properties/search/suggestions", async (req, res) => {
    try {
      const { q } = req.query;
      if (!q || typeof q !== "string") {
        return res.json([]);
      }
      const allProperties = await storage.getAllProperties();
      const suggestions = propertySearch.getSuggestions(allProperties, q);
      res.json(suggestions);
    } catch (error) {
      console.error("Error getting suggestions:", error);
      res.status(500).json({ error: "Failed to get suggestions" });
    }
  });

  // ============================================================
  // MATCH IMOBILIÁRIO - Match Finding Endpoints
  // ============================================================

  /**
   * POST /api/matches/:buyerId - Find matches for a buyer
   */
  app.post("/api/matches/:buyerId", async (req, res) => {
    try {
      const buyer = await storage.getBuyer(req.params.buyerId);
      if (!buyer) {
        return res.status(404).json({ error: "Buyer not found" });
      }

      const allProperties = await storage.getAllProperties();
      const { minScore = 50, limit = 10 } = req.body;

      const matchResults = propertyMatcher.getQualifiedMatches(buyer, allProperties, minScore);
      const topMatches = matchResults.slice(0, limit);

      // Optionally save matches to database
      const savedMatches = [];
      for (const match of topMatches) {
        try {
          const savedMatch = await storage.createMatch({
            buyerId: buyer.id,
            propertyId: match.property.id,
            score: match.score,
            status: "new",
          });
          savedMatches.push({
            ...savedMatch,
            property: match.property,
            matchDetails: match.matchDetails,
          });
        } catch (e) {
          // Match might already exist
          savedMatches.push({
            property: match.property,
            score: match.score,
            matchDetails: match.matchDetails,
          });
        }
      }

      res.json({
        buyer,
        matches: savedMatches,
        totalFound: matchResults.length,
        returned: savedMatches.length,
      });
    } catch (error) {
      console.error("Error finding matches:", error);
      res.status(500).json({ error: "Failed to find matches" });
    }
  });

  /**
   * GET /api/matches/buyer/:buyerId - Get saved matches for buyer
   */
  app.get("/api/matches/buyer/:buyerId", async (req, res) => {
    try {
      const matches = await storage.getMatchesByBuyer(req.params.buyerId);
      res.json(matches);
    } catch (error) {
      console.error("Error getting matches:", error);
      res.status(500).json({ error: "Failed to get matches" });
    }
  });

  // ============================================================
  // SOCIAL KIT - Social Media Content Generation
  // ============================================================

  /**
   * POST /api/properties/:id/social-content - Generate social media captions via AI
   */
  app.post("/api/properties/:id/social-content", async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property) return res.status(404).json({ error: "Property not found" });

      const { platform } = req.body as { platform: "instagram" | "facebook" | "whatsapp" };

      const priceFormatted = property.price.toLocaleString("pt-PT");
      const details = [
        property.bedrooms > 0 ? `${property.bedrooms} quartos` : null,
        property.bathrooms > 0 ? `${property.bathrooms} casas de banho` : null,
        `${property.area} m²`,
      ].filter(Boolean).join(" · ");

      const propertyUrl = `${req.protocol}://${req.get("host")}/properties/${property.id}`;

      const prompts: Record<string, string> = {
        instagram: `Cria uma legenda para Instagram em português de Portugal para este imóvel:
Título: ${property.title}
Localização: ${property.location}, ${property.city}
Preço: ${priceFormatted} €
Detalhes: ${details}
Descrição: ${property.description || "Excelente imóvel"}
Tipo: ${property.type === "rent" ? "Arrendamento" : "Venda"}

Regras: máximo 300 palavras, usa emojis relevantes, inclui 5-8 hashtags no final em português (#imóveis #portugal, etc.), tom entusiasta e profissional, termina com call-to-action. NÃO incluas o link.`,

        facebook: `Cria uma publicação para Facebook em português de Portugal para este imóvel:
Título: ${property.title}
Localização: ${property.location}, ${property.city}
Preço: ${priceFormatted} €
Detalhes: ${details}
Descrição: ${property.description || "Excelente imóvel"}
Tipo: ${property.type === "rent" ? "Arrendamento" : "Venda"}

Regras: máximo 400 palavras, texto descritivo e informativo, formato com parágrafos curtos, inclui destaques do imóvel, termina com call-to-action incluindo o link: ${propertyUrl}`,

        whatsapp: `Cria uma mensagem de WhatsApp em português de Portugal para partilhar este imóvel:
Título: ${property.title}
Localização: ${property.location}, ${property.city}
Preço: ${priceFormatted} €
Detalhes: ${details}
Tipo: ${property.type === "rent" ? "Arrendamento" : "Venda"}

Regras: máximo 200 palavras, usa negrito (*texto*) para destaques, formato simples e direto, inclui o link no final: ${propertyUrl}`,
      };

      if (!openai) {
        return res.status(503).json({ error: "Serviço de IA não disponível." });
      }

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "És um especialista em marketing imobiliário em Portugal. Crias textos persuasivos e profissionais para redes sociais." },
          { role: "user", content: prompts[platform] || prompts.instagram },
        ],
        temperature: 0.8,
        max_tokens: 600,
      });

      const content = completion.choices[0]?.message?.content || "";
      res.json({ content, platform });
    } catch (error) {
      console.error("Error generating social content:", error);
      res.status(500).json({ error: "Erro ao gerar conteúdo" });
    }
  });

  /**
   * POST /api/ai/generate-daily-post - Generate engaging daily social media post via Perplexity
   */
  const dailyPostLimiter = new Map<string, number>();
  setInterval(() => dailyPostLimiter.clear(), 60 * 60 * 1000);

  app.post("/api/ai/generate-daily-post", async (req, res) => {
    try {
      const clientIp = req.ip || "unknown";
      const count = dailyPostLimiter.get(clientIp) || 0;
      if (count >= 10) {
        return res.status(429).json({ error: "Limite de pedidos atingido. Tente novamente mais tarde." });
      }
      dailyPostLimiter.set(clientIp, count + 1);

      const apiKey = process.env.PERPLEXITY_API_KEY;
      if (!apiKey) {
        return res.status(503).json({ error: "PERPLEXITY_API_KEY não configurada." });
      }

      const topics = [
        "preços de imóveis em Portugal subindo ou descendo esta semana",
        "novas medidas do governo português para habitação",
        "zonas mais procuradas para comprar casa em Portugal",
        "taxas de juro Euribor e impacto no crédito habitação",
        "mercado de arrendamento em Portugal preços recorde",
        "investimento imobiliário estrangeiro em Portugal",
        "construção nova em Portugal e falta de habitação",
        "golden visa e nomad visa impacto no mercado imobiliário",
        "previsões do mercado imobiliário português para 2026",
        "IMI e impostos sobre imóveis alterações recentes",
      ];
      const randomTopic = topics[Math.floor(Math.random() * topics.length)];

      const perplexityResponse = await fetch("https://api.perplexity.ai/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "sonar",
          messages: [
            {
              role: "system",
              content: "Es um especialista em marketing imobiliario viral. Crias posts para redes sociais com tom SENSACIONALISTA, urgente e provocativo que gera muitos cliques e partilhas. Escreves sempre em Portugues de Portugal. Usas dados reais e atuais. NAO uses emojis - usa MAIUSCULAS e pontuacao forte em vez disso.",
            },
            {
              role: "user",
              content: `Pesquisa as noticias MAIS RECENTES e MAIS IMPACTANTES sobre: ${randomTopic}

Gera um post para redes sociais com este formato EXATO (responde APENAS com o JSON, sem texto extra):
{
  "headline": "Titulo CHOCANTE e sensacionalista (maximo 15 palavras, usa MAIUSCULAS estrategicamente, SEM emojis)",
  "body": "Texto do post com 3-4 paragrafos curtos. Tom urgente e sensacionalista. SEM emojis. Dados reais. Termina com CTA forte para visitar o site.",
  "hashtags": "#imobiliario #portugal #casas #mercado #investimento (5-8 hashtags relevantes)",
  "imageQuery": "Uma frase curta em ingles para pesquisar uma imagem impactante no Unsplash (ex: luxury apartment portugal, housing crisis city)"
}`,
            },
          ],
          max_tokens: 800,
          temperature: 0.9,
        }),
      });

      if (!perplexityResponse.ok) {
        const errorText = await perplexityResponse.text();
        if (perplexityResponse.status === 401 || errorText.includes("insufficient_quota") || errorText.includes("exceeded")) {
          return res.status(402).json({ error: "Quota da API Perplexity esgotada. Recarregue o credito em perplexity.ai/settings/api e tente novamente." });
        }
        if (perplexityResponse.status === 429) {
          return res.status(429).json({ error: "Demasiados pedidos a API. Aguarde uns segundos e tente novamente." });
        }
        throw new Error(`Perplexity error: ${perplexityResponse.status} - ${errorText}`);
      }

      const perplexityData = await perplexityResponse.json();
      const rawContent = perplexityData.choices?.[0]?.message?.content || "";

      let postData;
      try {
        const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
        postData = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
      } catch {
        postData = {
          headline: rawContent.slice(0, 100),
          body: rawContent,
          hashtags: "#imobiliario #portugal #casas #mercado",
          imageQuery: "real estate portugal modern",
        };
      }

      const headline = (postData?.headline || "").slice(0, 200);
      const body = (postData?.body || "").slice(0, 2000);
      const hashtags = (postData?.hashtags || "").slice(0, 300);
      const imgQuery = (postData?.imageQuery || "real estate luxury").slice(0, 100);

      const realEstateImages = [
        "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&q=80",
        "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800&q=80",
        "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80",
        "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80",
        "https://images.unsplash.com/photo-1582407947304-fd86f028f716?w=800&q=80",
        "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80",
        "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80",
        "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=800&q=80",
        "https://images.unsplash.com/photo-1600573472550-8090b5e0745e?w=800&q=80",
        "https://images.unsplash.com/photo-1605276374104-dee2a0ed3cd6?w=800&q=80",
        "https://images.unsplash.com/photo-1560185127-6a8c5d6b1578?w=800&q=80",
        "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?w=800&q=80",
      ];
      const imageUrl = realEstateImages[Math.floor(Math.random() * realEstateImages.length)];

      res.json({
        headline,
        body,
        hashtags,
        imageUrl,
        imageQuery: imgQuery,
        siteLink: "https://imobitc.com",
      });
    } catch (error) {
      console.error("Error generating daily post:", error);
      res.status(500).json({ error: "Erro ao gerar post. Tente novamente." });
    }
  });

  /**
   * Social Auto-Post API Routes
   */
  const { manualPost, getPostHistory, getSocialStatus } = await import("./social-auto-post");

  app.get("/api/social-autopost/status", isAuthenticated, async (_req, res) => {
    try {
      res.json(getSocialStatus());
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter status" });
    }
  });

  app.get("/api/social-autopost/history", isAuthenticated, async (_req, res) => {
    try {
      res.json(getPostHistory());
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter historico" });
    }
  });

  app.post("/api/social-autopost/publish", isAuthenticated, async (req, res) => {
    try {
      const { type, propertyId } = req.body;
      if (!type || !["property", "viral"].includes(type)) {
        return res.status(400).json({ error: "Tipo deve ser 'property' ou 'viral'" });
      }
      const result = await manualPost(type, propertyId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Erro ao publicar" });
    }
  });

  // ============================================================
  // INSTAGRAM INTEGRATION ROUTES
  // ============================================================
  app.get("/api/instagram/status", isAuthenticated, async (_req, res) => {
    const igAccountId = process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID || "";
    const fbToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN || process.env.FB_PAGE_TOKEN || "";
    const fbPageId = process.env.FACEBOOK_PAGE_ID || "936061776251283";
    res.json({
      configured: !!(igAccountId && fbToken),
      igAccountId: igAccountId ? `${igAccountId.substring(0, 6)}...` : null,
      fbConnected: !!fbToken,
    });
  });

  app.get("/api/instagram/detect", isAuthenticated, async (_req, res) => {
    const fbToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN || process.env.FB_PAGE_TOKEN || "";
    const fbPageId = process.env.FACEBOOK_PAGE_ID || "936061776251283";
    if (!fbToken) {
      return res.status(400).json({ error: "FACEBOOK_PAGE_ACCESS_TOKEN nao configurado" });
    }
    try {
      const response = await fetch(
        `https://graph.facebook.com/v19.0/${fbPageId}?fields=instagram_business_account,name&access_token=${fbToken}`
      );
      const data = await response.json() as any;
      if (data.error) {
        return res.status(400).json({ error: data.error.message, code: data.error.code });
      }
      if (!data.instagram_business_account) {
        return res.status(404).json({
          error: "Nenhuma conta Instagram Business ligada a esta Pagina do Facebook",
          hint: "Va a Configuracoes do Facebook > Instagram > Ligar Conta Instagram Business",
        });
      }
      const igId = data.instagram_business_account.id;
      const igInfoRes = await fetch(
        `https://graph.facebook.com/v19.0/${igId}?fields=username,name,followers_count,profile_picture_url&access_token=${fbToken}`
      );
      const igInfo = await igInfoRes.json() as any;
      res.json({
        igAccountId: igId,
        username: igInfo.username,
        name: igInfo.name,
        followersCount: igInfo.followers_count,
        profilePictureUrl: igInfo.profile_picture_url,
        pageName: data.name,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/instagram/publish-test", isAuthenticated, async (req, res) => {
    const { imageUrl, caption } = req.body;
    if (!imageUrl) return res.status(400).json({ error: "imageUrl obrigatorio" });
    try {
      const { postToInstagram } = await import("./social-auto-post");
      const result = await postToInstagram(caption || "Teste de publicacao Imobit #Imobit #MargemSul", imageUrl);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * Caique AI Agent API Routes
   */
  const { processMessage, getAgentStats, getRecentConversations, getConversationHistory, isAgentActive } = await import("./caique-agent");

  const caiqueRateLimit = new Map<string, number[]>();

  app.post("/api/webhooks/whatsapp/incoming", async (req, res) => {
    try {
      const { phone, message, senderName, from, text, body: msgBody } = req.body;
      const incomingPhone = phone || from || "";
      const incomingMessage = message || text || msgBody || "";

      if (!incomingPhone || !incomingMessage) {
        return res.status(400).json({ error: "phone and message required" });
      }

      const now = Date.now();
      const phoneLimits = caiqueRateLimit.get(incomingPhone) || [];
      const recentMessages = phoneLimits.filter((t) => now - t < 3600000);
      if (recentMessages.length >= 30) {
        return res.status(429).json({ error: "Limite de mensagens atingido. Tente novamente mais tarde." });
      }
      recentMessages.push(now);
      caiqueRateLimit.set(incomingPhone, recentMessages);

      console.log(`[Caique] Mensagem recebida de ${incomingPhone}: ${incomingMessage.slice(0, 50)}...`);

      notifyOwnerInteraction({
        type: "caique_message",
        visitorName: senderName || undefined,
        visitorPhone: incomingPhone,
        message: incomingMessage.slice(0, 200),
      }).catch(() => {});

      const agentResponse = await processMessage(incomingPhone, incomingMessage, senderName);

      try {
        const waResult = await sendWhatsAppWithFallback(incomingPhone, agentResponse.text);
        if (waResult.success) {
          console.log(`[Caique] Resposta WhatsApp enviada para ${incomingPhone} (${waResult.provider})`);
        } else {
          console.log(`[Caique] WhatsApp falhou: ${waResult.error}`);
        }
      } catch (whatsappErr) {
        console.error("[Caique] Erro ao enviar WhatsApp:", whatsappErr);
      }

      res.json({
        success: true,
        response: agentResponse.text,
        intent: agentResponse.intent,
        leadCreated: agentResponse.leadCreated,
        appointmentCreated: agentResponse.appointmentCreated,
      });
    } catch (error: any) {
      console.error("[Caique] Webhook error:", error);
      res.status(500).json({ error: "Erro ao processar mensagem" });
    }
  });

  app.post("/api/track-interaction", async (req, res) => {
    try {
      const { type, visitorName, visitorPhone, visitorEmail, propertyTitle, propertyId, message } = req.body;
      const validTypes = ["whatsapp_click", "property_view", "contact_request", "auction_bid", "page_view"];
      if (!type || !validTypes.includes(type)) {
        return res.status(400).json({ error: "Invalid interaction type" });
      }
      await notifyOwnerInteraction({
        type,
        visitorName: visitorName || undefined,
        visitorPhone: visitorPhone || undefined,
        visitorEmail: visitorEmail || undefined,
        propertyTitle: propertyTitle || undefined,
        propertyId: propertyId || undefined,
        message: message || undefined,
      });
      try {
        await storage.createConversionEvent({
          eventType: type,
          propertyId: propertyId || undefined,
          phone: visitorPhone || undefined,
          sessionId: req.sessionID || undefined,
          metadata: { visitorName, visitorEmail, propertyTitle },
        });
      } catch (_) {}
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao registar interacao" });
    }
  });

  app.post("/api/admin/send-daily-tip", isAdminAuthenticated, async (_req, res) => {
    try {
      await sendDailyTipNotification();
      res.json({ success: true, message: "Dica diaria enviada" });
    } catch (error) {
      res.status(500).json({ error: "Erro ao enviar dica" });
    }
  });

  app.post("/api/admin/send-daily-summary", isAdminAuthenticated, async (_req, res) => {
    try {
      await sendDailySummary();
      res.json({ success: true, message: "Resumo diario enviado" });
    } catch (error) {
      res.status(500).json({ error: "Erro ao enviar resumo" });
    }
  });

  app.get("/api/caique/stats", isAuthenticated, async (_req, res) => {
    try {
      const stats = await getAgentStats();
      res.json({
        active: isAgentActive(),
        whatsappNumber: "351910603386",
        stats,
      });
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter stats" });
    }
  });

  app.get("/api/caique/conversations", isAuthenticated, async (_req, res) => {
    try {
      res.json(await getRecentConversations(30));
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter conversas" });
    }
  });

  app.get("/api/caique/conversations/:phone", isAuthenticated, async (req, res) => {
    try {
      const history = await getConversationHistory(req.params.phone);
      res.json(history);
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter historico" });
    }
  });

  app.post("/api/caique/test", isAuthenticated, async (req, res) => {
    try {
      const { message } = req.body;
      if (!message) return res.status(400).json({ error: "message required" });

      const agentResp = await processMessage("test-admin", message, "Admin");
      res.json({ response: agentResp });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Erro no teste" });
    }
  });

  app.post("/api/caique/send-property", isAuthenticated, async (req, res) => {
    try {
      const { phone, propertyId } = req.body;
      if (!phone || !propertyId) return res.status(400).json({ error: "phone and propertyId required" });

      const property = await storage.getProperty(propertyId);
      if (!property) return res.status(404).json({ error: "Imovel nao encontrado" });

      const typeName: Record<string, string> = { apartment: "Apartamento", house: "Moradia", condo: "Condominio", land: "Terreno", commercial: "Comercial" };
      const type = typeName[property.propertyType || ""] || "Imovel";
      const price = property.price ? `${property.price.toLocaleString("pt-PT")} EUR` : "Sob consulta";

      const caption = [
        `*${property.title}*`,
        `${type}${property.bedrooms ? ` T${property.bedrooms}` : ""}${property.area ? ` | ${property.area}m2` : ""}`,
        `Preco: ${price}`,
        property.location ? `Local: ${property.location}` : "",
        property.isAuction ? "EM LEILAO" : "",
        "",
        property.description ? property.description.slice(0, 200) : "",
        "",
        `Ver mais: https://imobitc.com/properties/${property.id}`,
        "",
        "Enviado pela Central de Imoveis - Agente Caique",
      ].filter(Boolean).join("\n");

      const imageUrl = (property.images as string[] | null)?.[0];

      let result;
      if (imageUrl) {
        result = await sendWhatsAppImageWithFallback(phone, imageUrl, caption);
      } else {
        result = await sendWhatsAppWithFallback(phone, caption);
      }

      res.json({ success: result.success, error: result.error });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Erro ao enviar imovel" });
    }
  });

  app.post("/api/caique/respond-lead/:leadId", isAuthenticated, async (req, res) => {
    try {
      const lead = await storage.getLead(req.params.leadId);
      if (!lead) return res.status(404).json({ error: "Lead nao encontrado" });
      if (!lead.phone) return res.status(400).json({ error: "Lead sem telefone" });

      const customMessage = req.body.message;

      let responseText: string;
      if (customMessage) {
        responseText = customMessage;
      } else {
        const response = await processMessage(
          lead.phone,
          `Ola ${lead.name}, vi que tem interesse em imoveis. Como posso ajudar?`,
          lead.name
        );
        responseText = `Ola ${lead.name}!\n\nSou o Caique, assistente virtual da Central de Imoveis.\n\n${lead.propertyInterest ? `Vi que tem interesse em: ${lead.propertyInterest}\n\n` : ""}Posso ajuda-lo a encontrar o imovel ideal em Setubal e Margem Sul. Basta responder a esta mensagem!\n\nVisite o nosso catalogo: https://imobitc.com/catalog`;
      }

      const result = await sendWhatsAppWithFallback(lead.phone, responseText);

      if (result.success) {
        await storage.updateLead(lead.id, {
          status: lead.status === "new" ? "contacted" : lead.status,
          notes: `${lead.notes || ""}\n[Caique] Mensagem enviada: ${new Date().toLocaleString("pt-PT")}`,
        });
      }

      res.json({ success: result.success, error: result.error, messageSent: responseText });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Erro ao responder lead" });
    }
  });

  app.get("/api/caique/analytics", isAuthenticated, async (_req, res) => {
    try {
      const allConvs = await storage.getAllCaiqueConversations();
      const allLeads = await storage.getAllLeads();
      const caiqueLeads = allLeads.filter(l => l.source === "whatsapp_caique");

      const now = new Date();
      const today = new Date(now); today.setHours(0, 0, 0, 0);
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      const convsToday = allConvs.filter(c => c.lastActivity && c.lastActivity >= today).length;
      const convsWeek = allConvs.filter(c => c.lastActivity && c.lastActivity >= weekAgo).length;
      const convsMonth = allConvs.filter(c => c.lastActivity && c.lastActivity >= monthAgo).length;

      const leadsToday = caiqueLeads.filter(l => l.createdAt && l.createdAt >= today).length;
      const leadsWeek = caiqueLeads.filter(l => l.createdAt && l.createdAt >= weekAgo).length;
      const leadsMonth = caiqueLeads.filter(l => l.createdAt && l.createdAt >= monthAgo).length;

      const totalMessages = allConvs.reduce((sum, c) => sum + (c.messagesCount || 0), 0);

      const intentCounts: Record<string, number> = {};
      for (const conv of allConvs.slice(0, 50)) {
        try {
          const msgs = await storage.getCaiqueMessages(conv.id, 20);
          for (const msg of msgs) {
            if (msg.intent && msg.role === "assistant") {
              intentCounts[msg.intent] = (intentCounts[msg.intent] || 0) + 1;
            }
          }
        } catch (e) {}
      }

      const topIntents = Object.entries(intentCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([intent, count]) => ({ intent, count }));

      res.json({
        overview: {
          totalConversations: allConvs.length,
          totalMessages,
          totalLeads: caiqueLeads.length,
        },
        period: {
          today: { conversations: convsToday, leads: leadsToday },
          week: { conversations: convsWeek, leads: leadsWeek },
          month: { conversations: convsMonth, leads: leadsMonth },
        },
        topIntents,
      });
    } catch (error) {
      console.error("Analytics error:", error);
      res.status(500).json({ error: "Erro ao obter analytics" });
    }
  });

  app.get("/api/caique/notifications", isAuthenticated, async (_req, res) => {
    try {
      const notifications = await storage.getPendingNotifications();
      res.json(notifications);
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter notificacoes" });
    }
  });

  app.get("/api/caique/notifications/all", isAuthenticated, async (_req, res) => {
    try {
      const notifications = await storage.getPropertyNotifications();
      res.json(notifications);
    } catch (error) {
      res.status(500).json({ error: "Erro ao obter notificacoes" });
    }
  });

  app.patch("/api/caique/notifications/:id/status", isAuthenticated, async (req, res) => {
    try {
      const { status } = req.body;
      await storage.updatePropertyNotificationStatus(req.params.id, status);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar notificacao" });
    }
  });

  /**
   * POST /api/ai/generate-description - Generate property description via AI
   */
  app.post("/api/ai/generate-description", async (req, res) => {
    try {
      const { propertyType, location, bedrooms, area, price, features } = req.body;

      if (!openai) {
        return res.status(503).json({ error: "Serviço de IA não disponível." });
      }

      const typeNames: Record<string, string> = {
        apartment: "apartamento",
        house: "moradia",
        condo: "condomínio",
        land: "terreno",
        commercial: "espaço comercial",
      };

      const prompt = `Cria uma descrição profissional para anúncio imobiliário em português de Portugal:

Tipo: ${typeNames[propertyType] || propertyType}
Localização: ${location || "Portugal"}
Quartos: ${bedrooms || "N/A"}
Área: ${area ? area + " m²" : "N/A"}
Preço: ${price ? Number(price).toLocaleString("pt-PT") + " €" : "N/A"}
Características: ${features || "Não especificadas"}

Regras: máximo 200 palavras, tom profissional e persuasivo, destaca pontos fortes, inclui detalhes sobre a zona se possível, termina com call-to-action. Apenas texto, sem títulos ou formatação markdown.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "És um copywriter especializado em anúncios imobiliários em Portugal. Crias descrições elegantes e persuasivas." },
          { role: "user", content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 400,
      });

      const description = completion.choices[0]?.message?.content || "";
      res.json({ description });
    } catch (error) {
      console.error("Error generating description:", error);
      res.status(500).json({ error: "Erro ao gerar descrição" });
    }
  });

  /**
   * GET /api/photo-proxy - Proxy image download to handle CORS
   */
  app.get("/api/photo-proxy", async (req, res) => {
    try {
      const { url } = req.query as { url: string };
      if (!url) return res.status(400).json({ error: "URL required" });

      const axios = (await import("axios")).default;
      const response = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 15000,
        headers: { "User-Agent": "Mozilla/5.0" },
      });

      const contentType = response.headers["content-type"] || "image/jpeg";
      res.setHeader("Content-Type", contentType);
      res.setHeader("Content-Disposition", "attachment");
      res.send(response.data);
    } catch (error) {
      console.error("Photo proxy error:", error);
      res.status(500).json({ error: "Erro ao baixar foto" });
    }
  });

  // ============================================================
  // MATCH IMOBILIÁRIO - PDF Generation Endpoints
  // ============================================================

  /**
   * GET /api/properties/:id/pdf - Generate property PDF
   */
  app.get("/api/properties/:id/pdf", async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property) {
        return res.status(404).json({ error: "Property not found" });
      }

      const pdfBuffer = await pdfGenerator.generatePropertyPDF(property);

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${property.title.replace(/[^a-zA-Z0-9]/g, "_")}.pdf"`
      );
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating PDF:", error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // ============================================================
  // MATCH IMOBILIÁRIO - Notification Endpoints
  // ============================================================

  /**
   * POST /api/properties/:id/send-whatsapp - Send property via WhatsApp
   */
  app.post("/api/properties/:id/send-whatsapp", async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property) {
        return res.status(404).json({ error: "Property not found" });
      }

      const { phone, message, includePdf = true } = req.body;
      if (!phone) {
        return res.status(400).json({ error: "Phone number required" });
      }

      let pdfBuffer: Buffer | undefined;
      if (includePdf) {
        pdfBuffer = await pdfGenerator.generatePropertyPDF(property);
      }

      const customMessage = message || `Veja este imovel: ${property.title}\nPreco: ${new Intl.NumberFormat("pt-PT", {
        style: "currency",
        currency: "EUR",
      }).format(property.price)}\nLocalizacao: ${property.location}`;

      const result = await notificationService.sendWhatsApp(phone, customMessage, pdfBuffer);
      res.json(result);
    } catch (error) {
      console.error("Error sending WhatsApp:", error);
      res.status(500).json({ error: "Failed to send WhatsApp" });
    }
  });

  /**
   * POST /api/properties/:id/send-email - Send property via Email
   */
  app.post("/api/properties/:id/send-email", async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property) {
        return res.status(404).json({ error: "Property not found" });
      }

      const { email, subject, message, includePdf = true } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email address required" });
      }

      let pdfBuffer: Buffer | undefined;
      if (includePdf) {
        pdfBuffer = await pdfGenerator.generatePropertyPDF(property);
      }

      const customSubject = subject || `Imovel: ${property.title}`;
      const customMessage = message || `Veja este imovel:\n\n${property.title}\nPreco: ${new Intl.NumberFormat("pt-PT", {
        style: "currency",
        currency: "EUR",
      }).format(property.price)}\nLocalizacao: ${property.location}\n\n${property.description || ""}`;

      const result = await notificationService.sendEmail(
        email,
        customSubject,
        customMessage,
        pdfBuffer,
        `${property.title.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`
      );
      res.json(result);
    } catch (error) {
      console.error("Error sending email:", error);
      res.status(500).json({ error: "Failed to send email" });
    }
  });

  /**
   * POST /api/matches/:matchId/notify - Send match notification to buyer
   */
  app.post("/api/matches/:matchId/notify", async (req, res) => {
    try {
      const { channel = "both" } = req.body;
      
      // Get match, buyer and property
      const allMatches = await storage.getAllMatches();
      const match = allMatches.find(m => m.id === req.params.matchId);
      
      if (!match) {
        return res.status(404).json({ error: "Match not found" });
      }

      const buyer = await storage.getBuyer(match.buyerId);
      const property = await storage.getProperty(match.propertyId);

      if (!buyer || !property) {
        return res.status(404).json({ error: "Buyer or property not found" });
      }

      // Generate PDF
      const pdfBuffer = await pdfGenerator.generatePropertyPDF(property);

      // Send notifications
      const results = await notificationService.sendPropertyNotification(
        buyer,
        property,
        pdfBuffer,
        channel
      );

      // Update match status
      await storage.updateMatch(match.id, {
        status: "sent",
        sentVia: channel,
        sentAt: new Date(),
      });

      res.json({
        success: true,
        match,
        notifications: results,
      });
    } catch (error) {
      console.error("Error sending notification:", error);
      res.status(500).json({ error: "Failed to send notification" });
    }
  });

  /**
   * GET /api/notification-status - Check notification services status
   */
  app.get("/api/notification-status", (req, res) => {
    const status = notificationService.getServiceStatus();
    res.json({
      ...status,
      whatsappRapidApi: rapidApiWhatsApp.isAvailable(),
      whatsappMetaApi: isMetaWhatsApp(),
      geocoding: rapidApiGeocode.isAvailable(),
      propertyEnrichment: rapidApiPropertyEnrich.isAvailable(),
    });
  });

  // ============================================================
  // RAPIDAPI WHATSAPP ENDPOINTS
  // ============================================================

  /**
   * POST /api/rapidapi/whatsapp/send-text - Send WhatsApp text message
   */
  app.post("/api/rapidapi/whatsapp/send-text", async (req, res) => {
    try {
      const { phone, message } = req.body;
      if (!phone || !message) {
        return res.status(400).json({ error: "Phone and message required" });
      }

      const result = await sendWhatsAppWithFallback(phone, message);
      res.json(result);
    } catch (error) {
      console.error("WhatsApp send error:", error);
      res.status(500).json({ error: "Failed to send WhatsApp message" });
    }
  });

  /**
   * POST /api/rapidapi/whatsapp/send-pdf - Send WhatsApp PDF document
   */
  app.post("/api/rapidapi/whatsapp/send-pdf", async (req, res) => {
    try {
      const { phone, propertyId, caption } = req.body;
      if (!phone || !propertyId) {
        return res.status(400).json({ error: "Phone and propertyId required" });
      }

      const property = await storage.getProperty(propertyId);
      if (!property) {
        return res.status(404).json({ error: "Property not found" });
      }

      const pdfBuffer = await pdfGenerator.generatePropertyPDF(property);
      const filename = `${property.title.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`;

      const result = await rapidApiWhatsApp.sendPDF(phone, pdfBuffer, filename, caption);
      res.json(result);
    } catch (error) {
      console.error("WhatsApp PDF send error:", error);
      res.status(500).json({ error: "Failed to send WhatsApp PDF" });
    }
  });

  /**
   * POST /api/rapidapi/whatsapp/send-property - Send complete property listing via WhatsApp
   */
  app.post("/api/rapidapi/whatsapp/send-property", async (req, res) => {
    try {
      const { phone, propertyId, includePdf = true } = req.body;
      if (!phone || !propertyId) {
        return res.status(400).json({ error: "Phone and propertyId required" });
      }

      const property = await storage.getProperty(propertyId);
      if (!property) {
        return res.status(404).json({ error: "Property not found" });
      }

      const price = new Intl.NumberFormat("pt-PT", {
        style: "currency",
        currency: "EUR",
        maximumFractionDigits: 0,
      }).format(property.price);

      const details = `${property.title}\n\nPreco: ${price}\nLocalizacao: ${property.location}, ${property.city}\nQuartos: ${property.bedrooms} | WC: ${property.bathrooms} | Area: ${property.area}m2\n\n${property.description || ""}\n\nIMOBIT - Tel: +351 910 603 386`;

      let pdfBuffer: Buffer | undefined;
      if (includePdf) {
        pdfBuffer = await pdfGenerator.generatePropertyPDF(property);
      }

      const imageUrls = Array.isArray(property.images) ? property.images : [];
      const results = await rapidApiWhatsApp.sendPropertyListing(
        phone,
        property.title,
        details,
        imageUrls,
        pdfBuffer
      );

      res.json({
        success: results.every(r => r.success),
        results,
      });
    } catch (error) {
      console.error("WhatsApp property send error:", error);
      res.status(500).json({ error: "Failed to send property via WhatsApp" });
    }
  });

  /**
   * GET /api/rapidapi/whatsapp/status - Get WhatsApp connection status
   */
  app.get("/api/rapidapi/whatsapp/status", async (req, res) => {
    try {
      const status = await rapidApiWhatsApp.getStatus();
      res.json(status);
    } catch (error) {
      res.status(500).json({ error: "Failed to get WhatsApp status" });
    }
  });

  // ============================================================
  // RAPIDAPI GEOCODING ENDPOINTS
  // ============================================================

  /**
   * POST /api/rapidapi/geocode/address - Geocode an address
   */
  app.post("/api/rapidapi/geocode/address", async (req, res) => {
    try {
      const { address } = req.body;
      if (!address) {
        return res.status(400).json({ error: "Address required" });
      }

      const result = await rapidApiGeocode.geocodeAddress(address);
      res.json(result);
    } catch (error) {
      console.error("Geocoding error:", error);
      res.status(500).json({ error: "Failed to geocode address" });
    }
  });

  /**
   * POST /api/rapidapi/geocode/validate - Validate a Portuguese address
   */
  app.post("/api/rapidapi/geocode/validate", async (req, res) => {
    try {
      const { address } = req.body;
      if (!address) {
        return res.status(400).json({ error: "Address required" });
      }

      const result = await rapidApiGeocode.validateAddress(address);
      res.json(result);
    } catch (error) {
      console.error("Address validation error:", error);
      res.status(500).json({ error: "Failed to validate address" });
    }
  });

  /**
   * POST /api/rapidapi/geocode/reverse - Reverse geocode coordinates
   */
  app.post("/api/rapidapi/geocode/reverse", async (req, res) => {
    try {
      const { latitude, longitude } = req.body;
      if (latitude === undefined || longitude === undefined) {
        return res.status(400).json({ error: "Latitude and longitude required" });
      }

      const result = await rapidApiGeocode.reverseGeocode(latitude, longitude);
      res.json(result);
    } catch (error) {
      console.error("Reverse geocoding error:", error);
      res.status(500).json({ error: "Failed to reverse geocode" });
    }
  });

  /**
   * POST /api/rapidapi/geocode/distance - Calculate distance between addresses
   */
  app.post("/api/rapidapi/geocode/distance", async (req, res) => {
    try {
      const { origin, destination } = req.body;
      if (!origin || !destination) {
        return res.status(400).json({ error: "Origin and destination required" });
      }

      const result = await rapidApiGeocode.calculateDistance(origin, destination);
      res.json(result);
    } catch (error) {
      console.error("Distance calculation error:", error);
      res.status(500).json({ error: "Failed to calculate distance" });
    }
  });

  /**
   * GET /api/rapidapi/geocode/nearby/:city - Get nearby cities
   */
  app.get("/api/rapidapi/geocode/nearby/:city", (req, res) => {
    try {
      const { city } = req.params;
      const { radius } = req.query;
      const radiusKm = radius ? parseInt(radius as string) : 20;

      const nearbyCities = rapidApiGeocode.getNearbyCities(city, radiusKm);
      res.json({ city, radius: radiusKm, nearbyCities });
    } catch (error) {
      res.status(500).json({ error: "Failed to get nearby cities" });
    }
  });

  // ============================================================
  // RAPIDAPI PROPERTY ENRICHMENT ENDPOINTS
  // ============================================================

  /**
   * POST /api/rapidapi/property/enrich - Enrich property with market data
   */
  app.post("/api/rapidapi/property/enrich", async (req, res) => {
    try {
      const { propertyId } = req.body;
      
      if (propertyId) {
        const property = await storage.getProperty(propertyId);
        if (!property) {
          return res.status(404).json({ error: "Property not found" });
        }

        const result = await rapidApiPropertyEnrich.enrichProperty(
          property.price,
          property.area,
          property.bedrooms,
          `${property.location}, ${property.city}`,
          property.type
        );
        
        return res.json({ property, enrichment: result });
      }

      const { price, area, bedrooms, location, propertyType } = req.body;
      if (!price || !area || !location) {
        return res.status(400).json({ error: "Price, area, and location required" });
      }

      const result = await rapidApiPropertyEnrich.enrichProperty(
        price,
        area,
        bedrooms || 0,
        location,
        propertyType || "apartment"
      );
      res.json(result);
    } catch (error) {
      console.error("Property enrichment error:", error);
      res.status(500).json({ error: "Failed to enrich property data" });
    }
  });

  /**
   * GET /api/rapidapi/property/:id/enrich - Enrich specific property
   */
  app.get("/api/rapidapi/property/:id/enrich", async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property) {
        return res.status(404).json({ error: "Property not found" });
      }

      const result = await rapidApiPropertyEnrich.enrichProperty(
        property.price,
        property.area,
        property.bedrooms,
        `${property.location}, ${property.city}`,
        property.type
      );

      res.json({
        property: {
          id: property.id,
          title: property.title,
          price: property.price,
          area: property.area,
          location: property.location,
        },
        enrichment: result,
      });
    } catch (error) {
      console.error("Property enrichment error:", error);
      res.status(500).json({ error: "Failed to enrich property" });
    }
  });

  /**
   * POST /api/rapidapi/property/valuation - Get property valuation estimate
   */
  app.post("/api/rapidapi/property/valuation", async (req, res) => {
    try {
      const { area, bedrooms, bathrooms, location, propertyType, condition } = req.body;
      if (!area || !location) {
        return res.status(400).json({ error: "Area and location required" });
      }

      const result = await rapidApiPropertyEnrich.getValuation(
        area,
        bedrooms || 0,
        bathrooms || 1,
        location,
        propertyType || "apartment",
        condition || "good"
      );
      res.json(result);
    } catch (error) {
      console.error("Valuation error:", error);
      res.status(500).json({ error: "Failed to get valuation" });
    }
  });

  /**
   * GET /api/rapidapi/property/:id/valuation - Get valuation for specific property
   */
  app.get("/api/rapidapi/property/:id/valuation", async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property) {
        return res.status(404).json({ error: "Property not found" });
      }

      const result = await rapidApiPropertyEnrich.getValuation(
        property.area,
        property.bedrooms,
        property.bathrooms,
        `${property.location}, ${property.city}`,
        property.type,
        "good"
      );

      res.json({
        property: {
          id: property.id,
          title: property.title,
          currentPrice: property.price,
          area: property.area,
        },
        ...result,
        priceDifference: result.valuation
          ? {
              amount: property.price - result.valuation.estimate,
              percentage: Math.round(((property.price - result.valuation.estimate) / result.valuation.estimate) * 100),
            }
          : null,
      });
    } catch (error) {
      console.error("Valuation error:", error);
      res.status(500).json({ error: "Failed to get valuation" });
    }
  });

  /**
   * POST /api/properties/:id/geocode - Geocode property address and update coordinates
   */
  app.post("/api/properties/:id/geocode", async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property) {
        return res.status(404).json({ error: "Property not found" });
      }

      const fullAddress = `${property.location}, ${property.city}, Portugal`;
      const geocodeResult = await rapidApiGeocode.geocodeAddress(fullAddress);

      if (geocodeResult.success && geocodeResult.coordinates) {
        res.json({
          success: true,
          property: property.id,
          geocode: geocodeResult,
          coordinates: {
            latitude: geocodeResult.coordinates.latitude,
            longitude: geocodeResult.coordinates.longitude,
          },
        });
      } else {
        res.json({
          success: false,
          error: geocodeResult.error || "Could not geocode address",
        });
      }
    } catch (error) {
      console.error("Property geocode error:", error);
      res.status(500).json({ error: "Failed to geocode property" });
    }
  });

  // ============================================================================
  // HEALTH CHECK & SYSTEM STATUS ROUTES
  // ============================================================================

  /**
   * GET /api/admin/health - Full system health check (admin only)
   */
  app.get("/api/admin/health", isAdminAuthenticated, async (req, res) => {
    try {
      const healthResult = await healthCheckService.runHealthCheck();
      res.json(healthResult);
    } catch (error) {
      console.error("Health check error:", error);
      res.status(500).json({ 
        status: "unhealthy",
        error: error instanceof Error ? error.message : "Health check failed"
      });
    }
  });

  /**
   * GET /api/admin/health/cached - Get cached health check result
   */
  app.get("/api/admin/health/cached", isAdminAuthenticated, async (req, res) => {
    try {
      const cachedResult = healthCheckService.getLastCheck();
      if (cachedResult) {
        res.json(cachedResult);
      } else {
        const healthResult = await healthCheckService.runHealthCheck();
        res.json(healthResult);
      }
    } catch (error) {
      console.error("Health check error:", error);
      res.status(500).json({ error: "Health check failed" });
    }
  });

  /**
   * GET /api/admin/environment - Get environment status
   */
  app.get("/api/admin/environment", isAdminAuthenticated, (req, res) => {
    try {
      const envStatus = healthCheckService.validateEnvironment();
      res.json(envStatus);
    } catch (error) {
      console.error("Environment check error:", error);
      res.status(500).json({ error: "Environment check failed" });
    }
  });

  /**
   * GET /api/health - Public health endpoint (basic status only)
   */
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      version: "1.0.0",
    });
  });

  /**
   * GET /api/admin/services/status - Get all services status
   */
  app.get("/api/admin/services/status", isAdminAuthenticated, async (req, res) => {
    try {
      const health = await healthCheckService.runHealthCheck();
      
      const servicesWithActions = health.services.map(service => ({
        ...service,
        actions: getServiceActions(service.name, service.status),
      }));

      res.json({
        overall: health.status,
        timestamp: health.timestamp,
        services: servicesWithActions,
        environment: health.environment,
      });
    } catch (error) {
      console.error("Services status error:", error);
      res.status(500).json({ error: "Failed to get services status" });
    }
  });

  // Helper function to get suggested actions for services
  function getServiceActions(serviceName: string, status: string): string[] {
    if (status === "operational") return [];
    
    const actions: Record<string, string[]> = {
      "OpenAI": [
        "Verificar AI_INTEGRATIONS_OPENAI_API_KEY",
        "Verificar AI_INTEGRATIONS_OPENAI_BASE_URL",
      ],
      "WhatsApp (RapidAPI)": [
        "Verificar RAPIDAPI_KEY",
        "Verificar WHATSAPP_PRODUCT_ID",
        "Verificar WHATSAPP_PHONE_ID",
      ],
      "Geocoding (RapidAPI)": [
        "Verificar RAPIDAPI_KEY (usando fallback local)",
      ],
      "Property Enrichment (RapidAPI)": [
        "Verificar RAPIDAPI_KEY (usando dados locais)",
      ],
      "Email (SMTP)": [
        "Configurar SMTP_USER ou EMAIL_USER",
        "Configurar SMTP_PASS ou EMAIL_PASS",
      ],
      "PostgreSQL Database": [
        "Verificar DATABASE_URL",
        "Verificar conexao com banco de dados",
      ],
    };

    return actions[serviceName] || ["Verificar configuracao do servico"];
  }

  app.get("/share/property/:id", async (req, res) => {
    try {
      const property = await storage.getProperty(req.params.id);
      if (!property) {
        return res.redirect("/properties");
      }

      const images = Array.isArray(property.images) ? property.images : [];
      const mainImage = images.length > 0 
        ? images[0] 
        : "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
      
      const price = new Intl.NumberFormat("pt-PT", {
        style: "currency",
        currency: "EUR",
        maximumFractionDigits: 0,
      }).format(property.price || 0);

      const typologyLabel = property.bedrooms ? `T${property.bedrooms}` : "";
      const locationLabel = [property.location, property.city].filter(Boolean).join(", ");
      const areaLabel = property.area ? `${property.area}m²` : "";
      const bedroomsLabel = property.bedrooms ? `${property.bedrooms} quartos` : "";
      const bathroomsLabel = property.bathrooms ? `${property.bathrooms} casas de banho` : "";

      const ogTitle = [typologyLabel, locationLabel].filter(Boolean).join(" em ") 
        + ` — ${price} | Imobit`;

      const detailsParts = [bedroomsLabel, bathroomsLabel, areaLabel].filter(Boolean).join(" • ");
      const shortDescription = property.description
        ? property.description.substring(0, 160)
        : `${property.title} — ${price}`;
      const ogDescription = detailsParts 
        ? `${detailsParts}\n${shortDescription}`
        : shortDescription;

      const baseUrl = `${req.protocol}://${req.get("host")}`;
      const shareUrl = `${baseUrl}/share/property/${property.id}`;
      const propertyUrl = `${baseUrl}/properties/${property.id}`;

      const schemaOrg = {
        "@context": "https://schema.org",
        "@type": "RealEstateListing",
        "name": property.title,
        "description": shortDescription,
        "url": propertyUrl,
        "image": images.slice(0, 5),
        "offers": {
          "@type": "Offer",
          "price": property.price,
          "priceCurrency": "EUR",
          "availability": "https://schema.org/InStock"
        },
        "address": {
          "@type": "PostalAddress",
          "streetAddress": property.location || "",
          "addressLocality": property.city || "Setúbal",
          "addressRegion": property.state || "Setúbal",
          "addressCountry": "PT"
        },
        "floorSize": property.area ? {
          "@type": "QuantitativeValue",
          "value": property.area,
          "unitCode": "MTK"
        } : undefined,
        "numberOfRooms": property.bedrooms || undefined,
        "brand": {
          "@type": "Brand",
          "name": "Imobit - Central de Imóveis"
        }
      };

      const html = `<!DOCTYPE html>
<html lang="pt-PT">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${ogTitle.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</title>
  <meta name="description" content="${ogDescription.replace(/"/g, '&quot;').replace(/\n/g, ' ')}">

  <!-- Open Graph — Facebook / WhatsApp / LinkedIn -->
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Imobit - Central de Imóveis">
  <meta property="og:locale" content="pt_PT">
  <meta property="og:title" content="${ogTitle.replace(/"/g, '&quot;')}">
  <meta property="og:description" content="${ogDescription.replace(/"/g, '&quot;').replace(/\n/g, ' ')}">
  <meta property="og:image" content="${mainImage}">
  <meta property="og:image:secure_url" content="${mainImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${(property.title || "").replace(/"/g, '&quot;')} - ${price}">
  <meta property="og:url" content="${shareUrl}">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${ogTitle.replace(/"/g, '&quot;')}">
  <meta name="twitter:description" content="${ogDescription.replace(/"/g, '&quot;').replace(/\n/g, ' ')}">
  <meta name="twitter:image" content="${mainImage}">
  <meta name="twitter:image:alt" content="${(property.title || "").replace(/"/g, '&quot;')}">

  <!-- Schema.org -->
  <script type="application/ld+json">${JSON.stringify(schemaOrg)}</script>

  <meta http-equiv="refresh" content="0;url=${propertyUrl}">
  <style>
    body { font-family: sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #0f1117; color: #fff; text-align: center; padding: 2rem; }
    .card { max-width: 480px; }
    img { width: 100%; border-radius: 12px; margin-bottom: 1rem; }
    h1 { font-size: 1.4rem; margin: 0 0 .5rem; }
    p { color: #aaa; margin: 0 0 1.5rem; }
    .price { font-size: 1.8rem; font-weight: 700; color: #3b82f6; margin: .5rem 0; }
    a { display: inline-block; background: #3b82f6; color: #fff; padding: .75rem 1.5rem; border-radius: 8px; text-decoration: none; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <img src="${mainImage}" alt="${(property.title || "").replace(/"/g, '&quot;')}" onerror="this.style.display='none'">
    <h1>${(property.title || "").replace(/</g, '&lt;')}</h1>
    <div class="price">${price}</div>
    <p>${locationLabel}${detailsParts ? " &bull; " + detailsParts.replace(/"/g, '&quot;') : ""}</p>
    <a href="${propertyUrl}">Ver Imóvel</a>
  </div>
</body>
</html>`;

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(html);
    } catch (error) {
      console.error("Error generating share page:", error);
      res.redirect("/properties");
    }
  });

  // ============= Blog Endpoints =============
  app.get("/api/blog-image/*", async (req, res) => {
    try {
      const filename = req.params[0];
      const bucketId = process.env.DEFAULT_OBJECT_STORAGE_BUCKET_ID;
      if (!bucketId || !filename) {
        return res.status(404).json({ message: "Not found" });
      }
      const { objectStorageClient } = await import("./objectStorage");
      const bucket = objectStorageClient.bucket(bucketId);
      const file = bucket.file(`public/blog-images/${filename}`);
      const [exists] = await file.exists();
      if (!exists) return res.status(404).json({ message: "Image not found" });
      const [meta] = await file.getMetadata();
      res.set({
        "Content-Type": (meta.contentType as string) || "image/jpeg",
        "Cache-Control": "public, max-age=31536000",
      });
      file.createReadStream().pipe(res);
    } catch (err) {
      console.error("[blog-image] serve error:", err);
      res.status(500).json({ message: "Error serving image" });
    }
  });

  app.get("/api/blog", async (req, res) => {
    try {
      const category = req.query.category as string | undefined;
      const posts = await storage.getAllBlogPosts(category);
      res.json(posts);
    } catch (error) {
      console.error("Error fetching blog posts:", error);
      res.status(500).json({ message: "Failed to fetch blog posts" });
    }
  });

  app.get("/api/blog/:id", async (req, res) => {
    try {
      const post = await storage.getBlogPost(req.params.id);
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }
      res.json(post);
    } catch (error) {
      console.error("Error fetching blog post:", error);
      res.status(500).json({ message: "Failed to fetch blog post" });
    }
  });

  app.post("/api/blog/generate", isAdminAuthenticated, async (req, res) => {
    try {
      const { category } = req.body;
      if (!category || !["pulso", "radar", "guia"].includes(category)) {
        return res.status(400).json({ message: "Category must be 'pulso', 'radar' or 'guia'" });
      }
      const post = await generateBlogPost(category);
      res.json(post);
    } catch (error) {
      console.error("Error generating blog post:", error);
      res.status(500).json({ message: "Failed to generate blog post" });
    }
  });

  app.post("/api/blog/:id/regenerate-image", isAdminAuthenticated, async (req, res) => {
    try {
      const post = await storage.getBlogPost(req.params.id);
      if (!post) return res.status(404).json({ message: "Post não encontrado" });
      const newImage = await generateDalleImage(post.title, post.category);
      if (!newImage) {
        return res.status(503).json({ message: "OpenAI não configurado ou indisponível" });
      }
      const updated = await storage.updateBlogPostImage(post.id, newImage);
      res.json({ imageUrl: newImage, post: updated });
    } catch (error) {
      console.error("Error regenerating blog image:", error);
      res.status(500).json({ message: "Erro ao regenerar imagem" });
    }
  });

  app.post("/api/blog/regenerate-all-images", isAdminAuthenticated, async (req, res) => {
    try {
      const allPosts = await storage.getAllBlogPosts();
      const results: { id: string; title: string; success: boolean; imageUrl?: string }[] = [];
      for (const post of allPosts) {
        try {
          const newImage = await generateDalleImage(post.title, post.category);
          if (newImage) {
            await storage.updateBlogPostImage(post.id, newImage);
            results.push({ id: post.id, title: post.title, success: true, imageUrl: newImage });
          } else {
            results.push({ id: post.id, title: post.title, success: false });
          }
        } catch (err) {
          results.push({ id: post.id, title: post.title, success: false });
        }
      }
      res.json({ updated: results.filter(r => r.success).length, total: allPosts.length, results });
    } catch (error) {
      console.error("Error regenerating all blog images:", error);
      res.status(500).json({ message: "Erro ao regenerar imagens" });
    }
  });

  app.post("/api/blog/seed", isAdminAuthenticated, async (req, res) => {
    try {
      const existing = await storage.getAllBlogPosts();
      if (existing.length >= 10) {
        return res.json({ message: "Blog already has posts", count: existing.length });
      }
      const count = await seedBlogPosts();
      res.json({ message: `Seeded ${count} blog posts`, count });
    } catch (error) {
      console.error("Error seeding blog:", error);
      res.status(500).json({ message: "Failed to seed blog posts" });
    }
  });

  // ============================================================
  // EDITORIAL CALENDAR ROUTES
  // ============================================================
  app.get("/api/editorial", isAdminAuthenticated, async (req, res) => {
    try {
      const { db } = await import("./db");
      const { editorialPosts } = await import("../shared/schema");
      const posts = await db.select().from(editorialPosts).orderBy(editorialPosts.dayNumber);
      res.json(posts);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/editorial/:id/publish", isAdminAuthenticated, async (req, res) => {
    try {
      const { db } = await import("./db");
      const { editorialPosts } = await import("../shared/schema");
      const { eq } = await import("drizzle-orm");
      const [post] = await db.select().from(editorialPosts).where(eq(editorialPosts.id, req.params.id));
      if (!post) return res.status(404).json({ message: "Post nao encontrado" });
      const { seedEditorialCalendar } = await import("./editorial-calendar");
      const accessToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
      const pageId = "936061776251283";
      if (!accessToken) return res.status(400).json({ message: "FACEBOOK_PAGE_ACCESS_TOKEN nao configurado" });
      const message = `${post.copyText}\n\n${post.hashtags}`;
      const fbRes = await fetch(`https://graph.facebook.com/v18.0/${pageId}/feed`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ message, access_token: accessToken }).toString(),
      });
      const data = await fbRes.json() as any;
      if (data.id) {
        await db.update(editorialPosts).set({ status: "posted", facebookPostId: data.id, postedAt: new Date() }).where(eq(editorialPosts.id, post.id));
        return res.json({ success: true, facebookPostId: data.id });
      }
      await db.update(editorialPosts).set({ status: "failed", errorMessage: JSON.stringify(data) }).where(eq(editorialPosts.id, post.id));
      res.status(500).json({ message: "Erro Facebook", detail: data });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.patch("/api/editorial/:id", isAdminAuthenticated, async (req, res) => {
    try {
      const { db } = await import("./db");
      const { editorialPosts } = await import("../shared/schema");
      const { eq } = await import("drizzle-orm");
      const [updated] = await db.update(editorialPosts).set(req.body).where(eq(editorialPosts.id, req.params.id)).returning();
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.delete("/api/editorial/:id/reset", isAdminAuthenticated, async (req, res) => {
    try {
      const { db } = await import("./db");
      const { editorialPosts } = await import("../shared/schema");
      const { eq } = await import("drizzle-orm");
      await db.update(editorialPosts).set({ status: "pending", facebookPostId: null, postedAt: null, errorMessage: null }).where(eq(editorialPosts.id, req.params.id));
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.post("/api/editorial/reset-failed", isAdminAuthenticated, async (req, res) => {
    try {
      const { resetFailedPosts } = await import("./editorial-calendar");
      const count = await resetFailedPosts();
      res.json({ success: true, count, message: `${count} posts falhados resetados para pendente` });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // Start periodic health checks (every 5 minutes)
  healthCheckService.startPeriodicChecks(300000);

  // Seed blog posts if none exist, then start scheduler
  (async () => {
    try {
      const existingPosts = await storage.getAllBlogPosts();
      if (existingPosts.length === 0) {
        console.log("[Blog] No posts found, seeding initial blog content...");
        const count = await seedBlogPosts();
        console.log(`[Blog] Seeded ${count} blog posts successfully`);
      } else {
        console.log(`[Blog] Found ${existingPosts.length} existing blog posts`);
      }
    } catch (error) {
      console.error("[Blog] Error checking/seeding blog posts:", error);
    }
  })();

  // Blog scheduler disabled — using Soro for blog content
  // startBlogScheduler();

  // ============================================================
  // FRANCHISE ROUTES (Rede Imobit)
  // ============================================================
  app.get("/api/franchises", async (req, res) => {
    try {
      const allFranchises = await storage.getAllFranchises();
      res.json(allFranchises);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch franchises" });
    }
  });

  app.get("/api/franchises/:idOrSlug", async (req, res) => {
    try {
      const { idOrSlug } = req.params;
      let franchise = await storage.getFranchiseBySlug(idOrSlug);
      if (!franchise) franchise = await storage.getFranchise(idOrSlug);
      if (!franchise) return res.status(404).json({ error: "Franchise not found" });
      res.json(franchise);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch franchise" });
    }
  });

  app.post("/api/franchises", isAdminAuthenticated, async (req, res) => {
    try {
      const franchise = await storage.createFranchise(req.body);
      res.json(franchise);
    } catch (error) {
      res.status(500).json({ error: "Failed to create franchise" });
    }
  });

  app.put("/api/franchises/:id", isAdminAuthenticated, async (req, res) => {
    try {
      const franchise = await storage.updateFranchise(req.params.id, req.body);
      res.json(franchise);
    } catch (error) {
      res.status(500).json({ error: "Failed to update franchise" });
    }
  });

  app.delete("/api/franchises/:id", isAdminAuthenticated, async (req, res) => {
    try {
      await storage.deleteFranchise(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete franchise" });
    }
  });

  // Combined marketplace: all active properties with franchise info
  app.get("/api/rede/properties", async (req, res) => {
    try {
      const { country, minPrice, maxPrice, type, limit } = req.query;
      const allFranchises = await storage.getAllFranchises();
      const allProperties = await storage.getAllProperties();

      // Attach franchise info to each property
      const withFranchise = allProperties
        .filter(p => p.status === "available")
        .map(p => {
          const franchise = allFranchises.find(f => f.id === p.franchiseId) || 
                           allFranchises.find(f => f.isHeadquarters) ||
                           allFranchises[0];
          return { ...p, franchise };
        })
        .filter(p => !country || p.franchise?.countryCode === country);

      const filtered = withFranchise
        .filter(p => !minPrice || p.price >= Number(minPrice))
        .filter(p => !maxPrice || p.price <= Number(maxPrice))
        .filter(p => !type || p.type === type)
        .slice(0, limit ? Number(limit) : 100);

      res.json(filtered);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch rede properties" });
    }
  });

  // ============================================================
  // STRIPE CHECKOUT FOR FRANCHISES
  // ============================================================

  app.get("/api/stripe/publishable-key", async (_req, res) => {
    try {
      const { getStripePublishableKey } = await import("./stripeClient");
      const key = await getStripePublishableKey();
      res.json({ publishableKey: key });
    } catch (error) {
      res.status(500).json({ error: "Stripe not configured" });
    }
  });

  const FRANCHISE_PRODUCTS_FALLBACK = [
    {
      product_id: "prod_UGGJUFUqG4FsjO",
      product_name: "Franquia Imobit",
      product_description: "Franquia Digital Imobit - Plataforma imobiliaria com IA, marketplace internacional, painel do franqueado, e suporte completo.",
      product_metadata: { category: "franchise", includes: "platform,ai-agent,marketplace,dashboard,support", market: "real-estate" },
      price_id: "price_1THjn2RH8XuIpEo9ux6nXJ5R",
      unit_amount: 399900,
      currency: "eur",
      recurring: { interval: "year", interval_count: 1, usage_type: "licensed" },
    },
    {
      product_id: "prod_UGGJUFUqG4FsjO",
      product_name: "Franquia Imobit",
      product_description: "Franquia Digital Imobit - Plataforma imobiliaria com IA, marketplace internacional, painel do franqueado, e suporte completo.",
      product_metadata: { category: "franchise", includes: "platform,ai-agent,marketplace,dashboard,support", market: "real-estate" },
      price_id: "price_1THjn2RH8XuIpEo92RI7JCTr",
      unit_amount: 49900,
      currency: "eur",
      recurring: { interval: "month", interval_count: 1, usage_type: "licensed" },
    },
  ];

  app.get("/api/stripe/products", async (_req, res) => {
    try {
      const { getUncachableStripeClient } = await import("./stripeClient");
      const stripe = await getUncachableStripeClient();

      const products = await stripe.products.search({
        query: "name:'Franquia Imobit' AND active:'true'"
      });

      if (products.data.length === 0) {
        return res.json(FRANCHISE_PRODUCTS_FALLBACK);
      }

      const product = products.data[0];
      const prices = await stripe.prices.list({
        product: product.id,
        active: true,
      });

      const rows = prices.data.map(pr => ({
        product_id: product.id,
        product_name: product.name,
        product_description: product.description,
        product_metadata: product.metadata,
        price_id: pr.id,
        unit_amount: pr.unit_amount,
        currency: pr.currency,
        recurring: pr.recurring,
      }));

      res.json(rows);
    } catch (error: any) {
      console.error("Stripe products error:", error.message);
      res.json(FRANCHISE_PRODUCTS_FALLBACK);
    }
  });

  app.post("/api/stripe/checkout", async (req, res) => {
    try {
      const checkoutSchema = z.object({
        priceId: z.string().min(1),
        franchiseName: z.string().min(1).max(200),
        franchiseeEmail: z.string().email(),
        franchiseePhone: z.string().max(30).optional(),
      });
      const parsed = checkoutSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid data", details: parsed.error.flatten() });
      }
      const { priceId, franchiseName, franchiseeEmail, franchiseePhone } = parsed.data;

      const VALID_PRICE_IDS = [
        "price_1THjn2RH8XuIpEo9ux6nXJ5R",
        "price_1THjn2RH8XuIpEo92RI7JCTr",
      ];
      if (!VALID_PRICE_IDS.includes(priceId)) {
        return res.status(400).json({ error: "Invalid price for franchise subscription" });
      }

      const { getUncachableStripeClient } = await import("./stripeClient");
      const stripe = await getUncachableStripeClient();

      const baseUrl = `https://${req.get("host")}`;
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [{ price: priceId, quantity: 1 }],
        mode: "subscription",
        success_url: `${baseUrl}/franquia/sucesso?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/franquia`,
        metadata: {
          franchiseName,
          franchiseeEmail,
          franchiseePhone: franchiseePhone || "",
        },
        customer_email: franchiseeEmail,
      });

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Stripe checkout error:", error.message);
      res.status(500).json({ error: "Failed to create checkout session" });
    }
  });

  app.get("/api/stripe/checkout-session/:sessionId", async (req, res) => {
    try {
      const sessionId = req.params.sessionId;
      if (!sessionId || !sessionId.startsWith("cs_")) {
        return res.status(400).json({ error: "Invalid session" });
      }
      const { getUncachableStripeClient } = await import("./stripeClient");
      const stripe = await getUncachableStripeClient();
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      res.json({
        status: session.payment_status,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to retrieve session" });
    }
  });

  // Franchise metrics for admin panel
  app.get("/api/franchises/:id/metrics", isAdminAuthenticated, async (req, res) => {
    try {
      const franchise = await storage.getFranchise(req.params.id);
      if (!franchise) return res.status(404).json({ error: "Not found" });

      const properties = await storage.getPropertiesByFranchise(req.params.id);
      const allLeads = await storage.getAllLeads();

      res.json({
        franchise,
        totalProperties: properties.length,
        availableProperties: properties.filter(p => p.status === "available").length,
        totalLeads: allLeads.length,
        monthlyRevenue: franchise.monthlyFee,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch metrics" });
    }
  });

  // ============================================================
  // SAVED SEARCHES (Pesquisas Guardadas com Alertas)
  // ============================================================
  app.get("/api/admin/saved-searches", isAdminAuthenticated, async (_req, res) => {
    try {
      const searches = await storage.getSavedSearches();
      res.json(searches);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar pesquisas guardadas" });
    }
  });

  app.post("/api/saved-searches", async (req, res) => {
    try {
      const { phone, name, email, zone, propertyType, typology, priceMin, priceMax, areaMin } = req.body;
      if (!phone || typeof phone !== "string" || phone.length < 9) {
        return res.status(400).json({ error: "Telefone obrigatório (mínimo 9 dígitos)" });
      }
      const parsedPriceMin = priceMin ? Number(priceMin) : undefined;
      const parsedPriceMax = priceMax ? Number(priceMax) : undefined;
      const parsedAreaMin = areaMin ? Number(areaMin) : undefined;
      if ((parsedPriceMin !== undefined && isNaN(parsedPriceMin)) ||
          (parsedPriceMax !== undefined && isNaN(parsedPriceMax)) ||
          (parsedAreaMin !== undefined && isNaN(parsedAreaMin))) {
        return res.status(400).json({ error: "Valores numéricos inválidos" });
      }
      const search = await storage.createSavedSearch({
        phone, name: name || undefined, email: email || undefined,
        zone: zone || undefined,
        propertyType: propertyType || undefined,
        typology: typology || undefined,
        priceMin: parsedPriceMin,
        priceMax: parsedPriceMax,
        areaMin: parsedAreaMin,
        active: true,
      });
      res.json({ id: search.id, active: search.active, createdAt: search.createdAt });
    } catch (error) {
      res.status(500).json({ error: "Erro ao guardar pesquisa" });
    }
  });

  app.delete("/api/admin/saved-searches/:id", isAdminAuthenticated, async (req, res) => {
    try {
      await storage.deleteSavedSearch(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao eliminar pesquisa" });
    }
  });

  // ============================================================
  // CONVERSION FUNNEL (Funil de Conversão)
  // ============================================================
  app.get("/api/admin/conversion-funnel", isAdminAuthenticated, async (req, res) => {
    try {
      const days = req.query.days ? Number(req.query.days) : 30;
      const funnel = await storage.getConversionFunnel(days);
      res.json(funnel);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar funil" });
    }
  });

  const VALID_EVENT_TYPES = ["page_view", "property_view", "whatsapp_click", "lead_created", "appointment_booked", "sale_completed"];
  app.post("/api/conversion-event", async (req, res) => {
    try {
      const { eventType, propertyId, phone, sessionId, metadata } = req.body;
      if (!eventType || !VALID_EVENT_TYPES.includes(eventType)) {
        return res.status(400).json({ error: "eventType inválido" });
      }
      await storage.createConversionEvent({
        eventType,
        propertyId: propertyId || undefined,
        phone: phone || undefined,
        sessionId: sessionId || req.sessionID || undefined,
        metadata: metadata || undefined,
      });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao registar evento" });
    }
  });

  // ============================================================
  // FOLLOW-UP ACTIONS (Follow-up Automático)
  // ============================================================
  app.get("/api/admin/follow-ups", isAdminAuthenticated, async (req, res) => {
    try {
      const status = req.query.status as string | undefined;
      const actions = await storage.getFollowUpActions(status);
      res.json(actions);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar follow-ups" });
    }
  });

  app.get("/api/admin/cold-leads", isAdminAuthenticated, async (req, res) => {
    try {
      const hours = req.query.hours ? Number(req.query.hours) : 48;
      const coldLeads = await storage.getColdLeads(hours);
      res.json(coldLeads);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar leads frios" });
    }
  });

  app.post("/api/admin/follow-ups/:id/execute", isAdminAuthenticated, async (req, res) => {
    try {
      const action = await storage.updateFollowUpAction(req.params.id, {
        status: "executed",
        executedAt: new Date(),
      });
      if (!action) return res.status(404).json({ error: "Follow-up não encontrado" });
      res.json(action);
    } catch (error) {
      res.status(500).json({ error: "Erro ao executar follow-up" });
    }
  });

  app.post("/api/admin/follow-ups/:id/dismiss", isAdminAuthenticated, async (req, res) => {
    try {
      const action = await storage.updateFollowUpAction(req.params.id, { status: "dismissed" });
      if (!action) return res.status(404).json({ error: "Follow-up não encontrado" });
      res.json(action);
    } catch (error) {
      res.status(500).json({ error: "Erro ao dispensar follow-up" });
    }
  });

  // ─── CHATFUEL INTEGRATION ────────────────────────────────────────────────────
  {
    const {
      handleSearchProperties,
      handleSaveLead,
      handleDailySend,
      handleGetProperties,
      handleAskCaique,
      handleBookAppointment,
      ensureChatfuelLeadsTable,
      CHATFUEL_DAILY_TOKEN,
    } = await import("./chatfuel-service");

    // Ensure table exists on startup
    ensureChatfuelLeadsTable().catch(console.error);

    // POST /api/chatfuel/search-properties
    app.post("/api/chatfuel/search-properties", async (req, res) => {
      try {
        const result = await handleSearchProperties(req.body);
        res.json(result);
      } catch (err: any) {
        console.error("[Chatfuel] search-properties error:", err.message);
        res.json({ messages: [{ text: "Erro ao pesquisar imóveis. Tente novamente." }] });
      }
    });

    // POST /api/chatfuel/save-lead
    app.post("/api/chatfuel/save-lead", async (req, res) => {
      try {
        const result = await handleSaveLead(req.body);
        res.json(result);
      } catch (err: any) {
        console.error("[Chatfuel] save-lead error:", err.message);
        res.json({ messages: [{ text: "Erro ao guardar perfil. Tente novamente." }] });
      }
    });

    // POST /api/chatfuel/daily-send  (protected by token)
    app.post("/api/chatfuel/daily-send", async (req, res) => {
      try {
        const auth = req.headers.authorization || "";
        const token = auth.replace("Bearer ", "").trim();
        if (!token || token !== CHATFUEL_DAILY_TOKEN) {
          return res.status(401).json({ error: "Token inválido" });
        }
        const result = await handleDailySend();
        res.json(result);
      } catch (err: any) {
        console.error("[Chatfuel] daily-send error:", err.message);
        res.status(500).json({ error: "Erro no envio diário" });
      }
    });

    // GET /api/chatfuel/properties
    app.get("/api/chatfuel/properties", async (req, res) => {
      try {
        const result = await handleGetProperties(req.query);
        res.json(result);
      } catch (err: any) {
        console.error("[Chatfuel] properties error:", err.message);
        res.status(500).json({ error: "Erro ao obter imóveis" });
      }
    });

    // POST /api/chatfuel/ask-caique  (Caique IA fallback for free-form questions)
    app.post("/api/chatfuel/ask-caique", async (req, res) => {
      try {
        const result = await handleAskCaique(req.body);
        res.json(result);
      } catch (err: any) {
        console.error("[Chatfuel] ask-caique error:", err.message);
        res.json({ messages: [{ text: "Erro ao processar a sua pergunta. Tente novamente." }] });
      }
    });

    // POST /api/chatfuel/book-appointment  (visit booking)
    app.post("/api/chatfuel/book-appointment", async (req, res) => {
      try {
        const result = await handleBookAppointment(req.body);
        res.json(result);
      } catch (err: any) {
        console.error("[Chatfuel] book-appointment error:", err.message);
        res.json({ messages: [{ text: "Erro ao registar o pedido de visita. Tente novamente." }] });
      }
    });
  }
  // ─── END CHATFUEL ─────────────────────────────────────────────────────────────

  return httpServer;
}
