import { storage } from "./storage";
import type { Property } from "@shared/schema";

const REMINDER_INTERVAL_MS = 3 * 60 * 60 * 1000;
const IMOBIT_PHONE = "912000000";
const IMOBIT_NAME = "Imobit";

let reminderTimer: ReturnType<typeof setInterval> | null = null;
let lastPostedPropertyIds: Set<string> = new Set();

export async function postPropertyToMarketplace(property: Property) {
  const priceStr = property.price
    ? `${property.price.toLocaleString("pt-PT")} EUR`
    : "";

  const typeName =
    property.propertyType === "apartment"
      ? "Apartamento"
      : property.propertyType === "house"
        ? "Moradia"
        : property.propertyType === "land"
          ? "Terreno"
          : property.propertyType === "commercial"
            ? "Comercial"
            : property.propertyType || "Imovel";

  const bedroomStr = property.bedrooms ? `T${property.bedrooms}` : "";
  const areaStr = property.area ? `${property.area}m2` : "";

  const parts = [
    property.isAuction ? "LEILAO" : "",
    typeName,
    bedroomStr,
    property.location ? `em ${property.location}` : "",
    property.city ? `(${property.city})` : "",
    areaStr ? `com ${areaStr}` : "",
    priceStr ? `por ${priceStr}` : "",
  ].filter(Boolean);

  const message = property.isAuction
    ? `Oportunidade de leilao! ${property.title}. Nao perca esta oportunidade unica.`
    : `Novo imovel disponivel: ${property.title}. Contacte-nos para mais informacoes.`;

  await storage.createCommunityListing({
    type: "vendo",
    name: IMOBIT_NAME,
    phone: IMOBIT_PHONE,
    location: property.location || property.city || null,
    propertyType: `${typeName}${bedroomStr ? ` ${bedroomStr}` : ""}`,
    budget: priceStr || null,
    message,
    status: "active",
    isAutoPost: true,
    sourcePropertyId: property.id,
    matchedPropertyIds: "[]",
  });

  console.log(
    `[Auto-Reminder] Posted property "${property.title}" (${property.id}) to marketplace`,
  );
}

async function runAutoReminder() {
  try {
    console.log("[Auto-Reminder] Running scheduled property reminder...");

    const allProperties = await storage.getAllProperties();
    if (allProperties.length === 0) {
      console.log("[Auto-Reminder] No properties in catalog, skipping.");
      return;
    }

    const auctionProperties = allProperties.filter((p) => p.isAuction);
    const regularProperties = allProperties.filter((p) => !p.isAuction);

    const candidates =
      auctionProperties.length > 0
        ? [...auctionProperties, ...regularProperties]
        : regularProperties;

    const unposted = candidates.filter(
      (p) => !lastPostedPropertyIds.has(p.id),
    );
    const toPost =
      unposted.length > 0 ? unposted.slice(0, 3) : candidates.slice(0, 3);

    if (unposted.length === 0) {
      lastPostedPropertyIds.clear();
    }

    let posted = 0;
    for (const property of toPost) {
      try {
        await postPropertyToMarketplace(property);
        lastPostedPropertyIds.add(property.id);
        posted++;
      } catch (err) {
        console.error(
          `[Auto-Reminder] Failed to post property ${property.id}:`,
          err,
        );
      }
    }

    console.log(
      `[Auto-Reminder] Posted ${posted} properties to marketplace. Next run in 3 hours.`,
    );
  } catch (error) {
    console.error("[Auto-Reminder] Error running auto reminder:", error);
  }
}

export function startAutoReminder() {
  if (reminderTimer) {
    clearInterval(reminderTimer);
  }

  console.log(
    "[Auto-Reminder] Starting auto-reminder service (every 3 hours)",
  );

  setTimeout(() => {
    runAutoReminder();
  }, 10000);

  reminderTimer = setInterval(runAutoReminder, REMINDER_INTERVAL_MS);
}

export function stopAutoReminder() {
  if (reminderTimer) {
    clearInterval(reminderTimer);
    reminderTimer = null;
    console.log("[Auto-Reminder] Stopped auto-reminder service");
  }
}
