import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import {
  Home,
  ArrowRight,
  Star,
  MapPin,
  Bed,
  Bath,
  Square,
  Settings,
  Building2,
  Search,
  Sparkles,
  Send,
  MessageCircle,
  ShieldCheck,
  Zap,
  Target,
  Clock,
  ChevronRight,
  Loader2,
  Users,
  TrendingUp,
  Megaphone,
  Phone,
  User,
  CheckCircle,
  Flame,
  Eye,
  Timer,
  Gavel,
  Bell,
  Activity,
  Newspaper,
  Globe,
  CreditCard,
  X,
} from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import type { Property, CommunityListing, BlogPost } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AnimatedLogo, AnimatedLogoText } from "@/components/animated-logo";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { openChatFuel } from "@/lib/chatfuel";
import { safeParseArray } from "@/lib/utils";
import { trackWhatsAppClick, trackLeadPublicarProcura, trackPesquisaIA, trackLicitarLeilao, trackVerImovel } from "@/lib/gtag";

export default function Landing() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [aiMessage, setAiMessage] = useState("");
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [searchedPropertyIds, setSearchedPropertyIds] = useState<string[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeTab, setActiveTab] = useState<"procuro" | "vendo">("procuro");
  const [publishSuccess, setPublishSuccess] = useState(false);
  const [matchedCount, setMatchedCount] = useState(0);
  const { data: blogPosts = [] } = useQuery<BlogPost[]>({
    queryKey: ["/api/blog"],
    staleTime: 5 * 60 * 1000,
  });

  const [formData, setFormData] = useState({
    nome: "",
    telefone: "",
    localizacao: "",
    tipologia: "",
    orcamento: "",
    mensagem: "",
  });

  const [activityPulse, setActivityPulse] = useState<{ text: string; visible: boolean }>({ text: "", visible: false });
  const [liveViewers, setLiveViewers] = useState(0);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [blogPanelOpen, setBlogPanelOpen] = useState(false);
  const [franchisePromoOpen, setFranchisePromoOpen] = useState(false);
  const [franchisePromoDismissed, setFranchisePromoDismissed] = useState(false);
  const activityTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: featuredProperties } = useQuery<Property[]>({
    queryKey: ["/api/properties/featured"],
    staleTime: 2 * 60 * 1000,
  });

  const { data: allProperties } = useQuery<Property[]>({
    queryKey: ["/api/properties"],
    staleTime: 5 * 60 * 1000,
    enabled: catalogOpen,
  });

  const { data: auctionProperties } = useQuery<Property[]>({
    queryKey: ["/api/properties/auction"],
    staleTime: 2 * 60 * 1000,
  });

  const { data: communityListingsProcuro } = useQuery<CommunityListing[]>({
    queryKey: ["/api/community-listings?type=procuro"],
    staleTime: 3 * 60 * 1000,
  });

  const { data: communityListingsVendo } = useQuery<CommunityListing[]>({
    queryKey: ["/api/community-listings?type=vendo"],
    staleTime: 3 * 60 * 1000,
  });

  useEffect(() => {
    setLiveViewers(Math.floor(Math.random() * 8) + 3);
    const viewerInterval = setInterval(() => {
      setLiveViewers((prev) => {
        const change = Math.random() > 0.5 ? 1 : -1;
        return Math.max(2, Math.min(15, prev + change));
      });
    }, 30000);

    const activityMessages = [
      "acabou de publicar uma procura em Setubal",
      "encontrou um T2 em Almada com a IA",
      "agendou uma visita em Palmela",
      "publicou um imovel para venda",
      "pediu informacoes sobre um apartamento",
      "encontrou uma moradia em Sesimbra",
      "adicionou um imovel de leilao",
    ];
    const names = ["Ana", "Pedro", "Mariana", "Carlos", "Sofia", "Ricardo", "Joana", "Miguel"];

    const showActivity = () => {
      const name = names[Math.floor(Math.random() * names.length)];
      const msg = activityMessages[Math.floor(Math.random() * activityMessages.length)];
      setActivityPulse({ text: `${name} ${msg}`, visible: true });
      setTimeout(() => setActivityPulse((prev) => ({ ...prev, visible: false })), 4000);
    };

    const initialDelay = setTimeout(() => {
      showActivity();
      activityTimer.current = setInterval(showActivity, 25000);
    }, 15000);

    return () => {
      clearTimeout(initialDelay);
      clearInterval(viewerInterval);
      if (activityTimer.current) clearInterval(activityTimer.current);
    };
  }, []);

  const searchMutation = useMutation({
    mutationFn: async (query: string) => {
      return await apiRequest("POST", "/api/ai/search-properties", { query });
    },
    onSuccess: (result: any) => {
      setAiMessage(result.message || "");
      setAiSuggestions(result.suggestions || []);
      setSearchedPropertyIds(result.properties || []);
      setHasSearched(true);
    },
    onError: () => {
      toast({
        title: "Erro na pesquisa",
        description: "Tente novamente ou contacte-nos diretamente.",
        variant: "destructive",
      });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return await apiRequest("POST", "/api/community-listings", {
        type: activeTab,
        name: data.nome,
        phone: data.telefone,
        location: data.localizacao || null,
        propertyType: data.tipologia || null,
        budget: data.orcamento || null,
        message: data.mensagem || null,
      });
    },
    onSuccess: (result: any) => {
      trackLeadPublicarProcura();
      setPublishSuccess(true);
      setMatchedCount(result.matchedProperties || 0);
      setFormData({ nome: "", telefone: "", localizacao: "", tipologia: "", orcamento: "", mensagem: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/community-listings?type=procuro"] });
      queryClient.invalidateQueries({ queryKey: ["/api/community-listings?type=vendo"] });
      toast({
        title: "Pedido publicado com sucesso!",
        description: result.matchedProperties > 0
          ? `Encontramos ${result.matchedProperties} imoveis que correspondem ao seu pedido.`
          : "O seu pedido esta visivel para toda a comunidade.",
      });
      setTimeout(() => setPublishSuccess(false), 5000);
    },
    onError: () => {
      toast({
        title: "Erro ao publicar",
        description: "Verifique os campos e tente novamente.",
        variant: "destructive",
      });
    },
  });

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    trackPesquisaIA();
    searchMutation.mutate(searchQuery.trim());
  };

  const handleSuggestionClick = (suggestion: string) => {
    setSearchQuery(suggestion);
    trackPesquisaIA();
    searchMutation.mutate(suggestion);
  };

  const handlePublish = () => {
    if (!formData.nome.trim() || !formData.telefone.trim()) {
      toast({
        title: "Campos obrigatorios",
        description: "Preencha o seu nome e telefone/WhatsApp para publicar.",
        variant: "destructive",
      });
      return;
    }
    if (!formData.localizacao && !formData.tipologia && !formData.orcamento && !formData.mensagem) {
      toast({
        title: "Descreva o que procura",
        description: "Preencha pelo menos a localizacao, tipologia ou mensagem.",
        variant: "destructive",
      });
      return;
    }
    publishMutation.mutate(formData);
  };

  const { data: searchResultProperties = [] } = useQuery<Property[]>({
    queryKey: ["/api/properties"],
    staleTime: 5 * 60 * 1000,
    enabled: searchedPropertyIds.length > 0,
    select: (data) => data.filter((p) => searchedPropertyIds.includes(p.id)),
  });

  const activeListings = activeTab === "procuro" ? communityListingsProcuro : communityListingsVendo;

  const formatTimeAgo = (dateStr: string | Date | null) => {
    if (!dateStr) return "";
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    return `${days}d`;
  };

  const steps = [
    {
      icon: MessageCircle,
      title: "Diga-nos o que procura",
      description:
        "Escreva em linguagem natural o que precisa. A nossa IA entende o seu pedido como um consultor real.",
    },
    {
      icon: Sparkles,
      title: "A IA analisa e seleciona",
      description:
        "O nosso sistema inteligente analisa todos os imoveis disponiveis e encontra os que melhor correspondem.",
    },
    {
      icon: Target,
      title: "Receba opcoes personalizadas",
      description:
        "Apresentamos os imoveis mais relevantes para si. Agende uma visita ou peca mais informacoes.",
    },
  ];

  const advantages = [
    {
      icon: Zap,
      title: "Pesquisa instantanea",
      description: "Resultados em segundos, sem filtros complicados.",
    },
    {
      icon: ShieldCheck,
      title: "Imoveis verificados",
      description: "Todos os imoveis sao verificados pela nossa equipa.",
    },
    {
      icon: Clock,
      title: "Resposta rapida",
      description: "Contacto em menos de 5 minutos apos o seu pedido.",
    },
  ];

  const testimonials = [
    {
      name: "Mariana Silva",
      location: "Setubal",
      content:
        "Encontrei o meu apartamento de sonho em menos de uma semana. A pesquisa com IA fez toda a diferenca!",
      rating: 5,
    },
    {
      name: "Carlos Mendes",
      location: "Almada",
      content:
        "Descrevi o que procurava e recebi opcoes perfeitas. Muito mais facil do que procurar em sites tradicionais.",
      rating: 5,
    },
    {
      name: "Ana Paula Costa",
      location: "Sesimbra",
      content:
        "O atendimento personalizado e a tecnologia fazem da Imobit a melhor escolha. Recomendo a toda a gente.",
      rating: 5,
    },
  ];

  const displayAuctionProps = auctionProperties && auctionProperties.length > 0
    ? auctionProperties.slice(0, 3)
    : featuredProperties?.slice(0, 3) || [];

  return (
    <div className="min-h-screen bg-background">
      {activityPulse.visible && (
        <div
          className="fixed bottom-20 left-4 z-50 max-w-xs animate-in slide-in-from-left-5 fade-in duration-500"
          data-testid="activity-pulse"
        >
          <div className="bg-slate-900/95 backdrop-blur-xl border border-emerald-500/20 rounded-2xl px-4 py-3 shadow-2xl shadow-emerald-500/5">
            <div className="flex items-center gap-2.5">
              <div className="relative shrink-0">
                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 flex items-center justify-center">
                  <Activity className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 bg-emerald-400 rounded-full animate-pulse" />
              </div>
              <div>
                <p className="text-white text-xs font-medium leading-snug">{activityPulse.text}</p>
                <p className="text-slate-500 text-[10px] mt-0.5">agora mesmo</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_20%,rgba(16,185,129,0.15),transparent_50%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_80%,rgba(6,182,212,0.1),transparent_50%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(59,130,246,0.08),transparent_40%)]" />
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-emerald-500/30 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent" />
        </div>

        {/* Nav */}
        <div className="relative z-50 h-16 flex items-center justify-between px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
          <div className="flex items-center gap-3">
            <AnimatedLogo size={40} />
            <div className="hidden sm:flex items-baseline gap-1">
              <AnimatedLogoText className="text-xl" />
              <span className="text-slate-400 text-sm font-medium ml-1">Central de Imoveis</span>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <Link href="/catalog">
              <button
                className="text-slate-300 text-sm font-medium hover:text-white transition-colors"
                data-testid="button-catalog-nav"
              >
                Catalogo
              </button>
            </Link>
            <Link href="/blog">
              <button
                className="text-slate-300 text-sm font-medium hover:text-white transition-colors"
                data-testid="button-blog-nav"
              >
                Blog
              </button>
            </Link>
            <Link href="/rede">
              <button
                className="text-slate-300 text-sm font-medium hover:text-white transition-colors"
                data-testid="button-rede-nav"
              >
                Rede PT+BR
              </button>
            </Link>
            <Link href="/leads">
              <button
                className="text-slate-300 text-sm font-medium hover:text-white transition-colors"
                data-testid="button-leads-nav"
              >
                Leads
              </button>
            </Link>
            <Link href="/anunciar">
              <button
                className="text-slate-300 text-sm font-medium hover:text-white transition-colors"
                data-testid="button-anunciar-nav"
              >
                Anunciar
              </button>
            </Link>
            <button
              className="text-slate-300 text-sm font-medium hover:text-white transition-colors"
              onClick={() => {
                trackWhatsAppClick("whatsapp_nav");
                openChatFuel(
                  "Ola! Gostaria de falar com um consultor."
                );
              }}
              data-testid="button-whatsapp-nav"
            >
              WhatsApp
            </button>
            <Link href="/admin/login">
              <Button
                variant="outline"
                size="icon"
                className="bg-white/5 text-slate-300 border-white/10 backdrop-blur-sm"
                data-testid="button-admin-access"
              >
                <Settings className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Hero Content */}
        <div className="relative z-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pt-8 sm:pt-16 pb-6">
          <div className="text-center mb-10 sm:mb-14">
            <div className="flex items-center justify-center mb-6">
              <AnimatedLogo size={64} />
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold mb-2 sm:mb-4 leading-tight">
              <span className="text-white">Central de </span>
              <span className="bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-400 bg-clip-text text-transparent">Imoveis</span>
            </h1>
            <div className="h-8 sm:h-10 overflow-hidden relative mb-5">
              <div className="animate-slogan-rotate absolute inset-x-0">
                <p className="h-8 sm:h-10 flex items-center justify-center text-base sm:text-lg md:text-xl font-medium tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-400">
                  Negociacao de imoveis sem parar
                </p>
                <p className="h-8 sm:h-10 flex items-center justify-center text-base sm:text-lg md:text-xl font-medium tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-400">
                  Compra, venda e investimento
                </p>
                <p className="h-8 sm:h-10 flex items-center justify-center text-base sm:text-lg md:text-xl font-medium tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-400">
                  O melhor da Margem Sul
                </p>
                <p className="h-8 sm:h-10 flex items-center justify-center text-base sm:text-lg md:text-xl font-medium tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">
                  A sua casa ideal esta aqui
                </p>
              </div>
            </div>
            <p className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
              Deixe a sua procura ou o seu imovel a venda. A comunidade e a IA
              ajudam a ligar pessoas ao melhor negocio.
            </p>
          </div>

          {/* Two-column layout: Requests + Publish Form */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 max-w-5xl mx-auto mb-10">
            {/* Left: Real community listings */}
            <div className="lg:col-span-3">
              {/* Tabs */}
              <div className="flex items-center gap-1 mb-4 bg-white/[0.04] rounded-full p-1 w-fit">
                <button
                  onClick={() => setActiveTab("procuro")}
                  className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                    activeTab === "procuro"
                      ? "bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 text-white border border-emerald-500/20"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                  data-testid="tab-procuro"
                >
                  Procuro
                </button>
                <button
                  onClick={() => setActiveTab("vendo")}
                  className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                    activeTab === "vendo"
                      ? "bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 text-white border border-emerald-500/20"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                  data-testid="tab-vendo"
                >
                  Vendo
                </button>
              </div>

              {/* Real Listing Cards from DB */}
              <div className="space-y-3">
                {activeListings && activeListings.length > 0 ? (
                  activeListings.slice(0, 8).map((listing, idx) => {
                    const listingText = [
                      listing.type === "procuro" ? "Procuro" : "Vendo",
                      listing.propertyType,
                      listing.location && `em ${listing.location}`,
                      listing.budget && `ate ${listing.budget}`,
                      listing.message && `- ${listing.message}`,
                    ]
                      .filter(Boolean)
                      .join(" ");

                    const whatsappUrl = `https://wa.me/351${listing.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                      `Ola ${listing.name}! Vi o seu pedido na Imobit: "${listingText}". Gostaria de falar consigo.`
                    )}`;

                    const isRecent = listing.createdAt && (Date.now() - new Date(listing.createdAt).getTime()) < 3600000;
                    const isTrending = idx < 2;

                    return (
                      <div
                        key={listing.id}
                        className="bg-white/[0.04] backdrop-blur-sm border border-white/[0.08] rounded-2xl p-4 flex items-start justify-between gap-3 hover:bg-white/[0.07] hover:border-emerald-500/20 transition-all duration-300"
                        data-testid={`card-listing-${listing.id}`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            {isRecent && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 text-[10px] font-semibold uppercase tracking-wide">
                                <Bell className="h-2.5 w-2.5" />
                                Novo
                              </span>
                            )}
                            {isTrending && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-semibold uppercase tracking-wide">
                                <Flame className="h-2.5 w-2.5" />
                                Trending
                              </span>
                            )}
                          </div>
                          <p className="text-white text-sm font-medium mb-2 leading-relaxed">
                            {listingText}
                          </p>
                          <div className="flex items-center flex-wrap gap-3">
                            <span className="flex items-center gap-1 text-xs text-slate-400">
                              <User className="h-3 w-3" />
                              {listing.name}
                            </span>
                            {listing.location && (
                              <span className="flex items-center gap-1 text-xs text-slate-400">
                                <MapPin className="h-3 w-3" />
                                {listing.location}
                              </span>
                            )}
                            {listing.propertyType && (
                              <span className="flex items-center gap-1 text-xs text-slate-400">
                                <Building2 className="h-3 w-3" />
                                {listing.propertyType}
                              </span>
                            )}
                            <span className="flex items-center gap-1 text-xs text-slate-500">
                              <Clock className="h-3 w-3" />
                              {formatTimeAgo(listing.createdAt)}
                            </span>
                            <span className="flex items-center gap-1 text-xs text-slate-500">
                              <Eye className="h-3 w-3" />
                              {((listing.id?.charCodeAt(0) || 0) % 20) + 5} vistas
                            </span>
                          </div>
                        </div>
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-medium hover-elevate whitespace-nowrap"
                          data-testid={`button-whatsapp-${listing.id}`}
                          onClick={() => trackWhatsAppClick("whatsapp_listing")}
                        >
                          <SiWhatsapp className="h-3 w-3" />
                          WhatsApp
                        </a>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-12 text-slate-500">
                    <Megaphone className="h-10 w-10 mx-auto mb-3 opacity-40" />
                    <p className="text-sm">Ainda nao ha pedidos de {activeTab === "procuro" ? "procura" : "venda"}.</p>
                    <p className="text-xs mt-1">Seja o primeiro a publicar!</p>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Publish Form with Contact */}
            <div className="lg:col-span-2">
              <div className="bg-white/[0.04] backdrop-blur-sm border border-white/[0.08] rounded-2xl p-5">
                {publishSuccess ? (
                  <div className="text-center py-6">
                    <CheckCircle className="h-12 w-12 text-emerald-400 mx-auto mb-3" />
                    <h3 className="text-white font-semibold text-base mb-2">Publicado!</h3>
                    <p className="text-slate-400 text-sm">
                      {matchedCount > 0
                        ? `Encontramos ${matchedCount} imoveis para si.`
                        : "O seu pedido esta agora visivel para a comunidade."}
                    </p>
                  </div>
                ) : (
                  <>
                    <h3 className="text-white font-semibold text-base mb-4">
                      {activeTab === "procuro" ? "Publicar procura" : "Publicar venda"}
                    </h3>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                          <input
                            type="text"
                            placeholder="Nome *"
                            value={formData.nome}
                            onChange={(e) =>
                              setFormData({ ...formData, nome: e.target.value })
                            }
                            className="w-full bg-white/[0.06] border border-white/10 rounded-lg pl-9 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-500/40 transition-colors"
                            data-testid="input-nome"
                          />
                        </div>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                          <input
                            type="tel"
                            placeholder="WhatsApp *"
                            value={formData.telefone}
                            onChange={(e) =>
                              setFormData({ ...formData, telefone: e.target.value })
                            }
                            className="w-full bg-white/[0.06] border border-white/10 rounded-lg pl-9 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-500/40 transition-colors"
                            data-testid="input-telefone"
                          />
                        </div>
                      </div>
                      <input
                        type="text"
                        placeholder="Localizacao (ex: Setubal, Palmela)"
                        value={formData.localizacao}
                        onChange={(e) =>
                          setFormData({ ...formData, localizacao: e.target.value })
                        }
                        className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-500/40 transition-colors"
                        data-testid="input-localizacao"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          placeholder="Tipologia (ex: T2, Moradia)"
                          value={formData.tipologia}
                          onChange={(e) =>
                            setFormData({ ...formData, tipologia: e.target.value })
                          }
                          className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-500/40 transition-colors"
                          data-testid="input-tipologia"
                        />
                        <input
                          type="text"
                          placeholder="Orcamento (ex: 200.000)"
                          value={formData.orcamento}
                          onChange={(e) =>
                            setFormData({ ...formData, orcamento: e.target.value })
                          }
                          className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-500/40 transition-colors"
                          data-testid="input-orcamento"
                        />
                      </div>
                      <textarea
                        placeholder="Detalhes adicionais (ex: Perto de transportes, com garagem...)"
                        rows={2}
                        value={formData.mensagem}
                        onChange={(e) =>
                          setFormData({ ...formData, mensagem: e.target.value })
                        }
                        className="w-full bg-white/[0.06] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-emerald-500/40 transition-colors resize-none"
                        data-testid="input-mensagem"
                      />
                      <Button
                        onClick={handlePublish}
                        disabled={publishMutation.isPending}
                        className="w-full bg-emerald-600 text-white font-medium"
                        data-testid="button-publicar"
                      >
                        {publishMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        ) : (
                          <Send className="h-4 w-4 mr-2" />
                        )}
                        Publicar
                      </Button>
                    </div>
                    <div className="flex items-center gap-3 mt-4">
                      <button
                        onClick={() => {
                          const section = document.getElementById("ai-search-section");
                          if (section)
                            section.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-emerald-400 transition-colors"
                        data-testid="button-ai-search-link"
                      >
                        <Sparkles className="h-3 w-3" />
                        Pesquisa com IA
                      </button>
                      <span className="text-slate-600 text-xs">|</span>
                      <span className="flex items-center gap-1 text-xs text-slate-500">
                        <ShieldCheck className="h-3 w-3" />
                        Contacto via WhatsApp
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="flex flex-wrap justify-center gap-8 sm:gap-16 pb-10 border-t border-white/10 pt-8 max-w-3xl mx-auto">
            <div className="text-center">
              <div className="text-xs text-slate-400 mb-1">Pedidos ativos</div>
              <div className="text-2xl font-bold text-white">
                {((communityListingsProcuro?.length || 0) + (communityListingsVendo?.length || 0)) || 0}
              </div>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1.5 mb-1">
                <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs text-emerald-400 font-medium">Online agora</span>
              </div>
              <div className="text-2xl font-bold text-white" data-testid="text-live-viewers">
                {liveViewers}
              </div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-white">5min</div>
              <div className="text-xs text-slate-400 mt-1">
                Tempo medio de resposta
              </div>
            </div>
            <div className="text-center">
              <div className="text-xs text-slate-400 mb-1">Match com IA</div>
              <div className="text-2xl font-bold text-white">82%</div>
            </div>
          </div>
        </div>
      </section>

      {/* AI Search Section */}
      <section
        id="ai-search-section"
        className="py-12 md:py-16 bg-muted/30"
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-primary/10 border border-primary/20 rounded-full mb-4">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="text-primary text-sm font-medium">
                Pesquisa inteligente com IA
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-semibold mb-3">
              Descreva o que procura
            </h2>
            <p className="text-muted-foreground">
              Escreva em linguagem natural e a nossa IA encontra as melhores
              opcoes para si
            </p>
          </div>

          <form onSubmit={handleSearch} className="relative mb-6">
            <div className="relative flex items-center bg-background border rounded-xl p-1.5 focus-within:border-primary/40 transition-all duration-300">
              <Search className="h-5 w-5 text-muted-foreground ml-3 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ex: Quero um T2 em Setubal ate 150.000 EUR"
                className="flex-1 bg-transparent px-3 py-3 text-base outline-none placeholder:text-muted-foreground/60"
                data-testid="input-ai-search"
              />
              <Button
                type="submit"
                disabled={searchMutation.isPending || !searchQuery.trim()}
                data-testid="button-ai-search"
              >
                {searchMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span className="ml-2 hidden sm:inline">Pesquisar</span>
              </Button>
            </div>
          </form>

          {!hasSearched && (
            <div className="flex flex-wrap justify-center gap-2">
              {[
                "Apartamento T2 em Setubal ate 150.000 EUR",
                "Moradia com jardim na Margem Sul",
                "T3 perto da praia em Sesimbra",
              ].map((q) => (
                <Button
                  key={q}
                  variant="outline"
                  size="sm"
                  onClick={() => handleSuggestionClick(q)}
                  className="text-xs rounded-full"
                  data-testid={`button-quick-search-${q.slice(0, 15).replace(/\s/g, "-")}`}
                >
                  {q}
                </Button>
              ))}
            </div>
          )}

          {hasSearched && aiMessage && (
            <div className="mb-6">
              <Card className="p-4">
                <CardContent className="p-0">
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
                      <Sparkles className="h-4 w-4 text-white" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm leading-relaxed">{aiMessage}</p>
                      {aiSuggestions.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-3">
                          {aiSuggestions.map((s, i) => (
                            <Button
                              key={i}
                              variant="outline"
                              size="sm"
                              onClick={() => handleSuggestionClick(s)}
                              className="text-xs rounded-full"
                            >
                              {s}
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </section>

      {/* AI Search Results */}
      {hasSearched && searchResultProperties.length > 0 && (
        <section className="py-12 md:py-16 bg-background">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-2 mb-8 flex-wrap">
              <h2 className="text-2xl md:text-3xl font-semibold">
                Resultados da IA
              </h2>
              <Badge variant="secondary" className="gap-1">
                <Sparkles className="h-3 w-3" />
                {searchResultProperties.length} encontrados
              </Badge>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {searchResultProperties.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Auction / Leilão Properties Section */}
      {displayAuctionProps.length > 0 && (
        <section className="py-12 md:py-16 bg-gradient-to-b from-amber-950/10 to-background">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-full mb-4">
                <Gavel className="h-4 w-4 text-amber-500" />
                <span className="text-amber-500 text-sm font-medium">
                  Oportunidades de Leilao
                </span>
              </div>
              <h2 className="text-2xl md:text-3xl font-semibold mb-3">
                Imoveis em Leilao
              </h2>
              <p className="text-muted-foreground max-w-xl mx-auto">
                Oportunidades unicas com precos abaixo do mercado. Novos imoveis adicionados regularmente.
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayAuctionProps.map((property) => (
                <AuctionPropertyCard key={property.id} property={property} />
              ))}
            </div>

            <div className="text-center mt-8">
              <Link href="/catalog">
                <Button variant="outline" data-testid="button-view-auctions">
                  Ver Todas as Oportunidades
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Últimos Adicionados Ticker */}
      {allProperties && allProperties.length > 0 && (
        <section className="py-4 border-y bg-muted/20 overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-4">
              <div className="shrink-0 flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold whitespace-nowrap">Ultimos adicionados</span>
              </div>
              <div className="flex-1 overflow-hidden">
                <div className="flex items-center gap-6 animate-[scroll_60s_linear_infinite]">
                  {allProperties.slice(0, 8).map((p) => (
                    <Link key={p.id} href={`/properties/${p.id}`}>
                      <span className="flex items-center gap-2 text-sm text-muted-foreground whitespace-nowrap hover:text-foreground transition-colors cursor-pointer">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {p.title} - {p.price.toLocaleString("pt-PT")} EUR
                        {p.isAuction && (
                          <span className="text-amber-500 text-[10px] font-bold uppercase">Leilao</span>
                        )}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Featured Properties - Keep cards exactly as they are */}
      {featuredProperties && featuredProperties.length > 0 && (
        <section className="py-16 md:py-24 bg-background">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-semibold mb-4">
                Imoveis em Destaque
              </h2>
              <p className="text-xl text-muted-foreground">
                Confira a nossa selecao especial de imoveis na Margem Sul,
                Setubal
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {featuredProperties.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  featured
                />
              ))}
            </div>

            <div className="text-center mt-10">
              <Link href="/catalog">
                <Button
                  variant="outline"
                  size="lg"
                  data-testid="button-view-all"
                >
                  Ver Todos os Imoveis
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Como Funciona - 3 Steps */}
      <section className="py-16 md:py-24 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-semibold mb-4">
              Como Funciona
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Encontrar o seu imovel ideal nunca foi tao simples
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 md:gap-12">
            {steps.map((step, index) => (
              <div key={step.title} className="text-center">
                <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 mb-6">
                  <step.icon className="h-7 w-7 text-white" />
                </div>
                <div className="text-sm font-medium text-muted-foreground mb-2">
                  Passo {index + 1}
                </div>
                <h3 className="text-xl font-semibold mb-3">{step.title}</h3>
                <p className="text-muted-foreground leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Advantages */}
      <section className="py-16 md:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-6">
            {advantages.map((adv) => (
              <Card key={adv.title} className="p-6">
                <CardContent className="p-0 flex items-start gap-4">
                  <div className="shrink-0 h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <adv.icon className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">{adv.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {adv.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-16 md:py-24 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-semibold mb-4">
              O Que Dizem os Nossos Clientes
            </h2>
            <p className="text-xl text-muted-foreground">
              Historias de quem encontrou o imovel ideal com a Imobit
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {testimonials.map((testimonial) => (
              <Card key={testimonial.name} className="p-6">
                <CardContent className="p-0">
                  <div className="flex mb-4">
                    {[...Array(testimonial.rating)].map((_, i) => (
                      <Star
                        key={i}
                        className="h-5 w-5 fill-primary text-primary"
                      />
                    ))}
                  </div>
                  <p className="text-foreground mb-6 leading-relaxed">
                    "{testimonial.content}"
                  </p>
                  <div>
                    <div className="font-semibold">{testimonial.name}</div>
                    <div className="text-sm text-muted-foreground flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {testimonial.location}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 md:py-24 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(16,185,129,0.08),transparent_60%)]" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-semibold mb-6">
            Pronto para encontrar o seu imovel?
          </h2>
          <p className="text-xl mb-8 text-slate-300">
            Fale connosco pelo WhatsApp ou comece a pesquisar agora mesmo
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Button
              size="lg"
              className="text-base bg-gradient-to-r from-green-600 to-green-500 text-white"
              data-testid="button-cta-whatsapp"
              onClick={() => {
                trackWhatsAppClick("whatsapp_cta");
                openChatFuel(
                  "Ola! Gostaria de encontrar um imovel na Margem Sul."
                );
              }}
            >
              <SiWhatsapp className="mr-2 h-5 w-5" />
              Falar pelo WhatsApp
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="text-base border-white/20 text-white bg-white/5 backdrop-blur-sm"
              data-testid="button-cta-search"
              onClick={() =>
                window.scrollTo({ top: 0, behavior: "smooth" })
              }
            >
              <Search className="mr-2 h-5 w-5" />
              Pesquisar com IA
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-2">
              <AnimatedLogo size={32} />
              <AnimatedLogoText className="text-lg" darkText />
              <span className="text-muted-foreground text-sm font-medium">Central de Imoveis</span>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <Link
                href="/catalog"
                className="hover:text-foreground transition-colors"
              >
                Catalogo
              </Link>
              <span>|</span>
              <Link
                href="/blog"
                className="hover:text-foreground transition-colors"
              >
                Blog
              </Link>
              <span>|</span>
              <Link
                href="/rede"
                className="hover:text-foreground transition-colors"
                data-testid="link-rede-footer"
              >
                Rede PT+BR
              </Link>
              <span>|</span>
              <button
                onClick={() => {
                  trackWhatsAppClick("whatsapp_footer");
                  openChatFuel();
                }}
                className="hover:text-foreground transition-colors"
              >
                Contacto
              </button>
            </div>
            <p className="text-sm text-muted-foreground">
              2025 Imobit. Todos os direitos reservados.
            </p>
          </div>
        </div>
      </footer>
      <div className="h-10" />

      <>
        {/* Blog floating tab - left side */}
        <div
          className="fixed left-0 top-1/2 z-[9998] transition-transform duration-300"
          style={{ transform: blogPanelOpen ? "translateX(320px) translateY(-50%)" : "translateY(-50%)" }}
        >
          <Button
            onClick={() => setBlogPanelOpen(!blogPanelOpen)}
            variant="default"
            className="rounded-r-lg rounded-l-none flex flex-col items-center gap-1.5 h-auto py-4 px-3"
            data-testid="button-blog-float-toggle"
          >
            <Newspaper className="h-4 w-4" />
            <span className="text-xs font-bold uppercase tracking-wider" style={{ writingMode: "vertical-rl", textOrientation: "mixed", transform: "rotate(180deg)" }}>
              Blog
            </span>
          </Button>
        </div>

        {/* Blog sliding panel */}
        <div
          className={`fixed left-0 top-0 bottom-10 w-80 z-[9997] bg-background border-r shadow-2xl transition-transform duration-300 ease-in-out ${blogPanelOpen ? "translate-x-0" : "-translate-x-full"}`}
          data-testid="panel-blog-float"
        >
          <div className="flex items-center justify-between p-4 border-b">
            <div className="flex items-center gap-2">
              <Newspaper className="h-4 w-4 text-primary" />
              <span className="font-bold text-sm">Blog Imobit</span>
            </div>
            <Button size="icon" variant="ghost" onClick={() => setBlogPanelOpen(false)} data-testid="button-blog-float-close">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="overflow-y-auto h-full pb-16">
            {blogPosts.slice(0, 8).map((post) => (
              <Link key={post.id} href={`/blog/${post.id}`} onClick={() => setBlogPanelOpen(false)}>
                <div className="p-4 border-b hover-elevate cursor-pointer" data-testid={`item-blog-float-${post.id}`}>
                  {post.imageUrl && (
                    <img src={post.imageUrl} alt={post.title} className="w-full h-24 object-cover rounded-md mb-2" />
                  )}
                  <div className="flex items-center gap-1.5 mb-1">
                    <Badge variant={post.category === "pulso" ? "default" : post.category === "guia" ? "outline" : "secondary"} className="text-xs py-0">
                      {post.category === "pulso" ? "Pulso" : post.category === "guia" ? "Guia" : "Radar"}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium leading-snug line-clamp-2">{post.title}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(post.publishedAt).toLocaleDateString("pt-PT", { day: "numeric", month: "short" })}
                  </p>
                </div>
              </Link>
            ))}
            <div className="p-4">
              <Link href="/blog" onClick={() => setBlogPanelOpen(false)}>
                <Button variant="outline" className="w-full" data-testid="button-blog-float-see-all">
                  Ver todos os artigos
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <div
          className="fixed right-0 top-1/2 z-[9998] transition-transform duration-300"
          style={{ transform: catalogOpen ? "translateX(-320px) translateY(-50%)" : "translateY(-50%)" }}
        >
          <Button
            onClick={() => setCatalogOpen(!catalogOpen)}
            variant="default"
            className="rounded-l-lg rounded-r-none flex flex-col items-center gap-1.5 h-auto py-4 px-3"
            data-testid="button-catalog-float-toggle"
          >
            <Building2 className="h-4 w-4" />
            <span className="text-xs font-bold uppercase tracking-wider" style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}>
              Imoveis
            </span>
          </Button>
        </div>

        <div
          className={`fixed right-0 top-0 bottom-10 w-80 z-[9997] bg-background border-l shadow-2xl transition-transform duration-300 ease-in-out ${catalogOpen ? "translate-x-0" : "translate-x-full"}`}
          data-testid="panel-catalog-float"
        >
          <div className="flex items-center justify-between p-4 border-b">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              <span className="font-bold text-sm">Catalogo de Imoveis</span>
            </div>
            <Button size="icon" variant="ghost" onClick={() => setCatalogOpen(false)} data-testid="button-catalog-float-close">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="overflow-y-auto h-[calc(100%-57px)] p-3 space-y-3">
            {!allProperties ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : (
              allProperties.map((property) => {
                const imgs = safeParseArray<string>(property.images);
                const img = imgs[0] || "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400";
                return (
                  <Link key={property.id} href={`/properties/${property.id}`}>
                    <div className="flex gap-3 p-2 rounded-md hover-elevate cursor-pointer" data-testid={`card-float-property-${property.id}`}>
                      <img
                        src={img}
                        alt={property.title}
                        className="w-20 h-16 rounded-md object-cover shrink-0"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400"; }}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold line-clamp-1" data-testid={`text-float-title-${property.id}`}>{property.title}</p>
                        <p className="font-bold text-sm" data-testid={`text-float-price-${property.id}`}>{property.price.toLocaleString("pt-PT")} EUR</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                          <span className="flex items-center gap-0.5" data-testid={`text-float-location-${property.id}`}><MapPin className="h-3 w-3" />{property.location}</span>
                          {property.bedrooms > 0 && <span className="flex items-center gap-0.5" data-testid={`text-float-bedrooms-${property.id}`}><Bed className="h-3 w-3" />T{property.bedrooms}</span>}
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
            <Link href="/catalog">
              <Button variant="outline" className="w-full mt-2" data-testid="button-catalog-float-view-all">
                Ver catalogo completo <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </div>
        </div>
      </>

      {!franchisePromoDismissed && (
        <div className="fixed right-0 top-24 z-[9998]" data-testid="franchise-promo-tab">
          {!franchisePromoOpen ? (
            <Button
              onClick={() => setFranchisePromoOpen(true)}
              className="rounded-l-lg rounded-r-none flex flex-col items-center gap-1.5 h-auto py-4 px-3 bg-emerald-600 hover:bg-emerald-700 text-white"
              data-testid="button-open-franchise-promo"
            >
              <Globe className="h-4 w-4" />
              <span className="text-xs font-bold uppercase tracking-wider" style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}>
                Franquia
              </span>
            </Button>
          ) : (
            <div className="franchise-promo-slide bg-background border border-border rounded-l-xl shadow-2xl w-80 overflow-hidden">
              <div className="relative bg-gradient-to-br from-emerald-600 via-emerald-500 to-teal-500 p-5 text-white">
                <button
                  onClick={() => setFranchisePromoDismissed(true)}
                  className="absolute top-2 right-2 text-white/70 hover:text-white text-lg leading-none bg-transparent border-0 cursor-pointer p-1"
                  data-testid="button-close-franchise-promo"
                >
                  x
                </button>
                <div className="flex items-center gap-2 mb-3">
                  <div className="franchise-icon-bounce">
                    <Globe className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-widest opacity-80">Rede Imobit</span>
                </div>
                <h3 className="text-xl font-black leading-tight mb-1">
                  Franquia Digital
                </h3>
                <div className="inline-flex items-center gap-1 bg-white/20 backdrop-blur-sm rounded-full px-3 py-1 mb-3">
                  <Sparkles className="h-3.5 w-3.5 text-yellow-300" />
                  <span className="text-sm font-bold">GRATIS por 1 ano</span>
                </div>
                <p className="text-sm text-white/90 leading-snug">
                  Lanca o teu negocio imobiliario com a marca Imobit. Tecnologia IA, marketplace e Caique incluidos.
                </p>
              </div>

              <div className="p-4 space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Plataforma completa com IA</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Marketplace PT + Brasil</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Agente Caique WhatsApp 24h</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Posts automaticos nas redes</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>Sem taxa durante 12 meses</span>
                  </div>
                </div>

                <div className="bg-muted/50 rounded-md p-2.5 text-center">
                  <div className="text-xs text-muted-foreground line-through">499 EUR/mes</div>
                  <div className="text-lg font-black text-emerald-600">0 EUR <span className="text-xs font-normal text-muted-foreground">por 12 meses</span></div>
                </div>

                <Link href="/franquia">
                  <Button
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                    data-testid="button-franchise-checkout"
                  >
                    <CreditCard className="h-4 w-4" />
                    Subscrever Franquia
                  </Button>
                </Link>

                <div className="flex items-center justify-center gap-4 pt-1">
                  <Link href="/rede">
                    <span className="text-xs text-primary hover:underline cursor-pointer" data-testid="link-franchise-marketplace">
                      Ver marketplace
                    </span>
                  </Link>
                  <button
                    onClick={() => setFranchisePromoOpen(false)}
                    className="text-xs text-muted-foreground hover:text-foreground bg-transparent border-0 cursor-pointer"
                    data-testid="button-minimize-franchise-promo"
                  >
                    Minimizar
                  </button>
                </div>
              </div>
            </div>
          )}

          <style>{`
            @keyframes franchiseTabPulse {
              0%, 100% { transform: scale(1); box-shadow: 0 4px 15px rgba(16, 185, 129, 0.3); }
              50% { transform: scale(1.05); box-shadow: 0 4px 25px rgba(16, 185, 129, 0.6); }
            }
            @keyframes franchiseIconSpin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
            @keyframes franchiseIconBounce {
              0%, 100% { transform: translateY(0); }
              50% { transform: translateY(-4px); }
            }
            @keyframes franchiseSlideIn {
              0% { transform: translateX(100%); opacity: 0; }
              100% { transform: translateX(0); opacity: 1; }
            }
            .franchise-tab-pulse {
              animation: franchiseTabPulse 2s ease-in-out infinite;
            }
            .franchise-icon-spin {
              animation: franchiseIconSpin 8s linear infinite;
            }
            .franchise-icon-bounce {
              animation: franchiseIconBounce 1.5s ease-in-out infinite;
            }
            .franchise-promo-slide {
              animation: franchiseSlideIn 0.4s ease-out;
            }
          `}</style>
        </div>
      )}

      {blogPosts.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-[9999] bg-red-700 shadow-lg" data-testid="news-ticker-bar">
          <div className="flex items-stretch">
            <Link href="/blog">
              <div className="bg-red-800 px-4 py-2.5 flex items-center gap-2 cursor-pointer shrink-0 hover:bg-red-900 transition-colors" data-testid="link-news-ticker-blog">
                <Newspaper className="h-4 w-4 text-white" />
                <span className="text-white font-bold text-xs uppercase tracking-wider whitespace-nowrap">Noticias Imobit</span>
              </div>
            </Link>
            <div className="overflow-hidden flex-1 flex items-center">
              <div className="cnn-ticker flex whitespace-nowrap py-2.5">
                {[...blogPosts, ...blogPosts].map((post, i) => (
                  <Link key={`${post.id}-${i}`} href={`/blog/${post.id}`}>
                    <span
                      className="inline-flex items-center gap-3 px-6 text-sm cursor-pointer hover:underline transition-all"
                      data-testid={`link-news-item-${post.id}-${i}`}
                    >
                      <span className="text-yellow-300 font-bold text-xs uppercase">
                        {post.category === "pulso" ? "PULSO" : "RADAR"}
                      </span>
                      <span className="text-white font-medium">{post.title}</span>
                      <span className="text-red-300 text-xs">|</span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
          <style>{`
            @keyframes cnnTicker {
              0% { transform: translateX(0); }
              100% { transform: translateX(-50%); }
            }
            .cnn-ticker {
              animation: cnnTicker 300s linear infinite;
            }
            @media (max-width: 768px) {
              .cnn-ticker {
                animation-duration: 400s;
              }
            }
            .cnn-ticker:hover {
              animation-play-state: paused;
            }
          `}</style>
        </div>
      )}
    </div>
  );
}

function PropertyCard({
  property,
  featured,
}: {
  property: Property;
  featured?: boolean;
}) {
  const images = safeParseArray<string>(property.images);
  const mainImage =
    images[0] ||
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";

  return (
    <Card
      className="group overflow-hidden border-2 transition-all duration-300"
      data-testid={`card-${featured ? "featured" : "result"}-${property.id}`}
    >
      <Link href={`/properties/${property.id}`}>
        <div className="relative h-64 bg-muted overflow-hidden">
          <img
            src={mainImage}
            alt={property.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src =
                "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

          <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
            <Badge
              variant={property.type === "sale" ? "default" : "secondary"}
              className="text-xs font-semibold shadow-lg"
            >
              {property.type === "sale" ? "Venda" : "Arrendamento"}
            </Badge>
            {featured && (
              <Badge className="gap-1 bg-primary/90 backdrop-blur-sm shadow-lg">
                <Star className="h-3 w-3 fill-current" />
                Destaque
              </Badge>
            )}
            {property.isAuction && (
              <Badge className="gap-1 bg-amber-500/90 backdrop-blur-sm shadow-lg text-white">
                Leilao
              </Badge>
            )}
          </div>

          <div className="absolute bottom-3 left-3 right-3">
            <div className="text-white">
              <div className="text-3xl font-bold mb-1 drop-shadow-lg">
                {property.price.toLocaleString("pt-PT")} EUR
              </div>
              <div className="flex items-center gap-1 text-sm text-white/90 drop-shadow">
                <MapPin className="h-4 w-4" />
                {property.location}, {property.city}
              </div>
            </div>
          </div>
        </div>
      </Link>

      <CardContent className="p-5">
        <Link href={`/properties/${property.id}`}>
          <h3 className="font-bold text-xl mb-3 line-clamp-2 group-hover:text-primary transition-colors">
            {property.title}
          </h3>
        </Link>

        <div className="flex items-center justify-between gap-3 mb-4 pb-4 border-b">
          <div className="flex items-center gap-1 text-sm">
            <Bed className="h-5 w-5 text-primary" />
            <span className="font-semibold">{property.bedrooms}</span>
            <span className="text-muted-foreground text-xs">quartos</span>
          </div>
          <div className="flex items-center gap-1 text-sm">
            <Bath className="h-5 w-5 text-primary" />
            <span className="font-semibold">{property.bathrooms}</span>
            <span className="text-muted-foreground text-xs">banhos</span>
          </div>
          <div className="flex items-center gap-1 text-sm">
            <Square className="h-5 w-5 text-primary" />
            <span className="font-semibold">{property.area}</span>
            <span className="text-muted-foreground text-xs">m2</span>
          </div>
        </div>

        <Link href={`/properties/${property.id}`}>
          <Button
            className="w-full group-hover:shadow-md transition-all"
            data-testid={`button-view-${property.id}`}
          >
            Ver Detalhes
            <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}

function AuctionPropertyCard({ property }: { property: Property }) {
  const { toast } = useToast();
  const images = safeParseArray<string>(property.images);
  const mainImage =
    images[0] ||
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";

  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0, ended: false });
  const [bidDialogOpen, setBidDialogOpen] = useState(false);
  const [bidName, setBidName] = useState("");
  const [bidPhone, setBidPhone] = useState("");
  const [bidAmount, setBidAmount] = useState("");
  const [localCurrentBid, setLocalCurrentBid] = useState(property.auctionCurrentBid || 0);

  useEffect(() => {
    setLocalCurrentBid(property.auctionCurrentBid || 0);
  }, [property.auctionCurrentBid]);

  useEffect(() => {
    const endDate = property.auctionEndDate
      ? new Date(property.auctionEndDate)
      : new Date(Date.now() + 19 * 24 * 60 * 60 * 1000);

    const updateCountdown = () => {
      const now = Date.now();
      const diff = endDate.getTime() - now;
      if (diff <= 0) {
        setCountdown({ days: 0, hours: 0, mins: 0, secs: 0, ended: true });
        return;
      }
      setCountdown({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        mins: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
        secs: Math.floor((diff % (1000 * 60)) / 1000),
        ended: false,
      });
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [property.auctionEndDate]);

  const bidMutation = useMutation({
    mutationFn: async (data: { name: string; phone: string; bidAmount: number }) => {
      const res = await apiRequest("POST", `/api/properties/${property.id}/bid`, data);
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Licitacao registada",
        description: `O seu lance de ${formatPrice(data.newCurrentBid)} EUR foi registado com sucesso.`,
      });
      setLocalCurrentBid(data.newCurrentBid);
      setBidDialogOpen(false);
      setBidName("");
      setBidPhone("");
      setBidAmount("");
      queryClient.invalidateQueries({ queryKey: ["/api/properties/auction"] });
      queryClient.invalidateQueries({ queryKey: ["/api/properties"] });
    },
    onError: async (error: any) => {
      let msg = "Erro ao processar licitacao";
      try {
        if (error?.message) msg = error.message;
      } catch {}
      toast({ title: "Erro na licitacao", description: msg, variant: "destructive" });
    },
  });

  const formatPrice = (value: number) =>
    value.toLocaleString("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const basePrice = property.auctionBasePrice || property.price;
  const minimumPrice = property.auctionMinimumPrice || Math.round(basePrice * 0.85);
  const minIncrement = Math.max(Math.round(localCurrentBid * 0.01), 100);
  const suggestedBid = localCurrentBid > 0 ? localCurrentBid + minIncrement : minimumPrice;

  const handleBidSubmit = () => {
    const amount = Number(bidAmount);
    if (!bidName.trim()) {
      toast({ title: "Nome obrigatorio", description: "Introduza o seu nome.", variant: "destructive" });
      return;
    }
    if (!bidPhone.trim() || bidPhone.trim().length < 9) {
      toast({ title: "Telefone obrigatorio", description: "Introduza um numero de telefone valido.", variant: "destructive" });
      return;
    }
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Valor invalido", description: "Introduza um valor de licitacao valido.", variant: "destructive" });
      return;
    }
    if (localCurrentBid > 0 && amount <= localCurrentBid) {
      toast({
        title: "Valor insuficiente",
        description: `A licitacao deve ser superior a ${formatPrice(localCurrentBid)} EUR.`,
        variant: "destructive",
      });
      return;
    }
    if (amount < minimumPrice) {
      toast({
        title: "Valor abaixo do minimo",
        description: `A licitacao minima e ${formatPrice(minimumPrice)} EUR.`,
        variant: "destructive",
      });
      return;
    }
    trackLicitarLeilao();
    bidMutation.mutate({ name: bidName.trim(), phone: bidPhone.trim(), bidAmount: amount });
  };

  return (
    <Card
      className="group overflow-hidden border-2 border-amber-500/30 transition-all duration-300"
      data-testid={`card-auction-${property.id}`}
    >
      <Link href={`/properties/${property.id}`}>
        <div className="relative h-48 bg-muted overflow-hidden">
          <img
            src={mainImage}
            alt={property.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src =
                "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

          <div className="absolute top-3 left-3">
            <Badge className="gap-1 bg-amber-500/90 backdrop-blur-sm shadow-lg text-white">
              <Gavel className="h-3 w-3" />
              Leilao
            </Badge>
          </div>

          <div className="absolute bottom-3 left-3 right-3">
            <h3 className="text-white font-bold text-base line-clamp-2 drop-shadow-lg mb-1">
              {property.title}
            </h3>
            <div className="flex items-center gap-1 text-sm text-white/90 drop-shadow">
              <MapPin className="h-3.5 w-3.5" />
              {property.location}{property.city ? `, ${property.city}` : ""}
            </div>
          </div>
        </div>
      </Link>

      <CardContent className="p-4 space-y-3">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground font-medium">Valor Base:</span>
            <span className="text-sm font-bold">{formatPrice(basePrice)} &euro;</span>
          </div>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground font-medium">Valor Minimo:</span>
            <span className="text-sm font-bold">{formatPrice(minimumPrice)} &euro;</span>
          </div>
          <div className="border-t pt-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">Lance Atual:</span>
              <span className="text-lg font-bold text-amber-600 dark:text-amber-400">
                {localCurrentBid > 0 ? `${formatPrice(localCurrentBid)} \u20AC` : "Sem licitacao"}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-md bg-slate-900 dark:bg-slate-800 p-3">
          <div className="flex items-center gap-2 mb-2">
            <Timer className="h-4 w-4 text-amber-400" />
            <span className="text-xs font-semibold text-amber-400">
              {countdown.ended ? "Leilao Terminado" : "Faltam:"}
            </span>
          </div>
          {!countdown.ended ? (
            <div className="flex items-center justify-center gap-1.5">
              <div className="flex flex-col items-center bg-slate-800 dark:bg-slate-700 rounded px-2.5 py-1.5 min-w-[40px]">
                <span className="text-white font-bold text-lg leading-none">{countdown.days}</span>
                <span className="text-slate-400 text-[10px] mt-0.5">dia(s)</span>
              </div>
              <span className="text-amber-400 font-bold text-lg">:</span>
              <div className="flex flex-col items-center bg-slate-800 dark:bg-slate-700 rounded px-2.5 py-1.5 min-w-[40px]">
                <span className="text-white font-bold text-lg leading-none">{String(countdown.hours).padStart(2, "0")}</span>
                <span className="text-slate-400 text-[10px] mt-0.5">hora(s)</span>
              </div>
              <span className="text-amber-400 font-bold text-lg">:</span>
              <div className="flex flex-col items-center bg-slate-800 dark:bg-slate-700 rounded px-2.5 py-1.5 min-w-[40px]">
                <span className="text-white font-bold text-lg leading-none">{String(countdown.mins).padStart(2, "0")}</span>
                <span className="text-slate-400 text-[10px] mt-0.5">min</span>
              </div>
              <span className="text-amber-400 font-bold text-lg">:</span>
              <div className="flex flex-col items-center bg-slate-800 dark:bg-slate-700 rounded px-2.5 py-1.5 min-w-[40px]">
                <span className="text-white font-bold text-lg leading-none">{String(countdown.secs).padStart(2, "0")}</span>
                <span className="text-slate-400 text-[10px] mt-0.5">seg</span>
              </div>
            </div>
          ) : (
            <div className="text-center text-red-400 font-bold text-sm">Leilao encerrado</div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-muted-foreground">
          {property.area > 0 && (
            <span className="flex items-center gap-1">
              <Square className="h-3.5 w-3.5" /> {property.area}m2
            </span>
          )}
          {property.bedrooms > 0 && (
            <span className="flex items-center gap-1">
              <Bed className="h-3.5 w-3.5" /> {property.bedrooms} quartos
            </span>
          )}
          <span className="flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" /> {property.views || 0} vistas
          </span>
        </div>

        <div className="flex gap-2">
          <Dialog open={bidDialogOpen} onOpenChange={setBidDialogOpen}>
            <DialogTrigger asChild>
              <Button
                className="flex-1 bg-red-600 text-white"
                disabled={countdown.ended}
                data-testid={`button-bid-${property.id}`}
                onClick={() => trackLicitarLeilao()}
              >
                <Gavel className="h-4 w-4 mr-2" />
                Licitar
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Gavel className="h-5 w-5 text-amber-500" />
                  Fazer Licitacao
                </DialogTitle>
                <DialogDescription>
                  {property.title}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="rounded-md bg-muted p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap text-sm">
                    <span className="text-muted-foreground">Valor Base:</span>
                    <span className="font-semibold">{formatPrice(basePrice)} &euro;</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap text-sm">
                    <span className="text-muted-foreground">Valor Minimo:</span>
                    <span className="font-semibold">{formatPrice(minimumPrice)} &euro;</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap text-sm border-t pt-1.5">
                    <span className="font-semibold text-amber-600 dark:text-amber-400">Lance Atual:</span>
                    <span className="font-bold text-lg text-amber-600 dark:text-amber-400">
                      {localCurrentBid > 0 ? `${formatPrice(localCurrentBid)} \u20AC` : "Sem licitacao"}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`bid-name-${property.id}`}>Licitacao em nome:</Label>
                  <Input
                    id={`bid-name-${property.id}`}
                    placeholder="Seu nome completo"
                    value={bidName}
                    onChange={(e) => setBidName(e.target.value)}
                    data-testid={`input-bid-name-${property.id}`}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`bid-phone-${property.id}`}>Telefone / WhatsApp:</Label>
                  <Input
                    id={`bid-phone-${property.id}`}
                    placeholder="912 345 678"
                    value={bidPhone}
                    onChange={(e) => setBidPhone(e.target.value)}
                    data-testid={`input-bid-phone-${property.id}`}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`bid-amount-${property.id}`}>A Sua Licitacao (&euro;):</Label>
                  <div className="grid grid-cols-4 gap-1.5 mb-2">
                    {[
                      { label: "Minimo", value: suggestedBid },
                      { label: "+5%", value: Math.round(suggestedBid * 1.05) },
                      { label: "+10%", value: Math.round(suggestedBid * 1.10) },
                      { label: "+15%", value: Math.round(suggestedBid * 1.15) },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setBidAmount(String(opt.value))}
                        data-testid={`button-bid-preset-${opt.label}-${property.id}`}
                        className={`rounded-md border text-center py-1.5 px-1 text-xs font-medium transition-colors ${
                          bidAmount === String(opt.value)
                            ? "bg-amber-500 border-amber-500 text-white"
                            : "border-border bg-muted hover:bg-amber-50 dark:hover:bg-amber-950/30 text-muted-foreground hover:text-foreground hover:border-amber-400"
                        }`}
                      >
                        <div className="font-semibold">{opt.label}</div>
                        <div className="text-[10px] mt-0.5 opacity-80">{formatPrice(opt.value)}&euro;</div>
                      </button>
                    ))}
                  </div>
                  <Input
                    id={`bid-amount-${property.id}`}
                    type="number"
                    placeholder={formatPrice(suggestedBid)}
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    min={suggestedBid}
                    data-testid={`input-bid-amount-${property.id}`}
                  />
                  <p className="text-xs text-muted-foreground">
                    Lance minimo: <span className="font-semibold text-amber-600 dark:text-amber-400">{formatPrice(suggestedBid)} &euro;</span> &bull; Incremento: +{formatPrice(minIncrement)} &euro;
                  </p>
                </div>

                <Button
                  className="w-full bg-red-600 text-white"
                  onClick={handleBidSubmit}
                  disabled={bidMutation.isPending}
                  data-testid={`button-submit-bid-${property.id}`}
                >
                  {bidMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      A processar...
                    </>
                  ) : (
                    <>
                      <Gavel className="h-4 w-4 mr-2" />
                      Confirmar Licitacao
                    </>
                  )}
                </Button>

                <p className="text-[11px] text-muted-foreground text-center">
                  Ao licitar, concorda com os termos e condicoes do leilao. A licitacao e vinculativa.
                </p>
              </div>
            </DialogContent>
          </Dialog>

          <Link href={`/properties/${property.id}`}>
            <Button
              variant="outline"
              data-testid={`button-auction-view-${property.id}`}
            >
              <Eye className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
