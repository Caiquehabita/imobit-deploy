import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "@shared/schema";

// Configure WebSocket for Neon
neonConfig.webSocketConstructor = ws;

let db: ReturnType<typeof drizzle>;
let pool: Pool | undefined;

// Always use Neon PostgreSQL when DATABASE_URL is set
if (process.env.DATABASE_URL) {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
  pool.on("error", (err) => {
    console.warn("[DB] Pool error (non-fatal):", err.message);
  });
  db = drizzle({ client: pool, schema });
  console.log("✅ Database: Connected to Neon PostgreSQL");
} else {
  // Fallback: Create a minimal mock for development without database
  console.warn("⚠️ DATABASE_URL not set - some features may not work");
  
  // Create a placeholder that will throw helpful errors
  const mockDb = new Proxy({} as any, {
    get: (target, prop) => {
      return () => {
        throw new Error(`Database not configured. Set DATABASE_URL environment variable.`);
      };
    },
  });
  db = mockDb as any;
}

export { db, pool };
