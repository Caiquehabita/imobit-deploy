import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { Link } from "wouter";
import { useFavorites } from "@/hooks/use-favorites";
import { trackWhatsAppClick, trackAgendarVisita } from "@/lib/gtag";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Building2,
  Bed,
  Bath,
  Maximize,
  MapPin,
  ArrowLeft,
  Calendar,
  Eye,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Video,
  Heart,
  Meh,
  ThumbsDown,
  Share2,
  QrCode,
  Calculator,
  Download,
  Receipt,
  Phone,
  Copy,
  Check,
} from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { QRCodeSVG } from "qrcode.react";
import type { Property } from "@shared/schema";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { SiWhatsapp, SiFacebook } from "react-icons/si";
import { safeParseArray } from "@/lib/utils";

export default function PropertyDetailsPage() {
  const [, params] = useRoute("/properties/:id");
  const propertyId = params?.id;
  const { toast } = useToast();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [appointmentDialogOpen, setAppointmentDialogOpen] = useState(false);
  const [userFeedback, setUserFeedback] = useState<'love' | 'ok' | 'dislike' | null>(null);
  const [propertyUrl, setPropertyUrl] = useState<string>("");
  const [linkCopied, setLinkCopied] = useState(false);
  const [viewerCount, setViewerCount] = useState<number>(1);
  const wsViewRef = useRef<WebSocket | null>(null);
  const { isFavorite, toggleFavorite } = useFavorites();

  const [mortgageDownPayment, setMortgageDownPayment] = useState(20);
  const [mortgageRate, setMortgageRate] = useState(3.5);
  const [mortgageTerm, setMortgageTerm] = useState(30);
  const [appointmentData, setAppointmentData] = useState({
    name: "",
    email: "",
    phone: "",
    scheduledAt: "",
    notes: "",
  });

  const { data: property, isLoading } = useQuery<Property>({
    queryKey: ["/api/properties", propertyId],
    queryFn: async () => {
      const response = await fetch(`/api/properties/${propertyId}`);
      if (!response.ok) throw new Error("Property not found");
      return response.json();
    },
    enabled: !!propertyId,
  });

  const { data: user } = useQuery<{ id: string } | null>({
    queryKey: ["/api/auth/user"],
  });

  const createAppointmentMutation = useMutation({
    mutationFn: async (data: typeof appointmentData) => {
      const leadResponse = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          phone: data.phone,
          propertyInterest: property?.title || "",
          interestedPropertyId: propertyId,
          source: "website",
          status: "new",
        }),
      });
      if (!leadResponse.ok) throw new Error("Failed to create lead");
      const lead = await leadResponse.json();

      const appointmentResponse = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: propertyId,
          leadId: lead.id,
          consultantId: user?.id || null,
          scheduledAt: new Date(data.scheduledAt).toISOString(),
          notes: data.notes,
          status: "scheduled",
          location: property?.address || property?.location || "",
        }),
      });
      if (!appointmentResponse.ok) throw new Error("Failed to create appointment");
      return appointmentResponse.json();
    },
    onSuccess: () => {
      toast({
        title: "Visita agendada!",
        description: "Sua visita foi agendada com sucesso. Entraremos em contato em breve.",
      });
      setAppointmentDialogOpen(false);
      setAppointmentData({ name: "", email: "", phone: "", scheduledAt: "", notes: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
    },
    onError: () => {
      toast({
        title: "Erro ao agendar visita",
        description: "Tente novamente mais tarde.",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    setPropertyUrl(window.location.href);
  }, []);

  // WebSocket viewer count
  useEffect(() => {
    if (!propertyId) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsViewRef.current = ws;
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "view_property", propertyId }));
    };
    ws.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type === "viewer_count" && data.propertyId === propertyId) {
          setViewerCount(Math.max(1, data.count));
        }
      } catch {}
    };
    return () => {
      try {
        ws.send(JSON.stringify({ type: "leave_property" }));
      } catch {}
      ws.close();
      wsViewRef.current = null;
    };
  }, [propertyId]);

  // Proactive Caique: open chat after 30s (once per property, per session)
  useEffect(() => {
    if (!propertyId) return;
    const sessionKey = `caique_proactive_${propertyId}`;
    if (sessionStorage.getItem(sessionKey)) return;
    const timer = setTimeout(() => {
      sessionStorage.setItem(sessionKey, "1");
      window.dispatchEvent(
        new CustomEvent("caique:open", {
          detail: {
            message: property
              ? `Olá! Estou a ver que tem interesse no imóvel "${property.title}". Posso ajudar com mais informações ou agendar uma visita?`
              : "Olá! Posso ajudar com informações sobre este imóvel?",
          },
        })
      );
    }, 30000);
    return () => clearTimeout(timer);
  }, [propertyId, property]);

  const handleWhatsAppClick = () => {
    trackWhatsAppClick("whatsapp_imovel");
    apiRequest("POST", "/api/track-interaction", {
      type: "whatsapp_click",
      propertyTitle: property?.title,
      propertyId: property?.id,
    }).catch(() => {});
    const shareUrl = `${window.location.origin}/share/property/${property?.id}`;
    const message = `Olá! Tenho interesse no imóvel: ${property?.title} - ${formatPrice(property?.price || 0)} - ${property?.location}, ${property?.city}\n\n${shareUrl}`;
    const whatsappUrl = `https://wa.me/351910603386?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');
  };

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

  const calculateMonthlyPayment = (price: number, downPaymentPct: number, rate: number, years: number) => {
    const loanAmount = price * (1 - downPaymentPct / 100);
    if (loanAmount <= 0) return 0;
    const monthlyRate = rate / 100 / 12;
    const numPayments = years * 12;
    if (monthlyRate === 0) return loanAmount / numPayments;
    return (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, numPayments)) / (Math.pow(1 + monthlyRate, numPayments) - 1);
  };

  const calculateIMT = (price: number) => {
    const rate = 2.72;
    const tax = price * (rate / 100);
    return { rate, deduction: 0, tax };
  };

  const calculateStampDuty = (price: number) => {
    return price * 0.008;
  };

  const handleDownloadQR = () => {
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(propertyUrl)}&size=400x400&format=png`;
    const link = document.createElement('a');
    link.href = qrUrl;
    link.download = `qrcode-imovel-${property?.id?.slice(0, 8) || 'property'}.png`;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFalarComCaique = () => {
    trackWhatsAppClick("whatsapp_caique");
    apiRequest("POST", "/api/track-interaction", {
      type: "contact_request",
      propertyTitle: property?.title,
      propertyId: property?.id,
    }).catch(() => {});
    const shareUrl = `${window.location.origin}/share/property/${property?.id}`;
    const message = `Olá Caique! Gostaria de saber mais sobre o imóvel: ${property?.title} - ${formatPrice(property?.price || 0)} - ${property?.location}, ${property?.city}\n\n${shareUrl}`;
    const whatsappUrl = `https://wa.me/351910603386?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96 w-full rounded-lg" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton className="h-64 w-full" />
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Building2 className="w-16 h-16 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">Imóvel não encontrado</h3>
          <p className="text-muted-foreground text-center max-w-md mb-4">
            O imóvel que você está procurando não existe ou foi removido.
          </p>
          <Link href="/properties">
            <Button>Voltar para Imóveis</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const images = safeParseArray<string>(property.images);
  const features = safeParseArray<string>(property.features);
  const propertyImages =
    images.length > 0
      ? images
      : ["https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800"];

  const nextImage = () => {
    setCurrentImageIndex((prev) =>
      prev === propertyImages.length - 1 ? 0 : prev + 1
    );
  };

  const prevImage = () => {
    setCurrentImageIndex((prev) =>
      prev === 0 ? propertyImages.length - 1 : prev - 1
    );
  };

  const handleScheduleVisit = () => {
    trackAgendarVisita();
    createAppointmentMutation.mutate(appointmentData);
  };

  const handleShareWhatsApp = () => {
    trackWhatsAppClick("whatsapp_partilha");
    const shareUrl = `${window.location.origin}/share/property/${property?.id}`;
    const message = `Confira este imóvel incrível!\n\n${property?.title}\n${formatPrice(property?.price || 0)}\n${property?.location}, ${property?.city}\n\n${shareUrl}`;
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 flex-wrap">
        <Link href="/properties">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-3xl font-bold" data-testid="property-title">
            {property.title}
          </h1>
          <div className="flex items-center gap-2 mt-1 text-muted-foreground">
            <MapPin className="w-4 h-4" />
            <span>{property.location}</span>
          </div>
        </div>
        <Button
          size="icon"
          variant="outline"
          onClick={() => {
            toggleFavorite(property.id);
            toast({
              title: isFavorite(property.id) ? "Removido dos favoritos" : "Adicionado aos favoritos",
              description: isFavorite(property.id)
                ? `${property.title} removido da lista.`
                : `${property.title} guardado nos favoritos.`,
            });
          }}
          className={isFavorite(property.id) ? "text-red-500 border-red-300 dark:border-red-800" : ""}
          data-testid="button-favorite"
        >
          <Heart className={`w-5 h-5 ${isFavorite(property.id) ? "fill-red-500" : ""}`} />
        </Button>
      </div>

      <div className="space-y-4">
        <div className="relative h-96 md:h-[500px] rounded-lg overflow-hidden bg-muted group">
          <img
            src={propertyImages[currentImageIndex]}
            alt={`${property.title} - Imagem ${currentImageIndex + 1}`}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
            }}
          />
          {propertyImages.length > 1 && (
            <>
              <Button
                variant="secondary"
                size="icon"
                className="absolute left-4 top-1/2 -translate-y-1/2 bg-background/90 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={prevImage}
                data-testid="button-prev-image"
              >
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <Button
                variant="secondary"
                size="icon"
                className="absolute right-4 top-1/2 -translate-y-1/2 bg-background/90 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={nextImage}
                data-testid="button-next-image"
              >
                <ChevronRight className="w-5 h-5" />
              </Button>
            </>
          )}
          <div className="absolute top-4 left-4 flex gap-2 flex-wrap">
            <Badge className="bg-primary/90 backdrop-blur-sm text-white">
              {getTypeLabel(property.type)}
            </Badge>
            {property.views > 0 && (
              <Badge variant="secondary" className="bg-background/90 backdrop-blur-sm">
                <Eye className="w-3 h-3 mr-1" />
                {property.views} visualizações
              </Badge>
            )}
            <Badge
              variant="secondary"
              className="bg-red-500/90 backdrop-blur-sm text-white animate-pulse"
              data-testid="badge-live-viewers"
            >
              <div className="h-1.5 w-1.5 rounded-full bg-white mr-1.5" />
              {viewerCount} {viewerCount === 1 ? "pessoa a ver" : "pessoas a ver agora"}
            </Badge>
          </div>
          <div className="absolute top-4 right-4">
            <span className="bg-background/90 backdrop-blur-sm px-3 py-1.5 rounded-md text-sm font-medium">
              {currentImageIndex + 1} / {propertyImages.length}
            </span>
          </div>
          <div className="absolute bottom-4 left-4">
            <Badge 
              variant={getStatusVariant(property.status)}
              className="backdrop-blur-sm font-semibold"
            >
              {getStatusLabel(property.status)}
            </Badge>
          </div>
        </div>

        {propertyImages.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
            {propertyImages.map((image, index) => (
              <button
                key={index}
                onClick={() => setCurrentImageIndex(index)}
                className={`relative flex-shrink-0 w-20 h-20 rounded-md overflow-hidden border-2 transition-all hover-elevate ${
                  index === currentImageIndex
                    ? "border-primary ring-2 ring-primary/20"
                    : "border-transparent"
                }`}
                data-testid={`thumbnail-${index}`}
              >
                <img
                  src={image}
                  alt={`Miniatura ${index + 1}`}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=200";
                  }}
                />
              </button>
            ))}
          </div>
        )}

        <Card className="bg-gradient-to-r from-primary/5 to-primary/10 border-primary/20">
          <CardContent className="py-4">
            <div className="flex flex-col items-center gap-3">
              <p className="text-sm font-medium text-center">O que achou deste imóvel?</p>
              <div className="flex gap-4">
                <Button
                  variant={userFeedback === 'love' ? 'default' : 'outline'}
                  size="lg"
                  onClick={() => setUserFeedback(userFeedback === 'love' ? null : 'love')}
                  className={`flex-col h-auto gap-2 py-3 px-6 ${
                    userFeedback === 'love' ? 'bg-green-500 hover:bg-green-600 text-white border-green-500' : 'hover:border-green-500 hover:text-green-600'
                  }`}
                  data-testid="feedback-love"
                >
                  <Heart className={`w-6 h-6 ${userFeedback === 'love' ? 'fill-current' : ''}`} />
                  <span className="text-xs font-semibold">Adorei!</span>
                </Button>
                <Button
                  variant={userFeedback === 'ok' ? 'default' : 'outline'}
                  size="lg"
                  onClick={() => setUserFeedback(userFeedback === 'ok' ? null : 'ok')}
                  className={`flex-col h-auto gap-2 py-3 px-6 ${
                    userFeedback === 'ok' ? 'bg-yellow-500 hover:bg-yellow-600 text-white border-yellow-500' : 'hover:border-yellow-500 hover:text-yellow-600'
                  }`}
                  data-testid="feedback-ok"
                >
                  <Meh className="w-6 h-6" />
                  <span className="text-xs font-semibold">Interessante</span>
                </Button>
                <Button
                  variant={userFeedback === 'dislike' ? 'default' : 'outline'}
                  size="lg"
                  onClick={() => setUserFeedback(userFeedback === 'dislike' ? null : 'dislike')}
                  className={`flex-col h-auto gap-2 py-3 px-6 ${
                    userFeedback === 'dislike' ? 'bg-red-500 hover:bg-red-600 text-white border-red-500' : 'hover:border-red-500 hover:text-red-600'
                  }`}
                  data-testid="feedback-dislike"
                >
                  <ThumbsDown className="w-6 h-6" />
                  <span className="text-xs font-semibold">Não é pra mim</span>
                </Button>
              </div>
              {userFeedback && (
                <p className="text-xs text-muted-foreground animate-in fade-in slide-in-from-bottom-2">
                  {userFeedback === 'love' && 'Obrigado pelo feedback! Temos imóveis semelhantes.'}
                  {userFeedback === 'ok' && 'Legal! Explore mais opções abaixo.'}
                  {userFeedback === 'dislike' && 'Sem problema! Vamos te ajudar a encontrar o ideal.'}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Detalhes do Imóvel</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {property.bedrooms > 0 && (
                  <div className="flex flex-col items-center p-4 border rounded-lg">
                    <Bed className="w-6 h-6 text-primary mb-2" />
                    <span className="text-2xl font-bold">{property.bedrooms}</span>
                    <span className="text-sm text-muted-foreground">Quartos</span>
                  </div>
                )}
                {property.bathrooms > 0 && (
                  <div className="flex flex-col items-center p-4 border rounded-lg">
                    <Bath className="w-6 h-6 text-primary mb-2" />
                    <span className="text-2xl font-bold">{property.bathrooms}</span>
                    <span className="text-sm text-muted-foreground">Banheiros</span>
                  </div>
                )}
                <div className="flex flex-col items-center p-4 border rounded-lg">
                  <Maximize className="w-6 h-6 text-primary mb-2" />
                  <span className="text-2xl font-bold">{property.area}</span>
                  <span className="text-sm text-muted-foreground">m²</span>
                </div>
                <div className="flex flex-col items-center p-4 border rounded-lg">
                  <Building2 className="w-6 h-6 text-primary mb-2" />
                  <span className="text-sm font-medium text-center">
                    {getPropertyTypeLabel(property.propertyType)}
                  </span>
                </div>
              </div>

              {property.description && (
                <div>
                  <h3 className="font-semibold mb-2">Descrição</h3>
                  <p className="text-muted-foreground whitespace-pre-line">
                    {property.description}
                  </p>
                </div>
              )}

              {features.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3">Características</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {features.map((feature, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-primary" />
                        <span className="text-sm">{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {property.address && (
                <div>
                  <h3 className="font-semibold mb-2">Endereço</h3>
                  <p className="text-muted-foreground">{property.address}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {property.city}
                    {property.state && `, ${property.state}`}
                    {property.zipCode && ` - ${property.zipCode}`}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {property.videoUrl && property.videoUrl.trim() && (() => {
            const url = property.videoUrl.toLowerCase();
            const isYoutube = url.includes('youtube.com') || url.includes('youtu.be');
            const isVimeo = url.includes('vimeo.com');
            
            let videoId = '';
            if (isYoutube) {
              if (url.includes('youtu.be/')) {
                videoId = property.videoUrl.split('youtu.be/')[1]?.split('?')[0]?.split('/')[0] || '';
              } else {
                try {
                  const params = new URLSearchParams(property.videoUrl.split('?')[1] || '');
                  videoId = params.get('v') || '';
                } catch (e) {
                  videoId = '';
                }
              }
            } else if (isVimeo) {
              const match = property.videoUrl.match(/vimeo\.com\/(\d+)/i);
              videoId = match ? match[1] : '';
            }
            
            const isValid = (isYoutube || isVimeo) && videoId;
            
            if (!isValid) return null;
            
            return (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Video className="h-5 w-5" />
                    <CardTitle>Vídeo do Imóvel</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="aspect-video rounded-lg overflow-hidden border bg-muted">
                    {isYoutube ? (
                      <iframe
                        className="w-full h-full"
                        src={`https://www.youtube.com/embed/${videoId}`}
                        title={`Vídeo de ${property.title}`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <iframe
                        className="w-full h-full"
                        src={`https://player.vimeo.com/video/${videoId}`}
                        title={`Vídeo de ${property.title}`}
                        allow="autoplay; fullscreen; picture-in-picture"
                        allowFullScreen
                      />
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          <Card>
            <CardHeader>
              <CardTitle>Localização</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="aspect-video w-full rounded-lg overflow-hidden bg-muted">
                <iframe
                  src={`https://www.google.com/maps/embed/v1/place?key=AIzaSyBFw0Qbyq9zTFTd-tUY6dZWTgaQzuU17R8&q=${encodeURIComponent(
                    `${property.address || property.location}, ${property.city}, ${property.state || 'Portugal'}`
                  )}&zoom=15`}
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title={`Mapa de ${property.title}`}
                />
              </div>
              <p className="text-sm text-muted-foreground mt-3 text-center">
                <MapPin className="w-4 h-4 inline mr-1" />
                {property.location}, {property.city}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Calculator className="h-5 w-5" />
                <CardTitle>Simulador de Crédito Habitação</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>Preço do Imóvel</Label>
                  <span className="text-sm font-semibold" data-testid="text-mortgage-price">{formatPrice(property.price)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="downPayment">Entrada</Label>
                  <span className="text-sm font-semibold" data-testid="text-down-payment-value">{mortgageDownPayment}% ({formatPrice(property.price * mortgageDownPayment / 100)})</span>
                </div>
                <Slider
                  value={[mortgageDownPayment]}
                  onValueChange={(val) => setMortgageDownPayment(val[0])}
                  min={5}
                  max={80}
                  step={1}
                  data-testid="slider-down-payment"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="interestRate">Taxa de Juro Anual</Label>
                  <span className="text-sm font-semibold" data-testid="text-interest-rate-value">{mortgageRate.toFixed(1)}%</span>
                </div>
                <Slider
                  value={[mortgageRate]}
                  onValueChange={(val) => setMortgageRate(val[0])}
                  min={0.5}
                  max={10}
                  step={0.1}
                  data-testid="slider-interest-rate"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="term">Prazo</Label>
                  <span className="text-sm font-semibold" data-testid="text-term-value">{mortgageTerm} anos</span>
                </div>
                <Slider
                  value={[mortgageTerm]}
                  onValueChange={(val) => setMortgageTerm(val[0])}
                  min={5}
                  max={40}
                  step={1}
                  data-testid="slider-term"
                />
              </div>

              <div className="border-t pt-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-sm text-muted-foreground">Montante financiado</span>
                  <span className="text-sm font-medium" data-testid="text-loan-amount">{formatPrice(property.price * (1 - mortgageDownPayment / 100))}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-semibold">Prestação Mensal</span>
                  <span className="text-2xl font-bold text-primary" data-testid="text-monthly-payment">
                    {formatPrice(calculateMonthlyPayment(property.price, mortgageDownPayment, mortgageRate, mortgageTerm))}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Simulação indicativa. Consulte o seu banco para valores exatos.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5" />
                <CardTitle>Simulador de IMT e Imposto de Selo</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {(() => {
                const imt = calculateIMT(property.price);
                const stampDuty = calculateStampDuty(property.price);
                const totalTaxes = imt.tax + stampDuty;
                return (
                  <>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-muted-foreground">Valor do Imóvel</span>
                        <span className="text-sm font-medium" data-testid="text-imt-price">{formatPrice(property.price)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-muted-foreground">Taxa IMT</span>
                        <span className="text-sm font-medium" data-testid="text-imt-rate">{imt.rate}%</span>
                      </div>
                      {imt.deduction > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm text-muted-foreground">Parcela a abater</span>
                          <span className="text-sm font-medium" data-testid="text-imt-deduction">{formatPrice(imt.deduction)}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">IMT a pagar</span>
                        <span className="text-sm font-bold" data-testid="text-imt-value">{formatPrice(Math.max(0, imt.tax))}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-muted-foreground">Imposto de Selo (0,8%)</span>
                        <span className="text-sm font-medium" data-testid="text-stamp-duty">{formatPrice(stampDuty)}</span>
                      </div>
                    </div>
                    <div className="border-t pt-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-lg font-semibold">Total Impostos</span>
                        <span className="text-xl font-bold text-primary" data-testid="text-total-taxes">{formatPrice(Math.max(0, totalTaxes))}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">
                        Cálculo para habitação própria e permanente. Valores indicativos.
                      </p>
                    </div>
                  </>
                );
              })()}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card className="sticky top-6">
            <CardHeader>
              <div className="text-3xl font-bold text-primary">
                {formatPrice(property.price)}
              </div>
              {property.type === "rent" && (
                <p className="text-sm text-muted-foreground">por mês</p>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <Button 
                className="w-full" 
                size="lg"
                onClick={handleWhatsAppClick}
                data-testid="button-chat-whatsapp"
              >
                <MessageCircle className="w-4 h-4 mr-2" />
                Falar pelo WhatsApp
              </Button>

              <Dialog
                open={appointmentDialogOpen}
                onOpenChange={setAppointmentDialogOpen}
              >
                <DialogTrigger asChild>
                  <Button className="w-full" size="lg" variant="outline" data-testid="button-schedule-visit">
                    <Calendar className="w-4 h-4 mr-2" />
                    Agendar Visita
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Agendar Visita</DialogTitle>
                    <DialogDescription>
                      Escolha a data e horário para visitar este imóvel.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Nome Completo</Label>
                      <Input
                        id="name"
                        type="text"
                        placeholder="Seu nome"
                        value={appointmentData.name}
                        onChange={(e) =>
                          setAppointmentData({
                            ...appointmentData,
                            name: e.target.value,
                          })
                        }
                        data-testid="input-appointment-name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">E-mail</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="seu@email.com"
                        value={appointmentData.email}
                        onChange={(e) =>
                          setAppointmentData({
                            ...appointmentData,
                            email: e.target.value,
                          })
                        }
                        data-testid="input-appointment-email"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Telefone</Label>
                      <Input
                        id="phone"
                        type="tel"
                        placeholder="(11) 99999-9999"
                        value={appointmentData.phone}
                        onChange={(e) =>
                          setAppointmentData({
                            ...appointmentData,
                            phone: e.target.value,
                          })
                        }
                        data-testid="input-appointment-phone"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="scheduledAt">Data e Horário</Label>
                      <Input
                        id="scheduledAt"
                        type="datetime-local"
                        value={appointmentData.scheduledAt}
                        onChange={(e) =>
                          setAppointmentData({
                            ...appointmentData,
                            scheduledAt: e.target.value,
                          })
                        }
                        min={new Date().toISOString().slice(0, 16)}
                        data-testid="input-appointment-datetime"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="notes">Observações (opcional)</Label>
                      <Textarea
                        id="notes"
                        placeholder="Alguma preferência ou pergunta?"
                        value={appointmentData.notes}
                        onChange={(e) =>
                          setAppointmentData({
                            ...appointmentData,
                            notes: e.target.value,
                          })
                        }
                        data-testid="textarea-appointment-notes"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => setAppointmentDialogOpen(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      onClick={handleScheduleVisit}
                      disabled={
                        !appointmentData.name ||
                        !appointmentData.email ||
                        !appointmentData.phone ||
                        !appointmentData.scheduledAt ||
                        createAppointmentMutation.isPending
                      }
                      data-testid="button-confirm-appointment"
                    >
                      {createAppointmentMutation.isPending ? "Agendando..." : "Confirmar Agendamento"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Button
                className="w-full bg-green-600 text-white border-green-600"
                size="lg"
                onClick={handleFalarComCaique}
                data-testid="button-falar-caique"
              >
                <Phone className="w-4 h-4 mr-2" />
                Falar com Caique
              </Button>

              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant="outline"
                  onClick={handleShareWhatsApp}
                  data-testid="button-share-whatsapp"
                >
                  <SiWhatsapp className="w-4 h-4 mr-1.5 text-green-600" />
                  WhatsApp
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    const shareUrl = `${window.location.origin}/share/property/${property?.id}`;
                    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, "_blank", "width=600,height=400");
                  }}
                  data-testid="button-share-facebook"
                >
                  <SiFacebook className="w-4 h-4 mr-1.5 text-blue-600" />
                  Facebook
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    const shareUrl = `${window.location.origin}/share/property/${property?.id}`;
                    navigator.clipboard.writeText(shareUrl).then(() => {
                      setLinkCopied(true);
                      toast({ title: "Link copiado!" });
                      setTimeout(() => setLinkCopied(false), 2000);
                    });
                  }}
                  data-testid="button-copy-link"
                >
                  {linkCopied ? <Check className="w-4 h-4 mr-1.5 text-green-600" /> : <Copy className="w-4 h-4 mr-1.5" />}
                  {linkCopied ? "Copiado" : "Copiar"}
                </Button>
              </div>

              <Card className="bg-muted/50">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-5 h-5" />
                    <CardTitle className="text-base">Compartilhar Página</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col items-center gap-3">
                  {propertyUrl ? (
                    <>
                      <div className="bg-white p-3 rounded-lg">
                        <QRCodeSVG
                          value={propertyUrl}
                          size={150}
                          level="H"
                          includeMargin={true}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground text-center">
                        Escaneie o QR Code para abrir esta página no seu celular
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleDownloadQR}
                        data-testid="button-download-qr"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Baixar QR Code
                      </Button>
                    </>
                  ) : (
                    <div className="flex items-center justify-center h-[150px] w-[150px]">
                      <p className="text-xs text-muted-foreground">Gerando QR Code...</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="border-t pt-4 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Referência</span>
                  <span className="font-mono">{property.id.slice(0, 8)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Status</span>
                  <Badge variant={getStatusVariant(property.status)}>
                    {getStatusLabel(property.status)}
                  </Badge>
                </div>
              </div>

              <div className="border-t pt-4">
                <p className="text-sm text-muted-foreground text-center">
                  Gostou deste imóvel? Entre em contato para mais informações ou agende uma visita!
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
