import { storage } from "./storage";

const OWNER_PHONE = "351910603386";
const CHECK_INTERVAL = 2 * 60 * 60 * 1000;
const COLD_HOURS = 48;

function generateFollowUpMessage(lead: any): string {
  const name = lead.name || "Cliente";
  const property = lead.propertyInterest || "";
  if (property) {
    return `Olá ${name}! Sou o Caique da Imobit. Vi que demonstrou interesse em "${property}". Ainda procura? Posso ajudar com mais informações ou agendar uma visita. Responda-me aqui!`;
  }
  return `Olá ${name}! Sou o Caique da Imobit. Gostaria de saber se ainda procura imóvel na Margem Sul. Temos novidades que podem interessar! Responda-me aqui para saber mais.`;
}

function generateWaLink(phone: string, message: string): string {
  const cleanPhone = phone.replace(/\D/g, "");
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

async function checkAndCreateFollowUps() {
  try {
    const coldLeads = await storage.getColdLeads(COLD_HOURS);
    const existingFollowUps = await storage.getFollowUpActions();
    const existingLeadIds = new Set(existingFollowUps.map(f => f.leadId));

    let created = 0;
    for (const lead of coldLeads) {
      if (existingLeadIds.has(lead.id)) continue;
      if (!lead.phone) continue;

      const message = generateFollowUpMessage(lead);
      const waLink = generateWaLink(lead.phone, message);

      await storage.createFollowUpAction({
        leadId: lead.id,
        type: "auto_followup",
        message,
        waLink,
        status: "pending",
        scheduledFor: new Date(),
      });
      created++;
    }

    if (created > 0) {
      console.log(`[AutoFollowUp] Criados ${created} follow-ups para leads inativos há ${COLD_HOURS}h`);
    }
  } catch (error) {
    console.error("[AutoFollowUp] Erro:", error);
  }
}

async function checkSavedSearchMatches() {
  try {
    const searches = await storage.getSavedSearches();
    const activeSearches = searches.filter(s => s.active);
    if (activeSearches.length === 0) return;

    const allProperties = await storage.getAllProperties();
    const now = new Date();

    for (const search of activeSearches) {
      const lastNotified = search.lastNotified ? new Date(search.lastNotified) : null;
      const matchingProperties = allProperties.filter(p => {
        if (lastNotified && p.createdAt && new Date(p.createdAt) < lastNotified) return false;
        if (search.zone && p.city && !p.city.toLowerCase().includes(search.zone.toLowerCase())) return false;
        if (search.propertyType && p.propertyType !== search.propertyType) return false;
        if (search.typology) {
          const bedsNeeded = parseInt(search.typology.replace("T", ""));
          if (!isNaN(bedsNeeded) && p.bedrooms < bedsNeeded) return false;
        }
        if (search.priceMin && p.price < search.priceMin) return false;
        if (search.priceMax && p.price > search.priceMax) return false;
        if (search.areaMin && p.area < search.areaMin) return false;
        return true;
      });

      if (matchingProperties.length > 0) {
        const propNames = matchingProperties.slice(0, 3).map(p => p.title).join(", ");
        const msg = `Olá ${search.name || ""}! Encontrámos ${matchingProperties.length} imóvel(eis) novo(s) que correspondem à sua pesquisa: ${propNames}. Visite imobit.pt/catalog para ver!`;
        const waLink = generateWaLink(search.phone, msg);

        console.log(`[SavedSearch] Match para ${search.phone}: ${matchingProperties.length} imóveis. Link: ${waLink}`);
        await storage.updateSavedSearch(search.id, {
          lastNotified: now,
          matchCount: (search.matchCount || 0) + matchingProperties.length,
        });
      }
    }
  } catch (error) {
    console.error("[SavedSearch] Erro ao verificar matches:", error);
  }
}

export function startAutoFollowUpService() {
  console.log(`[AutoFollowUp] Serviço iniciado - verifica a cada ${CHECK_INTERVAL / 3600000}h`);
  console.log(`[SavedSearch] Verificação de pesquisas guardadas ativa`);

  setTimeout(() => {
    checkAndCreateFollowUps();
    checkSavedSearchMatches();
  }, 30000);

  setInterval(() => {
    checkAndCreateFollowUps();
    checkSavedSearchMatches();
  }, CHECK_INTERVAL);
}
