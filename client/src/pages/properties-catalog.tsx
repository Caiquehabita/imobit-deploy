import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { trackVerImovel } from "@/lib/gtag";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Building2,
  Bed,
  Bath,
  Maximize,
  MapPin,
  Search,
  Filter,
  MessageCircle,
  X,
  ChevronDown,
  TrendingUp,
  Star,
} from "lucide-react";
import type { Property } from "@shared/schema";
import { openChatFuel } from "@/lib/chatfuel";
import { safeParseArray } from "@/lib/utils";

export default function PropertiesCatalogPage() {
  const [search, setSearch] = useState("");
  const [compareMode, setCompareMode] = useState(false);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(true);
  const [filters, setFilters] = useState({
    propertyType: "",
    type: "",
    minPrice: "",
    maxPrice: "",
    minBedrooms: "",
    minArea: "",
  });

  const { data: propertiesData, isLoading } = useQuery<Property[]>({
    queryKey: ["/api/properties"],
  });

  const filteredProperties = useMemo(() => {
    if (!propertiesData) return [];

    return propertiesData.filter((property) => {
      const matchesSearch =
        search === "" ||
        property.title.toLowerCase().includes(search.toLowerCase()) ||
        property.location.toLowerCase().includes(search.toLowerCase()) ||
        property.city.toLowerCase().includes(search.toLowerCase());

      const matchesPropertyType =
        filters.propertyType === "" ||
        property.propertyType === filters.propertyType;

      const matchesType =
        filters.type === "" || property.type === filters.type;

      const matchesMinPrice =
        filters.minPrice === "" ||
        property.price >= parseInt(filters.minPrice);

      const matchesMaxPrice =
        filters.maxPrice === "" ||
        property.price <= parseInt(filters.maxPrice);

      const matchesMinBedrooms =
        filters.minBedrooms === "" ||
        property.bedrooms >= parseInt(filters.minBedrooms);

      const matchesMinArea =
        filters.minArea === "" ||
        property.area >= parseInt(filters.minArea);

      return (
        matchesSearch &&
        matchesPropertyType &&
        matchesType &&
        matchesMinPrice &&
        matchesMaxPrice &&
        matchesMinBedrooms &&
        matchesMinArea
      );
    });
  }, [propertiesData, search, filters]);

  const compareProperties = filteredProperties.filter((p) =>
    selectedForCompare.includes(p.id)
  );

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: "EUR",
    }).format(price);
  };

  const calculateYield = (rentalPrice: number | null | undefined, price: number) => {
    if (!rentalPrice || rentalPrice <= 0 || price <= 0) return null;
    return ((rentalPrice * 12) / price) * 100;
  };

  const renderStars = (rating: number | null | undefined) => {
    const rate = rating || 0;
    const stars = [];
    for (let i = 0; i < 5; i++) {
      stars.push(
        <Star
          key={i}
          className={`w-4 h-4 ${i < rate ? "fill-amber-400 text-amber-400" : "text-slate-300 dark:text-slate-600"}`}
        />
      );
    }
    return stars;
  };

  const toggleCompare = (propertyId: string) => {
    setSelectedForCompare((prev) =>
      prev.includes(propertyId)
        ? prev.filter((id) => id !== propertyId)
        : [...prev, propertyId].slice(-4) // Max 4 properties
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-2">
            Catálogo de Imóveis
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-400">
            Descubra os melhores imóveis disponíveis na Margem Sul e Setúbal
          </p>
        </div>

        {/* Search Bar */}
        <div className="mb-8">
          <div className="relative">
            <Search className="absolute left-4 top-3 text-slate-400 h-5 w-5" />
            <Input
              placeholder="Buscar por localização, tipo de imóvel..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-12 py-3 text-base rounded-lg border-slate-300 dark:border-slate-600 dark:bg-slate-800"
              data-testid="input-search-properties"
            />
          </div>
        </div>

        {/* Main Layout */}
        <div className="flex gap-6">
          {/* Filters Sidebar */}
          <div
            className={`${
              showFilters ? "w-80" : "w-0"
            } transition-all duration-300 overflow-hidden`}
          >
            <Card className="sticky top-6 rounded-lg border-slate-200 dark:border-slate-700">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Filter className="h-5 w-5" />
                    Filtros
                  </h3>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setShowFilters(false)}
                    data-testid="button-hide-filters"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-6">
                {/* Property Type Filter */}
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                    Tipo de Imóvel
                  </label>
                  <Select
                    value={filters.propertyType}
                    onValueChange={(value) =>
                      setFilters((prev) => ({
                        ...prev,
                        propertyType: value,
                      }))
                    }
                  >
                    <SelectTrigger className="dark:bg-slate-700 dark:border-slate-600">
                      <SelectValue placeholder="Todos os tipos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Todos</SelectItem>
                      <SelectItem value="apartment">Apartamento</SelectItem>
                      <SelectItem value="house">Casa</SelectItem>
                      <SelectItem value="condo">Condomínio</SelectItem>
                      <SelectItem value="land">Terreno</SelectItem>
                      <SelectItem value="commercial">Comercial</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Transaction Type */}
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                    Tipo de Transação
                  </label>
                  <Select
                    value={filters.type}
                    onValueChange={(value) =>
                      setFilters((prev) => ({ ...prev, type: value }))
                    }
                  >
                    <SelectTrigger className="dark:bg-slate-700 dark:border-slate-600">
                      <SelectValue placeholder="Venda ou Aluguel" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Todos</SelectItem>
                      <SelectItem value="sale">Venda</SelectItem>
                      <SelectItem value="rent">Aluguel</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Price Range */}
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3 block">
                    Faixa de Preço
                  </label>
                  <div className="space-y-2">
                    <Input
                      type="number"
                      placeholder="Mínimo (€)"
                      value={filters.minPrice}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          minPrice: e.target.value,
                        }))
                      }
                      className="dark:bg-slate-700 dark:border-slate-600"
                      data-testid="input-min-price"
                    />
                    <Input
                      type="number"
                      placeholder="Máximo (€)"
                      value={filters.maxPrice}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          maxPrice: e.target.value,
                        }))
                      }
                      className="dark:bg-slate-700 dark:border-slate-600"
                      data-testid="input-max-price"
                    />
                  </div>
                </div>

                {/* Bedrooms */}
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                    Quartos Mínimos
                  </label>
                  <Select
                    value={filters.minBedrooms}
                    onValueChange={(value) =>
                      setFilters((prev) => ({
                        ...prev,
                        minBedrooms: value,
                      }))
                    }
                  >
                    <SelectTrigger className="dark:bg-slate-700 dark:border-slate-600">
                      <SelectValue placeholder="Qualquer quantidade" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Qualquer</SelectItem>
                      <SelectItem value="1">1+</SelectItem>
                      <SelectItem value="2">2+</SelectItem>
                      <SelectItem value="3">3+</SelectItem>
                      <SelectItem value="4">4+</SelectItem>
                      <SelectItem value="5">5+</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Area */}
                <div>
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                    Área Mínima (m²)
                  </label>
                  <Input
                    type="number"
                    placeholder="Mínimo"
                    value={filters.minArea}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, minArea: e.target.value }))
                    }
                    className="dark:bg-slate-700 dark:border-slate-600"
                    data-testid="input-min-area"
                  />
                </div>

                {/* Clear Filters */}
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() =>
                    setFilters({
                      propertyType: "",
                      type: "",
                      minPrice: "",
                      maxPrice: "",
                      minBedrooms: "",
                      minArea: "",
                    })
                  }
                  data-testid="button-clear-filters"
                >
                  Limpar Filtros
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Properties Grid */}
          <div className="flex-1">
            {/* Top Bar */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                {!showFilters && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowFilters(true)}
                    className="gap-2"
                    data-testid="button-show-filters"
                  >
                    <Filter className="h-4 w-4" />
                    Mostrar Filtros
                  </Button>
                )}
                <p className="text-slate-600 dark:text-slate-400 font-medium">
                  {filteredProperties.length} imóvel
                  {filteredProperties.length !== 1 ? "is" : ""} encontrado
                  {filteredProperties.length !== 1 ? "s" : ""}
                </p>
              </div>

              {compareMode && selectedForCompare.length > 0 && (
                <div className="flex items-center gap-2">
                  <Badge variant="default" className="bg-primary">
                    {selectedForCompare.length} selecionados
                  </Badge>
                  <Button
                    size="sm"
                    className="gap-2"
                    onClick={() => {
                      /* Comparison logic */
                    }}
                    data-testid="button-compare-properties"
                  >
                    Comparar {selectedForCompare.length}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setCompareMode(false);
                      setSelectedForCompare([]);
                    }}
                    data-testid="button-cancel-compare"
                  >
                    Cancelar
                  </Button>
                </div>
              )}

              {!compareMode && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCompareMode(true)}
                  data-testid="button-enable-compare-mode"
                >
                  Ativar Comparação
                </Button>
              )}
            </div>

            {/* Properties Grid */}
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[...Array(6)].map((_, i) => (
                  <Card key={i} className="overflow-hidden">
                    <Skeleton className="h-48" />
                    <CardContent className="pt-4">
                      <Skeleton className="h-4 mb-2" />
                      <Skeleton className="h-4 w-2/3" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : filteredProperties.length === 0 ? (
              <div className="text-center py-12">
                <Building2 className="h-12 w-12 text-slate-400 mx-auto mb-4" />
                <p className="text-slate-600 dark:text-slate-400 text-lg">
                  Nenhum imóvel encontrado com esses critérios.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProperties.map((property) => {
                  const images = safeParseArray(property.images);
                  const features = safeParseArray(property.features);
                  const isSelected = selectedForCompare.includes(property.id);

                  return (
                    <Card
                      key={property.id}
                      className={`overflow-hidden transition-all hover-elevate ${
                        compareMode && isSelected
                          ? "ring-2 ring-primary"
                          : ""
                      }`}
                      data-testid={`card-property-${property.id}`}
                    >
                      {/* Image */}
                      <div className="relative h-48 bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        {images.length > 0 ? (
                          <img
                            src={images[0]}
                            alt={property.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="flex items-center justify-center h-full">
                            <Building2 className="h-12 w-12 text-slate-400" />
                          </div>
                        )}

                        {/* Badges */}
                        <div className="absolute top-3 left-3 right-3 flex gap-2 flex-wrap">
                          {property.featured && (
                            <Badge className="bg-amber-500 text-white">
                              Destaque
                            </Badge>
                          )}
                          {property.isAuction && (
                            <Badge className="bg-red-500 text-white">
                              Leilão
                            </Badge>
                          )}
                          <Badge
                            variant="secondary"
                            className="bg-slate-900/80 text-white"
                          >
                            {property.propertyType === "apartment"
                              ? "Apartamento"
                              : property.propertyType === "house"
                                ? "Casa"
                                : property.propertyType === "condo"
                                  ? "Condomínio"
                                  : "Imóvel"}
                          </Badge>
                        </div>

                        {/* Compare Checkbox */}
                        {compareMode && (
                          <div className="absolute bottom-3 right-3">
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => toggleCompare(property.id)}
                              data-testid={`checkbox-compare-${property.id}`}
                            />
                          </div>
                        )}
                      </div>

                      <CardContent className="pt-4">
                        {/* Title & Location */}
                        <Link href={`/properties/${property.id}`}>
                          <a className="block group">
                            <h3 className="font-semibold text-lg text-slate-900 dark:text-white group-hover:text-primary transition-colors">
                              {property.title}
                            </h3>
                          </a>
                        </Link>

                        <div className="flex items-center gap-1 text-slate-600 dark:text-slate-400 text-sm mt-1 mb-3">
                          <MapPin className="h-4 w-4" />
                          {property.city}
                        </div>

                        {/* Price */}
                        <div className="mb-3">
                          <p className="text-2xl font-bold text-primary">
                            {formatPrice(property.price)}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {property.type === "sale" ? "Venda" : "Aluguel"}
                          </p>
                        </div>

                        {/* Features */}
                        <div className="flex gap-4 text-sm text-slate-600 dark:text-slate-400 mb-3 pb-3 border-b border-slate-200 dark:border-slate-700">
                          {property.bedrooms > 0 && (
                            <div className="flex items-center gap-1">
                              <Bed className="h-4 w-4" />
                              <span>{property.bedrooms}</span>
                            </div>
                          )}
                          {property.bathrooms > 0 && (
                            <div className="flex items-center gap-1">
                              <Bath className="h-4 w-4" />
                              <span>{property.bathrooms}</span>
                            </div>
                          )}
                          {property.area > 0 && (
                            <div className="flex items-center gap-1">
                              <Maximize className="h-4 w-4" />
                              <span>{property.area}m²</span>
                            </div>
                          )}
                        </div>

                        {/* Features List */}
                        {features.length > 0 && (
                          <div className="mb-3">
                            <div className="flex flex-wrap gap-1">
                              {features.slice(0, 3).map((feature, idx) => (
                                <Badge
                                  key={idx}
                                  variant="secondary"
                                  className="text-xs"
                                >
                                  {feature}
                                </Badge>
                              ))}
                              {features.length > 3 && (
                                <Badge variant="secondary" className="text-xs">
                                  +{features.length - 3}
                                </Badge>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Yield and Rating */}
                        <div className="space-y-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg mb-3 border border-slate-200 dark:border-slate-700">
                          {/* Yield */}
                          {calculateYield(property.rentalPrice, property.price) !== null && (
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <TrendingUp className="h-5 w-5 text-green-500" />
                                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                                  Yield
                                </span>
                              </div>
                              <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 font-bold">
                                {calculateYield(property.rentalPrice, property.price)?.toFixed(2)}%
                              </Badge>
                            </div>
                          )}

                          {/* Rating */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Star className="h-5 w-5 text-amber-500 fill-amber-500" />
                              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                                Avaliação
                              </span>
                            </div>
                            <div className="flex gap-1">
                              {renderStars(property.rating)}
                            </div>
                          </div>
                        </div>
                      </CardContent>

                      <CardFooter className="flex gap-2">
                        <Link href={`/properties/${property.id}`}>
                          <a className="flex-1">
                            <Button
                              variant="default"
                              className="w-full"
                              data-testid={`button-view-${property.id}`}
                              onClick={() => trackVerImovel(property.title)}
                            >
                              Ver Detalhes
                            </Button>
                          </a>
                        </Link>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => openChatFuel()}
                          data-testid={`button-chat-${property.id}`}
                        >
                          <MessageCircle className="h-4 w-4" />
                        </Button>
                      </CardFooter>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
