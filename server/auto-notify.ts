import { storage } from "./storage";
import { PropertyMatcherService } from "./property-matcher";
import type { Property } from "@shared/schema";

const WHATSAPP_NUMBER = "351910603386";
const SITE_URL = "https://imobitc.com";

const PROPERTY_TYPE_NAMES: Record<string, string> = {
  apartment: "apartamento",
  house: "moradia",
  condo: "condominio",
  land: "terreno",
  commercial: "comercial",
};

function formatPrice(price: number | null | undefined): string {
  if (!price) return "Preco sob consulta";
  return `${price.toLocaleString("pt-PT")} EUR`;
}

function buildNotificationMessage(property: Property, buyerName: string): string {
  const typeName: Record<string, string> = {
    apartment: "Apartamento",
    house: "Moradia",
    condo: "Condominio",
    land: "Terreno",
    commercial: "Comercial",
  };
  const type = typeName[property.propertyType || ""] || "Imovel";
  const beds = property.bedrooms ? `T${property.bedrooms}` : "";
  const area = property.area ? `${property.area}m2` : "";

  return [
    `Ola ${buyerName}! Sou o Caique da Central de Imoveis.`,
    ``,
    `Temos um novo imovel que pode interessar-lhe:`,
    `*${property.title}*`,
    `${type} ${beds} ${area}`.trim(),
    property.location ? `Localizacao: ${property.location}` : "",
    `Preco: ${formatPrice(property.price)}`,
    ``,
    `Veja mais detalhes: ${SITE_URL}/properties/${property.id}`,
    ``,
    `Quer agendar uma visita? Responda a esta mensagem!`,
  ].filter(Boolean).join("\n");
}

function buildWaLink(phone: string, message: string): string {
  const cleaned = phone.replace(/\D/g, "");
  return `https://wa.me/${cleaned}?text=${encodeURIComponent(message)}`;
}

export async function autoNotifyMatchingBuyers(property: Property): Promise<number> {
  const matcher = new PropertyMatcherService();
  let notificationsCreated = 0;

  try {
    const buyers = await storage.getAllBuyers();
    const activeBuyers = buyers.filter(b => b.status === "active" || b.status === "new");

    if (activeBuyers.length === 0) {
      console.log("[AutoNotify] Nenhum comprador ativo para notificar");
      return 0;
    }

    for (const buyer of activeBuyers) {
      const results = matcher.findMatches(buyer, [property]);
      if (results.length > 0 && results[0].score >= 20) {
        const match = results[0];
        const message = buildNotificationMessage(property, buyer.name);
        const waLink = buildWaLink(buyer.phone, message);

        await storage.createPropertyNotification({
          propertyId: property.id,
          buyerId: buyer.id,
          leadId: null,
          phone: buyer.phone,
          name: buyer.name,
          message,
          waLink,
          matchScore: match.score,
          status: "pending",
          sentAt: null,
        });

        notificationsCreated++;
        console.log(`[AutoNotify] Notificacao criada para ${buyer.name} (score: ${match.score}) - ${property.title}`);
      }
    }

    const leads = await storage.getAllLeads();
    const activeLeads = leads.filter(l =>
      l.status !== "closed" &&
      l.phone &&
      l.propertyInterest
    );

    for (const lead of activeLeads) {
      const alreadyNotified = activeBuyers.some(b =>
        b.phone.replace(/\D/g, "").endsWith(lead.phone!.replace(/\D/g, "").slice(-9))
      );
      if (alreadyNotified) continue;

      const interest = (lead.propertyInterest || "").toLowerCase();
      const propTitle = (property.title || "").toLowerCase();
      const propLocation = (property.location || "").toLowerCase();
      const propCity = (property.city || "").toLowerCase();
      const propType = (property.propertyType || "").toLowerCase();
      const typeName = (PROPERTY_TYPE_NAMES[property.propertyType || ""] || "").toLowerCase();
      const bedroomStr = property.bedrooms ? `t${property.bedrooms}` : "";

      const interestTerms = interest.split(/[\s,;|]+/).filter(t => t.length > 2);
      const propertyText = `${propTitle} ${propLocation} ${propCity} ${propType} ${typeName} ${bedroomStr}`;

      const matchCount = interestTerms.filter(term => propertyText.includes(term)).length;
      if (matchCount === 0 && interestTerms.length > 0) continue;

      const leadMatchScore = interestTerms.length > 0 ? Math.round((matchCount / interestTerms.length) * 100) : 0;
      if (leadMatchScore < 20 && interestTerms.length > 0) continue;

      const message = buildNotificationMessage(property, lead.name || "Cliente");
      const waLink = buildWaLink(lead.phone!, message);

      await storage.createPropertyNotification({
        propertyId: property.id,
        buyerId: null,
        leadId: lead.id,
        phone: lead.phone!,
        name: lead.name || null,
        message,
        waLink,
        matchScore: leadMatchScore > 0 ? leadMatchScore : null,
        status: "pending",
        sentAt: null,
      });

      notificationsCreated++;
      console.log(`[AutoNotify] Notificacao criada para lead ${lead.name} (match: ${leadMatchScore}%) - ${property.title}`);
    }

    console.log(`[AutoNotify] Total: ${notificationsCreated} notificacoes criadas para "${property.title}"`);
    return notificationsCreated;
  } catch (err) {
    console.error("[AutoNotify] Erro:", err);
    return 0;
  }
}
