import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Building2,
  Bed,
  Bath,
  Maximize,
  MapPin,
  Search,
  Filter,
  MessageCircle,
  Map,
  Grid3x3,
  Video,
} from "lucide-react";
import type { Property } from "@shared/schema";
import { openChatFuel } from "@/lib/chatfuel";
import { safeParseArray } from "@/lib/utils";

export default function PropertiesPage() {
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "map">("grid");
  const [filters, setFilters] = useState({
    city: "",
    type: "",
    propertyType: "",
    minPrice: "",
    maxPrice: "",
    minBedrooms: "",
    minArea: "",
  });

  const [showFilters, setShowFilters] = useState(false);

  const queryParams = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) queryParams.append(key, value);
  });

  const { data: propertiesData, isLoading } = useQuery<Property[]>({
    queryKey: ["/api/properties", filters],
    queryFn: async () => {
      const response = await fetch(`/api/properties?${queryParams}`);
      return response.json();
    },
  });

  const properties = propertiesData?.filter(
    (property) =>
      search === "" ||
      property.title.toLowerCase().includes(search.toLowerCase()) ||
      property.location.toLowerCase().includes(search.toLowerCase())
  );

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(price);
  };

  const getPropertyTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      apartment: "Apartamento",
      house: "Casa",
      condo: "Condomínio",
      land: "Terreno",
      commercial: "Comercial",
    };
    return labels[type] || type;
  };

  const getTypeLabel = (type: string) => {
    return type === "sale" ? "Venda" : "Arrendamento";
  };

  const getStatusLabel = (status: string) => {
    const statusLabels: Record<string, string> = {
      available: "Disponível",
      pending: "Reservado",
      reserved: "Reservado",
      sold: "Vendido",
      rented: "Arrendado"
    };
    return statusLabels[status] || status;
  };

  const getStatusVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      available: "default",
      pending: "secondary",
      reserved: "secondary",
      sold: "destructive",
      rented: "outline"
    };
    return variants[status] || "secondary";
  };

  const handleWhatsAppSchedule = (property: Property) => {
    const message = `Olá! Gostaria de agendar uma visita para o imóvel: ${property.title} - ${formatPrice(property.price)}`;
    openChatFuel(message);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold" data-testid="page-title">
            Imóveis Disponíveis
          </h1>
          <p className="text-muted-foreground mt-1">
            {properties ? `${properties.length} imóveis encontrados` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "grid" | "map")}>
            <TabsList>
              <TabsTrigger value="grid" data-testid="button-view-grid">
                <Grid3x3 className="w-4 h-4 mr-2" />
                Grade
              </TabsTrigger>
              <TabsTrigger value="map" data-testid="button-view-map">
                <Map className="w-4 h-4 mr-2" />
                Mapa
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <Button
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
            data-testid="button-toggle-filters"
          >
            <Filter className="w-4 h-4 mr-2" />
            {showFilters ? "Ocultar Filtros" : "Filtros"}
          </Button>
        </div>
      </div>

      {showFilters && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold">Filtrar Imóveis</h2>
          </CardHeader>
          <CardContent>
            <div className="mb-6">
              <label className="text-sm font-medium mb-2 block">
                Buscar Imóveis
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Busque por título ou localização..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                  data-testid="input-search"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="text-sm font-medium mb-2 block">
                  Cidade
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Ex: Setúbal, Almada"
                    value={filters.city}
                    onChange={(e) =>
                      setFilters({ ...filters, city: e.target.value })
                    }
                    className="pl-9"
                    data-testid="input-filter-city"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Tipo</label>
                <Select
                  value={filters.type || "all"}
                  onValueChange={(value) =>
                    setFilters({ ...filters, type: value === "all" ? "" : value })
                  }
                >
                  <SelectTrigger data-testid="select-filter-type">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="sale">Venda</SelectItem>
                    <SelectItem value="rent">Arrendamento</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">
                  Categoria
                </label>
                <Select
                  value={filters.propertyType || "all"}
                  onValueChange={(value) =>
                    setFilters({ ...filters, propertyType: value === "all" ? "" : value })
                  }
                >
                  <SelectTrigger data-testid="select-filter-category">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="apartment">Apartamento</SelectItem>
                    <SelectItem value="house">Casa</SelectItem>
                    <SelectItem value="condo">Condomínio</SelectItem>
                    <SelectItem value="land">Terreno</SelectItem>
                    <SelectItem value="commercial">Comercial</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">
                  Quartos (mín)
                </label>
                <Input
                  type="number"
                  placeholder="0"
                  value={filters.minBedrooms}
                  onChange={(e) =>
                    setFilters({ ...filters, minBedrooms: e.target.value })
                  }
                  data-testid="input-filter-bedrooms"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">
                  Preço Mínimo
                </label>
                <Input
                  type="number"
                  placeholder="€ 0"
                  value={filters.minPrice}
                  onChange={(e) =>
                    setFilters({ ...filters, minPrice: e.target.value })
                  }
                  data-testid="input-filter-min-price"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">
                  Preço Máximo
                </label>
                <Input
                  type="number"
                  placeholder="€ 0"
                  value={filters.maxPrice}
                  onChange={(e) =>
                    setFilters({ ...filters, maxPrice: e.target.value })
                  }
                  data-testid="input-filter-max-price"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">
                  Área Mínima (m²)
                </label>
                <Input
                  type="number"
                  placeholder="0"
                  value={filters.minArea}
                  onChange={(e) =>
                    setFilters({ ...filters, minArea: e.target.value })
                  }
                  data-testid="input-filter-min-area"
                />
              </div>

              <div className="flex items-end">
                <Button
                  variant="outline"
                  onClick={() =>
                    setFilters({
                      city: "",
                      type: "",
                      propertyType: "",
                      minPrice: "",
                      maxPrice: "",
                      minBedrooms: "",
                      minArea: "",
                    })
                  }
                  className="w-full"
                  data-testid="button-clear-filters"
                >
                  Limpar Filtros
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {viewMode === "map" && properties && properties.length > 0 ? (
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div style={{ height: "500px", width: "100%" }}>
              <iframe
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d58514.38956794704!2d-46.697270050000005!3d-23.5505199!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x94ce5a2b2ed7f3a1%3A0xab35da2f5ca62674!2sS%C3%A3o%20Paulo%2C%20SP!5e0!3m2!1spt-BR!2sbr!4v1700000000000!5m2!1spt-BR!2sbr"
              />
            </div>
          </Card>
          <div className="grid grid-cols-1 gap-4">
            {properties.map((property) => (
              <Card key={property.id} className="hover-elevate">
                <CardContent className="p-4">
                  <div className="flex gap-4">
                    <div className="w-32 h-32 flex-shrink-0 rounded overflow-hidden bg-muted">
                      <img
                        src={(() => {
                          const images = safeParseArray<string>(property.images);
                          return images[0] || "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
                        })()}
                        alt={property.title}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
                        }}
                      />
                    </div>
                    <div className="flex-1 space-y-2">
                      <div>
                        <h3 className="font-semibold text-lg">{property.title}</h3>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <MapPin className="w-3 h-3" />
                          <span>{property.location}</span>
                        </div>
                      </div>
                      <div className="flex gap-3 text-sm">
                        {property.bedrooms > 0 && (
                          <div className="flex items-center gap-1">
                            <Bed className="w-4 h-4" />
                            <span>{property.bedrooms}</span>
                          </div>
                        )}
                        {property.bathrooms > 0 && (
                          <div className="flex items-center gap-1">
                            <Bath className="w-4 h-4" />
                            <span>{property.bathrooms}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-1">
                          <Maximize className="w-4 h-4" />
                          <span>{property.area}m²</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <div className="text-xl font-bold text-primary">
                          {formatPrice(property.price)}
                        </div>
                        <div className="flex gap-2">
                          <Link href={`/properties/${property.id}`}>
                            <Button size="sm" variant="outline">Ver Detalhes</Button>
                          </Link>
                          <Button 
                            size="sm"
                            onClick={() => handleWhatsAppSchedule(property)}
                            data-testid={`button-schedule-map-${property.id}`}
                          >
                            <MessageCircle className="w-4 h-4 mr-1" />
                            Agende sua Visita
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <Card key={i}>
              <Skeleton className="h-48 w-full rounded-t-lg" />
              <CardHeader>
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2 mt-2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3 mt-2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : properties && properties.length > 0 ? (
        <div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          data-testid="properties-grid"
        >
          {properties.map((property) => {
            const images = safeParseArray<string>(property.images);
            const imageUrl = images[0] || "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";

            return (
              <Link
                key={property.id}
                href={`/properties/${property.id}`}
                data-testid={`card-property-${property.id}`}
              >
                <Card className="overflow-hidden hover-elevate active-elevate-2 cursor-pointer h-full flex flex-col">
                  <div className="relative h-48 bg-muted overflow-hidden">
                    <img
                      src={imageUrl}
                      alt={property.title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
                      }}
                    />
                    <div className="absolute top-3 left-3 flex gap-2 flex-wrap">
                      <Badge className="bg-primary/90 backdrop-blur-sm text-white">
                        {getTypeLabel(property.type)}
                      </Badge>
                      {property.videoUrl && (
                        <Badge className="bg-accent/90 backdrop-blur-sm">
                          <Video className="w-3 h-3 mr-1" />
                          Vídeo
                        </Badge>
                      )}
                    </div>
                    <div className="absolute bottom-3 left-3">
                      <Badge 
                        variant={getStatusVariant(property.status)}
                        className="backdrop-blur-sm font-semibold"
                      >
                        {getStatusLabel(property.status)}
                      </Badge>
                    </div>
                    {property.views > 0 && (
                      <div className="absolute top-3 right-3">
                        <Badge variant="secondary" className="bg-background/90 backdrop-blur-sm">
                          {property.views} visualizações
                        </Badge>
                      </div>
                    )}
                  </div>

                  <CardHeader className="gap-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-lg line-clamp-1">
                        {property.title}
                      </h3>
                    </div>
                    <div className="flex items-center text-muted-foreground text-sm gap-1">
                      <MapPin className="w-4 h-4 flex-shrink-0" />
                      <span className="line-clamp-1">{property.location}</span>
                    </div>
                  </CardHeader>

                  <CardContent className="flex-1">
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      {property.bedrooms > 0 && (
                        <div className="flex items-center gap-1">
                          <Bed className="w-4 h-4" />
                          <span>{property.bedrooms}</span>
                        </div>
                      )}
                      {property.bathrooms > 0 && (
                        <div className="flex items-center gap-1">
                          <Bath className="w-4 h-4" />
                          <span>{property.bathrooms}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1">
                        <Maximize className="w-4 h-4" />
                        <span>{property.area}m²</span>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">
                        {getPropertyTypeLabel(property.propertyType)}
                      </span>
                    </div>
                  </CardContent>

                  <CardFooter className="border-t pt-4 flex-col gap-3">
                    <div className="flex items-center justify-between w-full">
                      <div>
                        <div className="text-2xl font-bold text-primary">
                          {formatPrice(property.price)}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        data-testid={`button-view-${property.id}`}
                      >
                        Ver Detalhes
                      </Button>
                    </div>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleWhatsAppSchedule(property);
                      }}
                      data-testid={`button-schedule-${property.id}`}
                    >
                      <MessageCircle className="w-4 h-4 mr-2" />
                      Agende sua Visita
                    </Button>
                  </CardFooter>
                </Card>
              </Link>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="w-16 h-16 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              Nenhum imóvel encontrado
            </h3>
            <p className="text-muted-foreground text-center max-w-md">
              Tente ajustar os filtros para encontrar mais opções ou aguarde
              novos imóveis serem adicionados.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
