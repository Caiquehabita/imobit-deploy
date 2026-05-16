import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { QRCodeSVG } from "qrcode.react";
import type { Property } from "@shared/schema";
import { safeParseArray } from "@/lib/utils";
import {
  Search,
  Copy,
  Download,
  Share2,
  Instagram,
  Facebook,
  MessageCircle,
  Sparkles,
  Bed,
  Bath,
  Maximize,
  MapPin,
  Link2,
  Image,
  RefreshCw,
  Check,
  ExternalLink,
  Building2,
  QrCode,
} from "lucide-react";
import { SiFacebook, SiInstagram, SiWhatsapp } from "react-icons/si";

const formatPrice = (price: number) =>
  price.toLocaleString("pt-PT", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const getPropertyTypeLabel = (type: string) => {
  const map: Record<string, string> = {
    apartment: "Apartamento",
    house: "Moradia",
    condo: "Condomínio",
    land: "Terreno",
    commercial: "Comercial",
  };
  return map[type] || type;
};

function CopyButton({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast({ title: "Copiado!", description: "Texto copiado para a área de transferência." });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Erro", description: "Não foi possível copiar.", variant: "destructive" });
    }
  };

  return (
    <Button variant="outline" size="sm" onClick={handleCopy} data-testid="button-copy-text">
      {copied ? <Check className="h-3.5 w-3.5 mr-1.5 text-green-500" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}
      {copied ? "Copiado!" : label}
    </Button>
  );
}

function SocialCard({ property }: { property: Property }) {
  const images = safeParseArray(property.images);
  const mainImage = images[0] || "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";

  return (
    <div
      id="social-card-preview"
      className="relative rounded-xl overflow-hidden w-full aspect-[4/5] max-w-sm mx-auto shadow-lg"
      style={{ fontFamily: "Inter, sans-serif" }}
    >
      <img
        src={mainImage}
        alt={property.title}
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/10" />

      <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
        <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-lg px-3 py-1.5 flex items-center gap-2">
          <Building2 className="h-3.5 w-3.5 text-white" />
          <span className="text-white text-xs font-semibold tracking-wide">Central de Imóveis</span>
        </div>
        <div className="bg-amber-500 rounded-lg px-2 py-1">
          <span className="text-white text-xs font-bold">
            {property.type === "rent" ? "ARRENDAR" : "VENDA"}
          </span>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 p-5 space-y-3">
        <div>
          <p className="text-white/70 text-xs font-medium uppercase tracking-widest mb-1">
            {getPropertyTypeLabel(property.propertyType)}
          </p>
          <h2 className="text-white font-bold text-xl leading-tight line-clamp-2">
            {property.title}
          </h2>
        </div>

        <div className="flex items-center gap-1.5 text-white/80">
          <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
          <span className="text-sm truncate">{property.location}, {property.city}</span>
        </div>

        <div className="flex items-center gap-3 text-white/80 text-sm">
          {property.bedrooms > 0 && (
            <span className="flex items-center gap-1">
              <Bed className="h-3.5 w-3.5" /> {property.bedrooms}
            </span>
          )}
          {property.bathrooms > 0 && (
            <span className="flex items-center gap-1">
              <Bath className="h-3.5 w-3.5" /> {property.bathrooms}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Maximize className="h-3.5 w-3.5" /> {property.area} m²
          </span>
        </div>

        <div className="border-t border-white/20 pt-3 flex items-center justify-between">
          <div>
            <p className="text-white/60 text-xs">Preço</p>
            <p className="text-white font-bold text-2xl">{formatPrice(property.price)} €</p>
            {property.type === "rent" && (
              <p className="text-white/60 text-xs">por mês</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-white/60 text-xs">Ref.</p>
            <p className="text-white font-mono text-sm">{property.id.slice(0, 8).toUpperCase()}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function AITextTab({ property }: { property: Property }) {
  const [content, setContent] = useState<{
    instagram?: string;
    facebook?: string;
    whatsapp?: string;
  }>({});
  const [activeTab, setActiveTab] = useState("instagram");
  const { toast } = useToast();

  const generateMutation = useMutation({
    mutationFn: async (platform: string) => {
      const res = await apiRequest("POST", `/api/properties/${property.id}/social-content`, { platform });
      return res.json();
    },
    onSuccess: (data, platform) => {
      setContent((prev) => ({ ...prev, [platform]: data.content }));
    },
    onError: () => {
      toast({ title: "Erro ao gerar texto", description: "Tente novamente.", variant: "destructive" });
    },
  });

  const platforms = [
    { key: "instagram", label: "Instagram", icon: SiInstagram, color: "text-pink-500" },
    { key: "facebook", label: "Facebook", icon: SiFacebook, color: "text-blue-500" },
    { key: "whatsapp", label: "WhatsApp", icon: SiWhatsapp, color: "text-green-500" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 p-3 rounded-md bg-muted/50 border">
        <Sparkles className="h-4 w-4 text-amber-500 flex-shrink-0" />
        <p className="text-sm text-muted-foreground">
          A IA gera textos otimizados para cada plataforma com base nos dados do imóvel.
        </p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {platforms.map((p) => (
          <button
            key={p.key}
            onClick={() => setActiveTab(p.key)}
            data-testid={`button-platform-tab-${p.key}`}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md border text-sm font-medium transition-colors ${
              activeTab === p.key
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-muted border-border hover:bg-muted/80 text-muted-foreground"
            }`}
          >
            <p.icon className={`h-3.5 w-3.5 ${activeTab === p.key ? "text-primary-foreground" : p.color}`} />
            {p.label}
          </button>
        ))}
      </div>

      {platforms.map((p) => (
        <div key={p.key} className={activeTab === p.key ? "space-y-3" : "hidden"}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <p.icon className={`h-4 w-4 ${p.color}`} />
              <span className="font-medium text-sm">Texto para {p.label}</span>
            </div>
            <div className="flex gap-2">
              {content[p.key as keyof typeof content] && (
                <CopyButton text={content[p.key as keyof typeof content]!} label="Copiar Texto" />
              )}
              <Button
                size="sm"
                onClick={() => generateMutation.mutate(p.key)}
                disabled={generateMutation.isPending}
                data-testid={`button-generate-${p.key}`}
              >
                {generateMutation.isPending ? (
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                ) : content[p.key as keyof typeof content] ? (
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                )}
                {content[p.key as keyof typeof content] ? "Gerar Novamente" : "Gerar com IA"}
              </Button>
            </div>
          </div>

          {content[p.key as keyof typeof content] ? (
            <Textarea
              value={content[p.key as keyof typeof content]}
              onChange={(e) =>
                setContent((prev) => ({ ...prev, [p.key]: e.target.value }))
              }
              className="min-h-[200px] text-sm font-mono resize-none"
              data-testid={`textarea-${p.key}-content`}
            />
          ) : (
            <div className="border border-dashed rounded-md p-8 flex flex-col items-center justify-center gap-3 text-center bg-muted/30">
              <p.icon className={`h-8 w-8 ${p.color} opacity-40`} />
              <p className="text-sm text-muted-foreground">
                Clique em "Gerar com IA" para criar o texto otimizado para {p.label}
              </p>
            </div>
          )}

          {p.key === "instagram" && content.instagram && (
            <p className="text-xs text-muted-foreground">
              Caracteres: {content.instagram.length} / 2.200 máx.
            </p>
          )}
          {p.key === "facebook" && content.facebook && (
            <p className="text-xs text-muted-foreground">
              Partilhe diretamente na sua página de Facebook ou grupo de imóveis.
            </p>
          )}
          {p.key === "whatsapp" && content.whatsapp && (
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="text-green-600 border-green-200"
                onClick={() => {
                  const msg = encodeURIComponent(content.whatsapp || "");
                  window.open(`https://wa.me/?text=${msg}`, "_blank");
                }}
                data-testid="button-send-whatsapp"
              >
                <SiWhatsapp className="h-3.5 w-3.5 mr-1.5" />
                Enviar WhatsApp
              </Button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function PhotosTab({ property }: { property: Property }) {
  const images = safeParseArray(property.images);
  const { toast } = useToast();

  const handleDownload = async (url: string, index: number) => {
    try {
      const proxyUrl = `/api/photo-proxy?url=${encodeURIComponent(url)}`;
      const a = document.createElement("a");
      a.href = proxyUrl;
      a.download = `${property.title.replace(/[^a-zA-Z0-9]/g, "_")}_foto_${index + 1}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      toast({ title: "Erro ao baixar", description: "Tente abrir a foto e salvar manualmente.", variant: "destructive" });
    }
  };

  const handleDownloadAll = () => {
    images.forEach((url, i) => {
      setTimeout(() => handleDownload(url, i), i * 400);
    });
    toast({ title: `Baixando ${images.length} fotos...`, description: "Aguarde o download de todas as fotos." });
  };

  if (images.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted-foreground">
        <Image className="h-10 w-10 opacity-30" />
        <p>Este imóvel não tem fotos disponíveis.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-sm text-muted-foreground">
          {images.length} foto{images.length !== 1 ? "s" : ""} disponíve{images.length !== 1 ? "is" : "l"}
        </p>
        <Button size="sm" onClick={handleDownloadAll} data-testid="button-download-all-photos">
          <Download className="h-3.5 w-3.5 mr-1.5" />
          Baixar Todas
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {images.map((url, i) => (
          <div key={i} className="group relative aspect-square rounded-md overflow-hidden border bg-muted">
            <img
              src={url}
              alt={`Foto ${i + 1}`}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-end justify-center pb-2 gap-1.5 opacity-0 group-hover:opacity-100">
              <Button
                size="sm"
                variant="secondary"
                className="h-7 px-2 text-xs"
                onClick={() => handleDownload(url, i)}
                data-testid={`button-download-photo-${i}`}
              >
                <Download className="h-3 w-3 mr-1" />
                Baixar
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="h-7 px-2 text-xs"
                onClick={() => window.open(url, "_blank")}
                data-testid={`button-open-photo-${i}`}
              >
                <ExternalLink className="h-3 w-3 mr-1" />
                Abrir
              </Button>
            </div>
            <div className="absolute top-1.5 left-1.5">
              <span className="bg-black/60 text-white text-[10px] rounded px-1.5 py-0.5 font-mono">
                {i + 1}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ShareTab({ property }: { property: Property }) {
  const propertyUrl = `${window.location.origin}/properties/${property.id}`;
  const { toast } = useToast();

  const copyUrl = async () => {
    await navigator.clipboard.writeText(propertyUrl);
    toast({ title: "Link copiado!", description: "Link do imóvel copiado." });
  };

  const whatsappMsg = encodeURIComponent(
    `Olá! Veja este imóvel na Central de Imóveis:\n\n*${property.title}*\n${formatPrice(property.price)} €\n${property.location}, ${property.city}\n\n${propertyUrl}`
  );

  const facebookShare = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(propertyUrl)}`;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm font-medium">Link do Imóvel</p>
        <div className="flex gap-2">
          <Input value={propertyUrl} readOnly className="text-sm font-mono" data-testid="input-property-url" />
          <Button variant="outline" size="icon" onClick={copyUrl} data-testid="button-copy-url">
            <Copy className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => window.open(propertyUrl, "_blank")} data-testid="button-open-url">
            <ExternalLink className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium">Partilhar Diretamente</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Button
            variant="outline"
            className="border-green-200 text-green-700 dark:text-green-400 gap-2 h-12"
            onClick={() => window.open(`https://wa.me/?text=${whatsappMsg}`, "_blank")}
            data-testid="button-share-whatsapp"
          >
            <SiWhatsapp className="h-5 w-5" />
            WhatsApp
          </Button>
          <Button
            variant="outline"
            className="border-blue-200 text-blue-700 dark:text-blue-400 gap-2 h-12"
            onClick={() => window.open(facebookShare, "_blank")}
            data-testid="button-share-facebook"
          >
            <SiFacebook className="h-5 w-5" />
            Facebook
          </Button>
          <Button
            variant="outline"
            className="gap-2 h-12"
            onClick={() => {
              if (navigator.share) {
                navigator.share({ title: property.title, url: propertyUrl });
              } else {
                copyUrl();
              }
            }}
            data-testid="button-share-native"
          >
            <Share2 className="h-5 w-5" />
            Partilhar
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium flex items-center gap-2">
          <QrCode className="h-4 w-4" />
          QR Code
        </p>
        <div className="flex flex-col items-center gap-3 p-4 rounded-md bg-muted/50 border">
          <div className="bg-white p-3 rounded-lg">
            <QRCodeSVG value={propertyUrl} size={160} level="H" includeMargin />
          </div>
          <p className="text-xs text-muted-foreground text-center">
            Adicione este QR Code a flyers, cartazes ou apresentações.<br />
            Aponte a câmara para abrir o imóvel diretamente.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium">Exportar PDF</p>
        <Button
          variant="outline"
          className="w-full gap-2"
          onClick={() => window.open(`/api/properties/${property.id}/pdf`, "_blank")}
          data-testid="button-download-pdf"
        >
          <Download className="h-4 w-4" />
          Baixar Ficha PDF do Imóvel
        </Button>
      </div>
    </div>
  );
}

export default function SocialKit() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);

  const { data: properties, isLoading } = useQuery<Property[]>({
    queryKey: ["/api/properties"],
  });

  const filtered = (properties || []).filter((p) => {
    const q = searchTerm.toLowerCase();
    return (
      p.title.toLowerCase().includes(q) ||
      p.location.toLowerCase().includes(q) ||
      p.city.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Share2 className="h-6 w-6 text-primary" />
          Kit de Partilha Social
        </h1>
        <p className="text-muted-foreground mt-1">
          Selecione um imóvel e gere todo o conteúdo para partilhar nas redes sociais.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Pesquisar imóvel..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
              data-testid="input-search-property"
            />
          </div>

          <div className="space-y-2 max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full rounded-md" />
              ))
            ) : filtered.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-8">
                Nenhum imóvel encontrado.
              </div>
            ) : (
              filtered.map((p) => {
                const images = safeParseArray(p.images);
                const isSelected = selectedProperty?.id === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelectedProperty(p)}
                    data-testid={`button-select-property-${p.id}`}
                    className={`w-full text-left rounded-md border p-3 transition-colors flex gap-3 ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border hover-elevate bg-card"
                    }`}
                  >
                    <div className="h-14 w-14 flex-shrink-0 rounded-md overflow-hidden bg-muted">
                      {images[0] ? (
                        <img src={images[0]} alt={p.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center">
                          <Building2 className="h-5 w-5 text-muted-foreground/40" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium leading-tight line-clamp-1">{p.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                        {p.location}, {p.city}
                      </p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-xs font-semibold text-primary">{formatPrice(p.price)} €</span>
                        {images.length > 0 && (
                          <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                            <Image className="h-3 w-3" /> {images.length}
                          </span>
                        )}
                        {p.isAuction && (
                          <Badge variant="destructive" className="text-[10px] h-4 px-1.5">
                            Leilão
                          </Badge>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div>
          {!selectedProperty ? (
            <div className="flex flex-col items-center justify-center h-full min-h-[400px] gap-4 text-center border rounded-lg bg-muted/20">
              <div className="p-4 rounded-full bg-muted">
                <Share2 className="h-8 w-8 text-muted-foreground/50" />
              </div>
              <div>
                <p className="font-medium text-muted-foreground">Selecione um imóvel</p>
                <p className="text-sm text-muted-foreground/70 mt-1">
                  Escolha um imóvel na lista para aceder às ferramentas de partilha.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <h2 className="font-semibold text-lg leading-tight">{selectedProperty.title}</h2>
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {selectedProperty.location}, {selectedProperty.city}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline">{getPropertyTypeLabel(selectedProperty.propertyType)}</Badge>
                  <Badge variant="secondary">{formatPrice(selectedProperty.price)} €</Badge>
                  <span className="text-xs text-muted-foreground font-mono">
                    Ref: {selectedProperty.id.slice(0, 8).toUpperCase()}
                  </span>
                </div>
              </div>

              <Tabs defaultValue="card" className="w-full">
                <TabsList className="w-full grid grid-cols-4">
                  <TabsTrigger value="card" data-testid="tab-social-card">
                    <Image className="h-3.5 w-3.5 mr-1.5" />
                    <span className="hidden sm:inline">Social Card</span>
                  </TabsTrigger>
                  <TabsTrigger value="texts" data-testid="tab-ai-texts">
                    <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                    <span className="hidden sm:inline">Textos IA</span>
                  </TabsTrigger>
                  <TabsTrigger value="photos" data-testid="tab-photos">
                    <Image className="h-3.5 w-3.5 mr-1.5" />
                    <span className="hidden sm:inline">Fotos</span>
                  </TabsTrigger>
                  <TabsTrigger value="share" data-testid="tab-share">
                    <Share2 className="h-3.5 w-3.5 mr-1.5" />
                    <span className="hidden sm:inline">Partilhar</span>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="card" className="mt-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <p className="text-sm font-medium mb-3">Pré-visualização do Social Card</p>
                      <SocialCard property={selectedProperty} />
                    </div>
                    <div className="space-y-4">
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-sm">Como usar o Social Card</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3 text-sm text-muted-foreground">
                          <div className="flex gap-2">
                            <span className="font-semibold text-foreground shrink-0">1.</span>
                            <p>Faça uma captura de ecrã do cartão à esquerda para o guardar como imagem.</p>
                          </div>
                          <div className="flex gap-2">
                            <span className="font-semibold text-foreground shrink-0">2.</span>
                            <p>Use o separador "Textos IA" para gerar a legenda ideal para cada plataforma.</p>
                          </div>
                          <div className="flex gap-2">
                            <span className="font-semibold text-foreground shrink-0">3.</span>
                            <p>Publique a imagem com o texto copiado no Instagram, Facebook ou WhatsApp.</p>
                          </div>
                          <div className="flex gap-2">
                            <span className="font-semibold text-foreground shrink-0">4.</span>
                            <p>Use o separador "Fotos" para baixar as fotografias originais do imóvel.</p>
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardContent className="pt-4 space-y-2">
                          <p className="text-sm font-medium">Detalhes do Imóvel</p>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            {selectedProperty.bedrooms > 0 && (
                              <div className="flex items-center gap-1.5 text-muted-foreground">
                                <Bed className="h-3.5 w-3.5" />
                                <span>{selectedProperty.bedrooms} quarto{selectedProperty.bedrooms !== 1 ? "s" : ""}</span>
                              </div>
                            )}
                            {selectedProperty.bathrooms > 0 && (
                              <div className="flex items-center gap-1.5 text-muted-foreground">
                                <Bath className="h-3.5 w-3.5" />
                                <span>{selectedProperty.bathrooms} casa{selectedProperty.bathrooms !== 1 ? "s" : ""} de banho</span>
                              </div>
                            )}
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                              <Maximize className="h-3.5 w-3.5" />
                              <span>{selectedProperty.area} m²</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                              <Building2 className="h-3.5 w-3.5" />
                              <span>{getPropertyTypeLabel(selectedProperty.propertyType)}</span>
                            </div>
                          </div>
                          {selectedProperty.description && (
                            <p className="text-xs text-muted-foreground border-t pt-2 line-clamp-3">
                              {selectedProperty.description}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="texts" className="mt-4">
                  <Card>
                    <CardContent className="pt-6">
                      <AITextTab property={selectedProperty} />
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="photos" className="mt-4">
                  <Card>
                    <CardContent className="pt-6">
                      <PhotosTab property={selectedProperty} />
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="share" className="mt-4">
                  <Card>
                    <CardContent className="pt-6">
                      <ShareTab property={selectedProperty} />
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
