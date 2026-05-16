import { useState, useMemo, useCallback, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { useFavorites } from "@/hooks/use-favorites";
import {
  trackVerImovel,
  trackWhatsAppClick,
} from "@/lib/gtag";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Building2,
  Bed,
  Bath,
  Maximize,
  MapPin,
  Search,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Phone,
  X,
  LayoutGrid,
  List,
  Heart,
  Map,
  Bell,
  BellRing,
} from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import type { Property } from "@shared/schema";
import { LeadCaptureModal } from "@/components/lead-capture-modal";

const formatPrice = (price: number) => {
  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(price);
};

const ZONES = [
  "Setubal",
  "Almada",
  "Seixal",
  "Barreiro",
  "Moita",
  "Montijo",
  "Alcochete",
  "Sesimbra",
  "Palmela",
];

const PRICE_RANGES = [
  { label: "Ate 100k", min: 0, max: 100000 },
  { label: "100k-200k", min: 100000, max: 200000 },
  { label: "200k-350k", min: 200000, max: 350000 },
  { label: "350k-500k", min: 350000, max: 500000 },
  { label: "500k+", min: 500000, max: Infinity },
];

const TYPOLOGIES = [
  { label: "T0/T1", min: 0, max: 1 },
  { label: "T2", min: 2, max: 2 },
  { label: "T3", min: 3, max: 3 },
  { label: "T4+", min: 4, max: 99 },
];

const PROPERTY_TYPES: Record<string, string> = {
  apartment: "Apartamento",
  house: "Moradia",
  condo: "Condominio",
  land: "Terreno",
  commercial: "Comercial",
};

function ImageCarousel({ images, title }: { images: string[]; title: string }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const allImages = images.length > 0 ? images : [
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800",
  ];

  const goNext = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentIndex((prev) => (prev + 1) % allImages.length);
  }, [allImages.length]);

  const goPrev = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentIndex((prev) => (prev - 1 + allImages.length) % allImages.length);
  }, [allImages.length]);

  return (
    <div className="relative w-full h-full group/carousel">
      <img
        src={allImages[currentIndex]}
        alt={`${title} - ${currentIndex + 1}`}
        className="w-full h-full object-cover"
      />
      {allImages.length > 1 && (
        <>
          <button
            onClick={goPrev}
            className="absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/40 text-white flex items-center justify-center invisible group-hover/carousel:visible transition-opacity"
            data-testid="button-carousel-prev"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={goNext}
            className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-black/40 text-white flex items-center justify-center invisible group-hover/carousel:visible transition-opacity"
            data-testid="button-carousel-next"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
            {allImages.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all ${i === currentIndex ? "w-4 bg-white" : "w-1.5 bg-white/50"}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function CatalogPage() {
  const [search, setSearch] = useState("");
  const [showLeadModal, setShowLeadModal] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [selectedZones, setSelectedZones] = useState<string[]>([]);
  const [selectedPriceRange, setSelectedPriceRange] = useState<number | null>(null);
  const [selectedTypology, setSelectedTypology] = useState<number | null>(null);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list" | "map">("grid");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const { isFavorite, toggleFavorite, count: favCount, favorites } = useFavorites();

  const { data: propertiesData = [], isLoading } = useQuery<Property[]>({
    queryKey: ["/api/properties"],
  });

  const filteredProperties = useMemo(() => {
    if (!propertiesData) return [];
    return propertiesData.filter((p) => {
      if (search && !p.title.toLowerCase().includes(search.toLowerCase()) && !p.location.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      if (selectedZones.length > 0) {
        const propertyCity = (p.city || p.location || "").toLowerCase();
        if (!selectedZones.some((z) => propertyCity.includes(z.toLowerCase()))) return false;
      }
      if (selectedPriceRange !== null) {
        const range = PRICE_RANGES[selectedPriceRange];
        if (p.price < range.min || p.price > range.max) return false;
      }
      if (selectedTypology !== null) {
        const typo = TYPOLOGIES[selectedTypology];
        if (p.bedrooms < typo.min || p.bedrooms > typo.max) return false;
      }
      if (selectedType && p.propertyType !== selectedType) return false;
      if (showFavoritesOnly && !favorites.includes(p.id)) return false;
      return true;
    });
  }, [propertiesData, search, selectedZones, selectedPriceRange, selectedTypology, selectedType, showFavoritesOnly, favorites]);

  const toggleZone = (zone: string) => {
    setSelectedZones((prev) =>
      prev.includes(zone) ? prev.filter((z) => z !== zone) : [...prev, zone]
    );
  };

  const activeFilterCount = (selectedZones.length > 0 ? 1 : 0) +
    (selectedPriceRange !== null ? 1 : 0) +
    (selectedTypology !== null ? 1 : 0) +
    (selectedType !== null ? 1 : 0);

  const clearFilters = () => {
    setSelectedZones([]);
    setSelectedPriceRange(null);
    setSelectedTypology(null);
    setSelectedType(null);
    setSearch("");
  };

  const [showSaveSearch, setShowSaveSearch] = useState(false);
  const [savePhone, setSavePhone] = useState("");
  const [saveName, setSaveName] = useState("");
  const { toast } = useToast();

  const saveSearchMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/saved-searches", {
        phone: savePhone,
        name: saveName || undefined,
        zone: selectedZones.length === 1 ? selectedZones[0] : undefined,
        propertyType: selectedType || undefined,
        typology: selectedTypology !== null ? TYPOLOGIES[selectedTypology].label : undefined,
        priceMin: selectedPriceRange !== null ? PRICE_RANGES[selectedPriceRange].min : undefined,
        priceMax: selectedPriceRange !== null && PRICE_RANGES[selectedPriceRange].max !== Infinity ? PRICE_RANGES[selectedPriceRange].max : undefined,
      });
    },
    onSuccess: () => {
      toast({ title: "Pesquisa guardada!", description: "Receberá alerta no WhatsApp quando aparecer um imóvel que corresponda." });
      setShowSaveSearch(false);
      setSavePhone("");
      setSaveName("");
    },
    onError: () => {
      toast({ title: "Erro", description: "Não foi possível guardar. Tente novamente.", variant: "destructive" });
    },
  });

  useEffect(() => {
    apiRequest("POST", "/api/conversion-event", { eventType: "page_view", metadata: { page: "catalog" } }).catch(() => {});
  }, []);

  const handleContactClick = (property: Property) => {
    setSelectedProperty(property);
    setShowLeadModal(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900">
      <div className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
            <div>
              <h1
                className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white"
                data-testid="text-catalog-title"
              >
                Catalogo de Imoveis
              </h1>
              <p className="text-sm text-muted-foreground">
                {filteredProperties.length} {filteredProperties.length === 1 ? "imovel" : "imoveis"} {activeFilterCount > 0 ? "filtrados" : "disponiveis"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {favCount > 0 && (
                <Button
                  variant={showFavoritesOnly ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowFavoritesOnly((v) => !v)}
                  data-testid="button-favorites-filter"
                >
                  <Heart className={`h-4 w-4 mr-1.5 ${showFavoritesOnly ? "fill-white" : "fill-red-500 text-red-500"}`} />
                  {favCount}
                </Button>
              )}
              <Button
                size="icon"
                variant={viewMode === "grid" ? "default" : "outline"}
                onClick={() => setViewMode("grid")}
                data-testid="button-view-grid"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant={viewMode === "list" ? "default" : "outline"}
                onClick={() => setViewMode("list")}
                data-testid="button-view-list"
              >
                <List className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant={viewMode === "map" ? "default" : "outline"}
                onClick={() => setViewMode("map")}
                data-testid="button-view-map"
              >
                <Map className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex gap-3 mb-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Procura por localizacao ou propriedade..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
                data-testid="input-search"
              />
            </div>
            {activeFilterCount > 0 && (
              <Button variant="ghost" onClick={clearFilters} data-testid="button-clear-filters">
                <X className="h-4 w-4 mr-1" />
                Limpar ({activeFilterCount})
              </Button>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex gap-2 flex-wrap items-center">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide shrink-0">Zona:</span>
              {ZONES.map((zone) => (
                <Badge
                  key={zone}
                  variant={selectedZones.includes(zone) ? "default" : "outline"}
                  className="cursor-pointer toggle-elevate"
                  onClick={() => toggleZone(zone)}
                  data-testid={`filter-zone-${zone.toLowerCase()}`}
                >
                  {zone}
                </Badge>
              ))}
            </div>

            <div className="flex gap-2 flex-wrap items-center">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide shrink-0">Preco:</span>
              {PRICE_RANGES.map((range, i) => (
                <Badge
                  key={i}
                  variant={selectedPriceRange === i ? "default" : "outline"}
                  className="cursor-pointer toggle-elevate"
                  onClick={() => setSelectedPriceRange(selectedPriceRange === i ? null : i)}
                  data-testid={`filter-price-${i}`}
                >
                  {range.label}
                </Badge>
              ))}
            </div>

            <div className="flex gap-2 flex-wrap items-center">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide shrink-0">Tipologia:</span>
              {TYPOLOGIES.map((typo, i) => (
                <Badge
                  key={i}
                  variant={selectedTypology === i ? "default" : "outline"}
                  className="cursor-pointer toggle-elevate"
                  onClick={() => setSelectedTypology(selectedTypology === i ? null : i)}
                  data-testid={`filter-typology-${i}`}
                >
                  {typo.label}
                </Badge>
              ))}
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide shrink-0 ml-2">Tipo:</span>
              {Object.entries(PROPERTY_TYPES).map(([key, label]) => (
                <Badge
                  key={key}
                  variant={selectedType === key ? "default" : "outline"}
                  className="cursor-pointer toggle-elevate"
                  onClick={() => setSelectedType(selectedType === key ? null : key)}
                  data-testid={`filter-type-${key}`}
                >
                  {label}
                </Badge>
              ))}
            </div>

            {activeFilterCount > 0 && (
              <div className="flex items-center gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSaveSearch(true)}
                  data-testid="button-save-search"
                >
                  <Bell className="h-4 w-4 mr-1.5" />
                  Receber alertas desta pesquisa
                </Button>
              </div>
            )}
          </div>

          {showSaveSearch && (
            <div className="border-t pt-4 mt-3">
              <div className="flex items-start gap-2 mb-3">
                <BellRing className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">Guardar pesquisa e receber alertas</p>
                  <p className="text-xs text-muted-foreground">Quando aparecer um imóvel que corresponda, enviamos-lhe mensagem no WhatsApp.</p>
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                <Input
                  placeholder="Seu nome"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="flex-1 min-w-[120px]"
                  data-testid="input-save-name"
                />
                <Input
                  placeholder="Telefone (ex: 351912345678)"
                  value={savePhone}
                  onChange={(e) => setSavePhone(e.target.value)}
                  className="flex-1 min-w-[180px]"
                  data-testid="input-save-phone"
                />
                <Button
                  onClick={() => saveSearchMutation.mutate()}
                  disabled={!savePhone || saveSearchMutation.isPending}
                  data-testid="button-confirm-save-search"
                >
                  {saveSearchMutation.isPending ? "A guardar..." : "Guardar"}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowSaveSearch(false)}
                  data-testid="button-cancel-save-search"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <Skeleton className="h-64" />
                <CardContent className="pt-4">
                  <Skeleton className="h-4 mb-2" />
                  <Skeleton className="h-4 w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredProperties.length === 0 ? (
          <div className="text-center py-16">
            <Building2 className="h-16 w-16 text-slate-400 mx-auto mb-4" />
            <p className="text-slate-600 dark:text-slate-400 text-lg font-medium">
              Nenhum imovel encontrado
            </p>
            {activeFilterCount > 0 && (
              <Button variant="outline" className="mt-4" onClick={clearFilters} data-testid="button-clear-empty">
                Limpar filtros
              </Button>
            )}
          </div>
        ) : viewMode === "map" ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {ZONES.map((zone) => {
                const zoneProperties = (propertiesData || []).filter((p) => {
                  const city = (p.city || p.location || "").toLowerCase();
                  return city.includes(zone.toLowerCase());
                });
                const isSelected = selectedZones.includes(zone);
                const avgPrice = zoneProperties.length > 0
                  ? Math.round(zoneProperties.reduce((sum, p) => sum + p.price, 0) / zoneProperties.length)
                  : 0;

                return (
                  <Card
                    key={zone}
                    className={`cursor-pointer hover-elevate transition-all ${isSelected ? "ring-2 ring-primary" : ""}`}
                    onClick={() => toggleZone(zone)}
                    data-testid={`map-zone-${zone.toLowerCase()}`}
                  >
                    <CardContent className="p-4 text-center">
                      <MapPin className={`h-6 w-6 mx-auto mb-2 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                      <h3 className="font-semibold text-sm">{zone}</h3>
                      <p className="text-2xl font-bold mt-1" data-testid={`text-zone-count-${zone.toLowerCase()}`}>
                        {zoneProperties.length}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {zoneProperties.length === 1 ? "imovel" : "imoveis"}
                      </p>
                      {avgPrice > 0 && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Media: {formatPrice(avgPrice)}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {filteredProperties.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold mb-3">
                  {selectedZones.length > 0
                    ? `Imoveis em ${selectedZones.join(", ")} (${filteredProperties.length})`
                    : `Todos os imoveis (${filteredProperties.length})`
                  }
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredProperties.slice(0, 9).map((property) => {
                    const images = Array.isArray(property.images) ? property.images : [];
                    const firstImage = (images[0] as string) || "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";

                    return (
                      <Card key={property.id} className="overflow-visible hover-elevate" data-testid={`map-card-${property.id}`}>
                        <div className="flex gap-3 p-3">
                          <img src={firstImage} alt={property.title} className="w-20 h-20 object-cover rounded-md shrink-0" />
                          <div className="flex-1 min-w-0">
                            <Link href={`/properties/${property.id}`}>
                              <h4 className="font-medium text-sm truncate cursor-pointer">{property.title}</h4>
                            </Link>
                            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                              <MapPin className="h-3 w-3" /> {property.city || property.location}
                            </p>
                            <p className="font-bold mt-1">{formatPrice(property.price)}</p>
                            <div className="flex gap-2 text-xs text-muted-foreground mt-0.5">
                              {property.bedrooms > 0 && <span>T{property.bedrooms}</span>}
                              {property.area > 0 && <span>{property.area}m2</span>}
                            </div>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
                {filteredProperties.length > 9 && (
                  <p className="text-sm text-muted-foreground text-center mt-4">
                    A mostrar 9 de {filteredProperties.length} imoveis.{" "}
                    <button onClick={() => setViewMode("grid")} className="text-primary underline" data-testid="button-show-all-grid">
                      Ver todos na grelha
                    </button>
                  </p>
                )}
              </div>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredProperties.map((property) => {
              const images = Array.isArray(property.images)
                ? property.images
                : typeof property.images === "string"
                  ? [property.images]
                  : [];

              return (
                <Card
                  key={property.id}
                  className="overflow-visible hover-elevate transition-all"
                  data-testid={`card-property-${property.id}`}
                >
                  <div className="relative h-56 overflow-hidden rounded-t-md bg-slate-200 dark:bg-slate-700">
                    <ImageCarousel images={images as string[]} title={property.title} />
                    <div className="absolute top-3 left-3 flex gap-2">
                      {property.featured && (
                        <Badge className="bg-amber-500 border-amber-600">
                          <TrendingUp className="w-3 h-3 mr-1" />
                          Destaque
                        </Badge>
                      )}
                      <Badge variant="secondary">
                        {PROPERTY_TYPES[property.propertyType] || property.propertyType}
                      </Badge>
                    </div>
                  </div>

                  <CardContent className="p-4">
                    <Link href={`/properties/${property.id}`}>
                      <h3
                        className="font-semibold text-lg text-slate-900 dark:text-white mb-2 line-clamp-2 cursor-pointer"
                        data-testid={`text-property-title-${property.id}`}
                      >
                        {property.title}
                      </h3>
                    </Link>

                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
                      <MapPin className="w-4 h-4 shrink-0" />
                      <span className="truncate">{property.city || property.location}</span>
                    </div>

                    <div className="flex gap-4 mb-3 flex-wrap">
                      {property.bedrooms > 0 && (
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Bed className="w-4 h-4" />
                          <span>T{property.bedrooms}</span>
                        </div>
                      )}
                      {property.bathrooms > 0 && (
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Bath className="w-4 h-4" />
                          <span>{property.bathrooms}</span>
                        </div>
                      )}
                      {property.area > 0 && (
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Maximize className="w-4 h-4" />
                          <span>{property.area}m2</span>
                        </div>
                      )}
                    </div>

                    <p
                      className="text-2xl font-bold text-slate-900 dark:text-white"
                      data-testid={`text-property-price-${property.id}`}
                    >
                      {formatPrice(property.price)}
                    </p>
                  </CardContent>

                  <CardFooter className="p-4 border-t gap-2 flex-wrap">
                    <Link href={`/properties/${property.id}`} className="flex-1 min-w-[120px]">
                      <Button
                        variant="default"
                        className="w-full"
                        onClick={() => trackVerImovel(property.title)}
                        data-testid={`button-view-${property.id}`}
                      >
                        Ver Detalhes
                      </Button>
                    </Link>
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => {
                        trackWhatsAppClick("whatsapp_catalogo");
                        apiRequest("POST", "/api/track-interaction", {
                          type: "whatsapp_click",
                          propertyTitle: property.title,
                          propertyId: property.id,
                        }).catch(() => {});
                        const msg = encodeURIComponent(`Ola Caique! Tenho interesse no imovel: ${property.title} (${formatPrice(property.price)})`);
                        window.open(`https://wa.me/351910603386?text=${msg}`, "_blank");
                      }}
                      data-testid={`button-whatsapp-${property.id}`}
                    >
                      <SiWhatsapp className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => toggleFavorite(property.id)}
                      className={isFavorite(property.id) ? "text-red-500 border-red-300 dark:border-red-800" : ""}
                      data-testid={`button-favorite-${property.id}`}
                    >
                      <Heart className={`h-4 w-4 ${isFavorite(property.id) ? "fill-red-500" : ""}`} />
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredProperties.map((property) => {
              const images = Array.isArray(property.images)
                ? property.images
                : typeof property.images === "string"
                  ? [property.images]
                  : [];
              const firstImage = (images[0] as string) ||
                "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";

              return (
                <Card
                  key={property.id}
                  className="overflow-visible hover-elevate transition-all"
                  data-testid={`card-property-list-${property.id}`}
                >
                  <div className="flex flex-col sm:flex-row">
                    <div className="relative w-full sm:w-72 h-48 sm:h-auto overflow-hidden rounded-t-md sm:rounded-l-md sm:rounded-tr-none bg-slate-200 dark:bg-slate-700 shrink-0">
                      <img
                        src={firstImage}
                        alt={property.title}
                        className="w-full h-full object-cover"
                      />
                      {property.featured && (
                        <Badge className="absolute top-3 left-3 bg-amber-500 border-amber-600">
                          <TrendingUp className="w-3 h-3 mr-1" />
                          Destaque
                        </Badge>
                      )}
                    </div>

                    <div className="flex-1 p-4 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <Link href={`/properties/${property.id}`}>
                            <h3 className="font-semibold text-lg text-slate-900 dark:text-white cursor-pointer">
                              {property.title}
                            </h3>
                          </Link>
                          <Badge variant="secondary">
                            {PROPERTY_TYPES[property.propertyType] || property.propertyType}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                          <MapPin className="w-4 h-4 shrink-0" />
                          <span>{property.city || property.location}</span>
                        </div>
                        <div className="flex gap-4 mt-2 flex-wrap">
                          {property.bedrooms > 0 && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Bed className="w-4 h-4" /> T{property.bedrooms}
                            </div>
                          )}
                          {property.bathrooms > 0 && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Bath className="w-4 h-4" /> {property.bathrooms}
                            </div>
                          )}
                          {property.area > 0 && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Maximize className="w-4 h-4" /> {property.area}m2
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <p className="text-2xl font-bold text-slate-900 dark:text-white">
                          {formatPrice(property.price)}
                        </p>
                        <div className="flex gap-2 flex-wrap">
                          <Link href={`/properties/${property.id}`}>
                            <Button
                              variant="default"
                              onClick={() => trackVerImovel(property.title)}
                              data-testid={`button-view-list-${property.id}`}
                            >
                              Ver Detalhes
                            </Button>
                          </Link>
                          <Button
                            size="icon"
                            variant="outline"
                            onClick={() => {
                              trackWhatsAppClick("whatsapp_catalogo");
                              apiRequest("POST", "/api/track-interaction", {
                                type: "whatsapp_click",
                                propertyTitle: property.title,
                                propertyId: property.id,
                              }).catch(() => {});
                              const msg = encodeURIComponent(`Ola Caique! Tenho interesse no imovel: ${property.title} (${formatPrice(property.price)})`);
                              window.open(`https://wa.me/351910603386?text=${msg}`, "_blank");
                            }}
                            data-testid={`button-whatsapp-list-${property.id}`}
                          >
                            <SiWhatsapp className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            onClick={() => toggleFavorite(property.id)}
                            className={isFavorite(property.id) ? "text-red-500 border-red-300 dark:border-red-800" : ""}
                            data-testid={`button-favorite-list-${property.id}`}
                          >
                            <Heart className={`h-4 w-4 ${isFavorite(property.id) ? "fill-red-500" : ""}`} />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <LeadCaptureModal
        open={showLeadModal}
        onOpenChange={setShowLeadModal}
        propertyTitle={selectedProperty?.title}
        propertyId={selectedProperty?.id}
      />
    </div>
  );
}
