import express, { type Request, Response, NextFunction } from "express";
import compression from "compression";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import path from "path";
import { startAutoReminder } from "./auto-reminder-service";
import { startSocialAutoPost } from "./social-auto-post";
import { startDailyReports } from "./owner-daily-report";
import { startEditorialCalendarService } from "./editorial-calendar";
import { startAutoFollowUpService } from "./auto-followup";
import { WebhookHandlers } from "./webhookHandlers";
import cron from "node-cron";

// Prevent crashes only from known transient Neon DB errors; fail fast on everything else
const isTransientDbError = (msg: string) =>
  msg.includes("endpoint has been disabled") ||
  msg.includes("ECONNRESET") ||
  msg.includes("Connection terminated") ||
  msg.includes("terminating connection due to administrator command");

process.on("unhandledRejection", (reason: any) => {
  const msg = reason?.message || String(reason);
  if (isTransientDbError(msg)) {
    console.warn("[DB] Neon endpoint temporarily unavailable - will retry on next request");
    return;
  }
  console.error("[unhandledRejection]", reason);
});
process.on("uncaughtException", (err: any) => {
  const msg = err?.message || String(err);
  if (isTransientDbError(msg)) {
    console.warn("[DB] Transient DB error in sync context (non-fatal):", msg);
    return;
  }
  console.error("[uncaughtException - exiting]", err);
  process.exit(1);
});

const app = express();

app.use(compression({ level: 6, threshold: 512 }));

app.use((req, res, next) => {
  if (req.path.startsWith('/assets/') || req.path.match(/\.(js|css|woff2?|ttf|otf|eot|svg|png|jpg|jpeg|gif|ico|webp)$/)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }
  next();
});

const apiCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_PATHS = new Set([
  '/api/properties',
  '/api/properties/featured',
  '/api/properties/auction',
  '/api/community-listings',
  '/api/blog',
  '/api/stripe/products',
  '/api/stripe/publishable-key',
]);
const CACHE_TTL = 60000;

app.use((req, res, next) => {
  if (req.method !== 'GET') return next();
  const cacheKey = req.originalUrl || req.url;
  const basePath = cacheKey.split('?')[0];
  if (!CACHE_PATHS.has(basePath)) return next();

  const cached = apiCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    return res.json(cached.data);
  }

  const origJson = res.json.bind(res);
  res.json = function(body: any) {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      apiCache.set(cacheKey, { data: body, timestamp: Date.now() });
    }
    res.setHeader('X-Cache', 'MISS');
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    return origJson(body);
  };
  next();
});

app.use("/attached_assets", express.static(path.join(process.cwd(), "attached_assets")));

app.post(
  '/api/stripe/webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const signature = req.headers['stripe-signature'];
    if (!signature) {
      return res.status(400).json({ error: 'Missing stripe-signature' });
    }
    try {
      const sig = Array.isArray(signature) ? signature[0] : signature;
      await WebhookHandlers.processWebhook(req.body as Buffer, sig);
      res.status(200).json({ received: true });
    } catch (error: any) {
      console.error('Webhook error:', error.message);
      res.status(400).json({ error: 'Webhook processing error' });
    }
  }
);

declare module 'http' {
  interface IncomingMessage {
    rawBody: unknown
  }
}
app.use(express.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    if (!res.headersSent) {
      res.status(status).json({ message });
    }
    console.error(`[express-error] ${req.method} ${req.path} ${status}:`, err);
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, async () => {
    log(`serving on port ${port}`);
    startAutoReminder();
    startSocialAutoPost();
    startDailyReports();
    startEditorialCalendarService();
    startAutoFollowUpService();

    // Chatfuel daily send — todos os dias às 09:00 hora de Lisboa
    cron.schedule("0 9 * * *", async () => {
      console.log("[Chatfuel-Cron] Iniciando envio diário automático...");
      try {
        const { handleDailySend } = await import("./chatfuel-service");
        const result = await handleDailySend();
        console.log(`[Chatfuel-Cron] Concluído: ${result.sent} enviados, ${result.skipped} ignorados`);
      } catch (err: any) {
        console.error("[Chatfuel-Cron] Erro no envio diário:", err.message);
      }
    }, { timezone: "Europe/Lisbon" });
    console.log("[Chatfuel-Cron] Envio diário agendado para 09:00 Lisboa");

    try {
      const { runMigrations } = await import('stripe-replit-sync');
      const { getStripeSync } = await import('./stripeClient');

      log('Initializing Stripe...');
      await runMigrations({ databaseUrl: process.env.DATABASE_URL!, schema: 'stripe' });

      const stripeSync = await getStripeSync();
      if (stripeSync) {
        const webhookBaseUrl = process.env.IMOBIT_BASE_URL || `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}`;
        await stripeSync.findOrCreateManagedWebhook(`${webhookBaseUrl}/api/stripe/webhook`);

        stripeSync.syncBackfill()
          .then(() => log('Stripe data synced'))
          .catch((err: any) => console.warn('[Stripe] Sync backfill skipped:', err.message));

        log('Stripe fully initialized with sync');
      } else {
        log('Stripe initialized (basic mode — sync disabled due to restricted key permissions)');
      }
    } catch (error: any) {
      console.warn('[Stripe] Init skipped (non-blocking):', error.message);
    }
  });
})();
