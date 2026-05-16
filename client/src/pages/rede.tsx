import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Globe, Search, MapPin, Bed, Bath, Maximize, ArrowLeft,
  Building2, Home, TrendingUp, Users, ArrowUpDown, Star,
} from "lucide-react";
import type { Franchise } from "@shared/schema";

interface PropertyWithFranchise {
  id: string;
  title: string;
  price: number;
  location: string;
  city: string;
  bedrooms: number;
  bathrooms: number;
  area: number;
  type: string;
  propertyType: string;
  images: string[];
  status: string;
  featured: boolean;
  franchise: Franchise;
}

const COUNTRY_FLAGS: Record<string, string> = {
  PT: "PT",
  BR: "BR",
};

function formatPrice(price: number, franchise: Franchise | undefined): string {
  if (!franchise) return `€${price.toLocaleString()}`;
  if (franchise.currency === "BRL") {
    return `R$ ${price.toLocaleString("pt-BR")}`;
  }
  return `€${price.toLocaleString("pt-PT")}`;
}

function convertPrice(priceEur: number, franchise: Franchise | undefined): number {
  if (!franchise || franchise.exchangeRateToEur === 1) return priceEur;
  return Math.round(priceEur / franchise.exchangeRateToEur);
}

export default function Rede() {
  const [countryFilter, setCountryFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("featured");
  const [showCurrency, setShowCurrency] = useState<"EUR" | "BRL">("EUR");

  const { data: franchises = [] } = useQuery<Franchise[]>({
    queryKey: ["/api/franchises"],
  });

  const { data: properties = [], isLoading } = useQuery<PropertyWithFranchise[]>({
    queryKey: ["/api/rede/properties"],
  });

  const ptFranchise = franchises.find(f => f.slug === "pt");
  const brFranchise = franchises.find(f => f.slug === "br");

  const EUR_TO_BRL = brFranchise ? (1 / brFranchise.exchangeRateToEur) : 5.41;

  const filtered = useMemo(() => {
    let list = [...properties];

    if (countryFilter !== "all") {
      list = list.filter(p => p.franchise?.countryCode === countryFilter);
    }
    if (typeFilter !== "all") {
      list = list.filter(p => p.type === typeFilter);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p =>
        p.title.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortBy === "featured") return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
      if (sortBy === "price_asc") return a.price - b.price;
      if (sortBy === "price_desc") return b.price - a.price;
      return 0;
    });

    return list;
  }, [properties, countryFilter, typeFilter, searchQuery, sortBy]);

  const ptCount = properties.filter(p => p.franchise?.countryCode === "PT").length;
  const brCount = properties.filter(p => p.franchise?.countryCode === "BR").length;

  const displayPrice = (p: PropertyWithFranchise) => {
    const franchise = p.franchise;
    if (!franchise) return formatPrice(p.price, undefined);

    if (showCurrency === "BRL" && franchise.currency !== "BRL") {
      const brl = Math.round(p.price * EUR_TO_BRL);
      return `R$ ${brl.toLocaleString("pt-BR")}`;
    }
    if (showCurrency === "EUR" && franchise.currency === "BRL") {
      const eur = Math.round(p.price * franchise.exchangeRateToEur);
      return `€${eur.toLocaleString("pt-PT")}`;
    }
    return formatPrice(p.price, franchise);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="icon" data-testid="button-back-home">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-primary" />
              <span className="font-bold text-lg">Rede Imobit</span>
              <Badge variant="secondary" className="text-xs">Internacional</Badge>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Moeda:</span>
            <div className="flex rounded-md border overflow-hidden">
              <button
                className={`px-3 py-1.5 text-sm font-medium transition-colors ${showCurrency === "EUR" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover-elevate"}`}
                onClick={() => setShowCurrency("EUR")}
                data-testid="button-currency-eur"
              >
                € EUR
              </button>
              <button
                className={`px-3 py-1.5 text-sm font-medium transition-colors ${showCurrency === "BRL" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover-elevate"}`}
                onClick={() => setShowCurrency("BRL")}
                data-testid="button-currency-brl"
              >
                R$ BRL
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-green-950/40 via-background to-blue-950/30" />
        <div className="relative max-w-7xl mx-auto px-4 py-14">
          <div className="text-center space-y-4 mb-10">
            <h1 className="text-3xl md:text-5xl font-bold" data-testid="heading-rede">
              Rede Imobit
              <span className="text-primary"> Internacional</span>
            </h1>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Imóveis em Portugal e Brasil. Uma rede, duas oportunidades.
            </p>
            <div className="flex items-center justify-center gap-6 pt-2 flex-wrap">
              <button
                onClick={() => setCountryFilter("PT")}
                className={`flex items-center gap-2 px-5 py-3 rounded-md border transition-all hover-elevate ${countryFilter === "PT" ? "border-green-500 bg-green-950/30" : "border-border bg-card"}`}
                data-testid="button-filter-portugal"
              >
                <span className="text-2xl">🇵🇹</span>
                <div className="text-left">
                  <div className="font-semibold text-sm">Imobit Portugal</div>
                  <div className="text-xs text-muted-foreground">{ptCount} imóveis · Margem Sul</div>
                </div>
              </button>
              <div className="flex items-center gap-2 text-muted-foreground">
                <ArrowUpDown className="h-4 w-4" />
                <span className="text-sm">1 EUR = {EUR_TO_BRL.toFixed(2)} BRL</span>
              </div>
              <button
                onClick={() => setCountryFilter("BR")}
                className={`flex items-center gap-2 px-5 py-3 rounded-md border transition-all hover-elevate ${countryFilter === "BR" ? "border-blue-500 bg-blue-950/30" : "border-border bg-card"}`}
                data-testid="button-filter-brasil"
              >
                <span className="text-2xl">🇧🇷</span>
                <div className="text-left">
                  <div className="font-semibold text-sm">Imobit Brasil</div>
                  <div className="text-xs text-muted-foreground">{brCount} imóveis · São Paulo e +</div>
                </div>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-center">
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Pesquisar cidade, bairro..."
                className="pl-9"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                data-testid="input-rede-search"
              />
            </div>
            <Select value={countryFilter} onValueChange={setCountryFilter}>
              <SelectTrigger className="w-[160px]" data-testid="select-country">
                <SelectValue placeholder="País" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os países</SelectItem>
                <SelectItem value="PT">Portugal</SelectItem>
                <SelectItem value="BR">Brasil</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[150px]" data-testid="select-type">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Compra e Arrendamento</SelectItem>
                <SelectItem value="sale">Venda</SelectItem>
                <SelectItem value="rent">Arrendamento</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-[160px]" data-testid="select-sort">
                <SelectValue placeholder="Ordenar" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="featured">Destaque</SelectItem>
                <SelectItem value="price_asc">Preço: menor</SelectItem>
                <SelectItem value="price_desc">Preço: maior</SelectItem>
              </SelectContent>
            </Select>
            {(countryFilter !== "all" || typeFilter !== "all" || searchQuery) && (
              <Button variant="outline" size="default" onClick={() => { setCountryFilter("all"); setTypeFilter("all"); setSearchQuery(""); }} data-testid="button-clear-filters">
                Limpar filtros
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
          <p className="text-sm text-muted-foreground" data-testid="text-results-count">
            {filtered.length} imóveis encontrados {countryFilter !== "all" ? `em ${countryFilter === "PT" ? "Portugal" : "Brasil"}` : "na rede internacional"}
          </p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Card key={i} className="animate-pulse">
                <div className="h-44 bg-muted rounded-t-md" />
                <CardContent className="p-4 space-y-2">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                  <div className="h-5 bg-muted rounded w-1/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 space-y-4">
            <Globe className="h-12 w-12 text-muted-foreground mx-auto" />
            <p className="text-muted-foreground">Nenhum imóvel encontrado.</p>
            <Button variant="outline" onClick={() => { setCountryFilter("all"); setTypeFilter("all"); setSearchQuery(""); }}>
              Ver todos os imóveis
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map(p => (
              <PropertyCard key={p.id} property={p} displayPrice={displayPrice(p)} showCurrency={showCurrency} />
            ))}
          </div>
        )}

        <div className="mt-16 border-t pt-12">
          <h2 className="text-2xl font-bold text-center mb-8">A Nossa Rede</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
            {franchises.map(f => (
              <FranchiseCard key={f.id} franchise={f} propertyCount={properties.filter(p => p.franchise?.id === f.id).length} />
            ))}
          </div>
        </div>

        <div className="mt-12 text-center space-y-4 bg-card border rounded-md p-8 max-w-2xl mx-auto">
          <Globe className="h-8 w-8 text-primary mx-auto" />
          <h3 className="text-xl font-bold">Queres uma Franquia Imobit?</h3>
          <p className="text-muted-foreground text-sm">
            Leva a plataforma Imobit para a tua cidade. Tecnologia completa, marca própria e suporte total.
          </p>
          <Button
            onClick={() => window.open("https://wa.me/351910603386?text=Olá! Tenho interesse em abrir uma franquia Imobit.", "_blank")}
            data-testid="button-franchise-contact"
          >
            Saber mais sobre franquias
          </Button>
        </div>
      </div>
    </div>
  );
}

function PropertyCard({ property: p, displayPrice, showCurrency }: {
  property: PropertyWithFranchise;
  displayPrice: string;
  showCurrency: string;
}) {
  const img = Array.isArray(p.images) && p.images.length > 0 ? p.images[0] : null;
  const isPortugal = p.franchise?.countryCode === "PT";

  return (
    <Link href={`/properties/${p.id}`}>
      <Card className="overflow-hidden hover-elevate cursor-pointer h-full" data-testid={`card-rede-property-${p.id}`}>
        <div className="relative">
          {img ? (
            <img src={img} alt={p.title} className="w-full h-44 object-cover" />
          ) : (
            <div className="w-full h-44 bg-muted flex items-center justify-center">
              <Building2 className="h-8 w-8 text-muted-foreground" />
            </div>
          )}
          <div className="absolute top-2 left-2 flex gap-1 flex-wrap">
            <Badge
              className="text-xs"
              style={{ backgroundColor: p.franchise?.brandColor || "#16a34a" }}
              data-testid={`badge-franchise-${p.id}`}
            >
              {isPortugal ? "🇵🇹" : "🇧🇷"} {p.franchise?.name?.replace("Imobit ", "") || ""}
            </Badge>
            {p.featured && (
              <Badge variant="default" className="text-xs">
                <Star className="h-2.5 w-2.5 mr-1" />Destaque
              </Badge>
            )}
          </div>
          <div className="absolute bottom-2 right-2">
            <Badge variant="secondary" className="text-xs">
              {p.type === "rent" ? "Arrendamento" : "Venda"}
            </Badge>
          </div>
        </div>
        <CardContent className="p-4 space-y-2">
          <h3 className="font-semibold text-sm line-clamp-2 leading-tight">{p.title}</h3>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{p.city}</span>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Bed className="h-3 w-3" />{p.bedrooms}</span>
            <span className="flex items-center gap-1"><Bath className="h-3 w-3" />{p.bathrooms}</span>
            <span className="flex items-center gap-1"><Maximize className="h-3 w-3" />{p.area}m²</span>
          </div>
          <div className="font-bold text-base text-primary" data-testid={`text-price-${p.id}`}>
            {displayPrice}
            {p.type === "rent" && <span className="text-xs font-normal text-muted-foreground">/mês</span>}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function FranchiseCard({ franchise: f, propertyCount }: { franchise: Franchise; propertyCount: number }) {
  const isPortugal = f.countryCode === "PT";

  return (
    <Card className="p-5 space-y-3" data-testid={`card-franchise-${f.slug}`}>
      <div className="flex items-center gap-3">
        <span className="text-3xl">{isPortugal ? "🇵🇹" : "🇧🇷"}</span>
        <div>
          <div className="font-bold">{f.name}</div>
          <div className="text-xs text-muted-foreground">{f.country} · {f.currency}</div>
        </div>
        {f.isHeadquarters && (
          <Badge variant="default" className="ml-auto text-xs">Sede</Badge>
        )}
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="text-center">
          <div className="text-lg font-bold text-primary">{propertyCount}</div>
          <div className="text-xs text-muted-foreground">Imóveis</div>
        </div>
        <div className="text-center">
          <div className="text-sm font-bold">{f.taxLabel}</div>
          <div className="text-xs text-muted-foreground">{(f.taxRate * 100).toFixed(0)}%</div>
        </div>
        <div className="text-center">
          <div className="text-sm font-bold">{f.commissionRate ? `${(f.commissionRate * 100).toFixed(0)}%` : "—"}</div>
          <div className="text-xs text-muted-foreground">Comissão</div>
        </div>
      </div>
      <div className="text-xs text-muted-foreground">
        Zonas: {Array.isArray(f.zones) ? (f.zones as string[]).slice(0, 4).join(", ") + (f.zones.length > 4 ? ` +${f.zones.length - 4}` : "") : "—"}
      </div>
      {f.phone && (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => window.open(`https://wa.me/${f.phone}?text=Olá! Tenho interesse em imóveis na ${f.country}.`, "_blank")}
          data-testid={`button-contact-franchise-${f.slug}`}
        >
          Contactar {f.name}
        </Button>
      )}
    </Card>
  );
}
