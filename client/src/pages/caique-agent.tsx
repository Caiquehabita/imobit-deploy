import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bot,
  MessageSquare,
  Users,
  Calendar,
  Send,
  Activity,
  ArrowLeft,
  Building2,
  RefreshCw,
  Clock,
  ExternalLink,
  Copy,
  Check,
  BarChart3,
  Bell,
  TrendingUp,
  Lightbulb,
  Share2,
  MousePointer,
  Gavel,
  Phone,
} from "lucide-react";
import { SiWhatsapp } from "react-icons/si";

interface AgentStats {
  totalConversations: number;
  messagesToday: number;
  leadsCreated: number;
  appointmentsScheduled: number;
  activeConversations: number;
}

interface StatsResponse {
  active: boolean;
  whatsappNumber: string;
  stats: AgentStats;
}

interface ConversationSummary {
  phone: string;
  maskedPhone: string;
  lastMessage: string;
  lastActivity: string;
  messagesCount: number;
  leadId?: string;
}

interface ConversationMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

interface Property {
  id: string;
  title: string;
  price?: number;
  location?: string;
  propertyType?: string;
  bedrooms?: number;
  area?: number;
}

interface Lead {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  propertyInterest?: string;
}

interface TestResponse {
  response: {
    text: string;
    intent?: string;
    leadCreated?: boolean;
    appointmentCreated?: boolean;
  };
}

interface AnalyticsData {
  overview: {
    totalConversations: number;
    totalMessages: number;
    totalLeads: number;
  };
  period: {
    today: { conversations: number; leads: number };
    week: { conversations: number; leads: number };
    month: { conversations: number; leads: number };
  };
  topIntents: Array<{ intent: string; count: number }>;
}

interface PropertyNotification {
  id: string;
  propertyId: string;
  phone: string;
  name?: string;
  message: string;
  waLink: string;
  matchScore?: number;
  status: string;
  createdAt: string;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "agora";
  if (mins < 60) return `${mins}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function openWhatsApp(phone: string, message: string) {
  const cleaned = phone.replace(/\D/g, "");
  const encoded = encodeURIComponent(message);
  window.open(`https://wa.me/${cleaned}?text=${encoded}`, "_blank");
}

function buildPropertyMessage(property: Property): string {
  const typeNames: Record<string, string> = {
    apartment: "Apartamento",
    house: "Moradia",
    condo: "Condominio",
    land: "Terreno",
    commercial: "Comercial",
  };
  const type = typeNames[property.propertyType || ""] || "Imovel";
  const price = property.price
    ? `${property.price.toLocaleString("pt-PT")} EUR`
    : "Sob consulta";

  return [
    `Tenho uma *oportunidade especial* para si!`,
    "",
    `*${property.title}*`,
    `${type}${property.bedrooms ? ` T${property.bedrooms}` : ""}${property.area ? ` | ${property.area}m2` : ""}`,
    `Preco: *${price}*`,
    property.location ? `Local: ${property.location}` : "",
    "",
    `Ver detalhes: https://imobitc.com/properties/${property.id}`,
    "",
    `Posso agendar uma visita para si? Diga-me quando tem disponibilidade.`,
    "",
    `- Caique, Consultor PRIME da Central de Imoveis`,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildLeadMessage(lead: Lead): string {
  return [
    `Ola ${lead.name}!`,
    "",
    `Sou o Caique, consultor imobiliario virtual da *Central de Imoveis*.`,
    "",
    lead.propertyInterest
      ? `Vi que tem interesse em: ${lead.propertyInterest}`
      : "",
    "",
    `Posso ajuda-lo a encontrar o imovel ideal em Setubal e Margem Sul. Basta responder a esta mensagem!`,
    "",
    `Visite o nosso catalogo: https://imobitc.com/catalog`,
    "",
    `- Caique, Consultor PRIME`,
  ]
    .filter(Boolean)
    .join("\n");
}

export default function CaiqueAgent() {
  const { toast } = useToast();
  const [testMessage, setTestMessage] = useState("");
  const [testResponses, setTestResponses] = useState<
    Array<{ role: string; content: string }>
  >([]);
  const [selectedConversation, setSelectedConversation] = useState<
    string | null
  >(null);
  const [sendPropertyId, setSendPropertyId] = useState("");
  const [sendPropertyPhone, setSendPropertyPhone] = useState("");
  const [respondLeadId, setRespondLeadId] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [generatedPropertyMsg, setGeneratedPropertyMsg] = useState("");
  const [generatedLeadMsg, setGeneratedLeadMsg] = useState("");
  const [activeTab, setActiveTab] = useState<"dashboard" | "analytics" | "notifications">("dashboard");
  const [notifFilter, setNotifFilter] = useState<string>("all");

  const { data: statsData, isLoading: statsLoading } =
    useQuery<StatsResponse>({
      queryKey: ["/api/caique/stats"],
    });

  const { data: conversations, isLoading: convsLoading } = useQuery<
    ConversationSummary[]
  >({
    queryKey: ["/api/caique/conversations"],
  });

  const { data: conversationHistory, isLoading: historyLoading } = useQuery<
    ConversationMessage[]
  >({
    queryKey: ["/api/caique/conversations", selectedConversation],
    enabled: !!selectedConversation,
  });

  const { data: properties } = useQuery<Property[]>({
    queryKey: ["/api/properties"],
  });

  const { data: leads } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const { data: analytics } = useQuery<AnalyticsData>({
    queryKey: ["/api/caique/analytics"],
    enabled: activeTab === "analytics",
  });

  const { data: notifications } = useQuery<PropertyNotification[]>({
    queryKey: ["/api/caique/notifications"],
    enabled: activeTab === "notifications",
  });

  const testMutation = useMutation({
    mutationFn: async (message: string) => {
      return await apiRequest("POST", "/api/caique/test", { message });
    },
    onSuccess: (data: TestResponse) => {
      setTestResponses((prev) => [
        ...prev,
        { role: "assistant", content: data.response.text },
      ]);
      if (data.response.intent) {
        toast({
          title: "Intent detectado",
          description: data.response.intent,
        });
      }
    },
    onError: (err: Error) => {
      toast({
        title: "Erro",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const handleTestSend = () => {
    if (!testMessage.trim()) return;
    setTestResponses((prev) => [
      ...prev,
      { role: "user", content: testMessage },
    ]);
    testMutation.mutate(testMessage);
    setTestMessage("");
  };

  const handleCopy = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast({ title: "Copiado", description: "Mensagem copiada" });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handlePropertySelect = (propertyId: string) => {
    setSendPropertyId(propertyId);
    const property = properties?.find((p) => p.id === propertyId);
    if (property) {
      setGeneratedPropertyMsg(buildPropertyMessage(property));
    }
  };

  const handleLeadSelect = (leadId: string) => {
    setRespondLeadId(leadId);
    const lead = leads?.find((l) => l.id === leadId);
    if (lead) {
      setGeneratedLeadMsg(buildLeadMessage(lead));
    }
  };

  const agentActive = statsData?.active ?? false;
  const stats = statsData?.stats;

  const selectedLead = leads?.find((l) => l.id === respondLeadId);
  const selectedProperty = properties?.find((p) => p.id === sendPropertyId);

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-3xl font-semibold" data-testid="text-caique-title">
          Caique IA
        </h1>
        <p className="text-muted-foreground">
          Agente WhatsApp inteligente - Numero:{" "}
          {statsData?.whatsappNumber || "351910603386"}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Estado</CardTitle>
            <Bot className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <Badge
                variant={agentActive ? "default" : "destructive"}
                data-testid="badge-agent-status"
              >
                {agentActive ? "Ativo" : "Inativo"}
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">WhatsApp</CardTitle>
            <SiWhatsapp className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <Badge
                variant={agentActive ? "default" : "secondary"}
                data-testid="badge-whatsapp-status"
              >
                {agentActive ? "Conectado" : "Desconectado"}
              </Badge>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Conversas Hoje
            </CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div
                className="text-2xl font-bold"
                data-testid="stat-messages-today"
              >
                {stats?.messagesToday || 0}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Leads Criados
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div
                className="text-2xl font-bold"
                data-testid="stat-leads-created"
              >
                {stats?.leadsCreated || 0}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Visitas Agendadas
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div
                className="text-2xl font-bold"
                data-testid="stat-appointments"
              >
                {stats?.appointmentsScheduled || 0}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-2 flex-wrap">
        <Button
          variant={activeTab === "dashboard" ? "default" : "outline"}
          onClick={() => setActiveTab("dashboard")}
          data-testid="tab-dashboard"
        >
          <Bot className="h-4 w-4 mr-2" />
          Dashboard
        </Button>
        <Button
          variant={activeTab === "analytics" ? "default" : "outline"}
          onClick={() => setActiveTab("analytics")}
          data-testid="tab-analytics"
        >
          <BarChart3 className="h-4 w-4 mr-2" />
          Analytics
        </Button>
        <Button
          variant={activeTab === "notifications" ? "default" : "outline"}
          onClick={() => setActiveTab("notifications")}
          data-testid="tab-notifications"
        >
          <Bell className="h-4 w-4 mr-2" />
          Notificacoes
          {notifications && notifications.length > 0 && (
            <Badge variant="destructive" className="ml-2">{notifications.length}</Badge>
          )}
        </Button>
      </div>

      {activeTab === "analytics" && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Conversas</CardTitle>
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="stat-total-conversations">
                  {analytics?.overview.totalConversations || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  {analytics?.overview.totalMessages || 0} mensagens totais
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Leads via Caique</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="stat-total-caique-leads">
                  {analytics?.overview.totalLeads || 0}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Atividade</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">Hoje</span>
                    <span className="text-sm font-medium">{analytics?.period.today.conversations || 0} conversas</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">Semana</span>
                    <span className="text-sm font-medium">{analytics?.period.week.conversations || 0} conversas</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">Mes</span>
                    <span className="text-sm font-medium">{analytics?.period.month.conversations || 0} conversas</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Intencoes Mais Frequentes
                </CardTitle>
              </CardHeader>
              <CardContent>
                {analytics?.topIntents && analytics.topIntents.length > 0 ? (
                  <div className="space-y-3">
                    {analytics.topIntents.map((item, i) => {
                      const maxCount = analytics.topIntents[0]?.count || 1;
                      const percentage = Math.round((item.count / maxCount) * 100);
                      const intentLabels: Record<string, string> = {
                        search_property: "Pesquisa de imoveis",
                        greeting: "Saudacao",
                        schedule_visit: "Agendar visita",
                        calculate: "Calculo IMT/Prestacao",
                        ask_market: "Mercado imobiliario",
                        contact_agent: "Contactar agente",
                        stop_notifications: "Parar notificacoes",
                        error: "Erro tecnico",
                      };
                      return (
                        <div key={i} className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm">{intentLabels[item.intent] || item.intent}</span>
                            <Badge variant="secondary">{item.count}</Badge>
                          </div>
                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full rounded-full bg-primary transition-all"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Sem dados de intencoes ainda. Envie mensagens ao Caique para gerar dados.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Leads por Periodo
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
                    <span className="text-sm">Hoje</span>
                    <span className="text-lg font-bold">{analytics?.period.today.leads || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
                    <span className="text-sm">Esta semana</span>
                    <span className="text-lg font-bold">{analytics?.period.week.leads || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
                    <span className="text-sm">Este mes</span>
                    <span className="text-lg font-bold">{analytics?.period.month.leads || 0}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "notifications" && (() => {
        const getNotifIcon = (msg: string) => {
          if (msg.includes("Novo Lead") || msg.includes("Novo lead")) return <Users className="h-5 w-5 text-blue-500" />;
          if (msg.includes("Clique WhatsApp")) return <SiWhatsapp className="h-5 w-5 text-green-600" />;
          if (msg.includes("Visita") || msg.includes("agendad")) return <Calendar className="h-5 w-5 text-orange-500" />;
          if (msg.includes("Post") || msg.includes("publicado")) return <Share2 className="h-5 w-5 text-purple-500" />;
          if (msg.includes("Dica") || msg.includes("dica")) return <Lightbulb className="h-5 w-5 text-yellow-500" />;
          if (msg.includes("Resumo")) return <BarChart3 className="h-5 w-5 text-cyan-500" />;
          if (msg.includes("Pedido Contacto")) return <Phone className="h-5 w-5 text-indigo-500" />;
          if (msg.includes("Lance Leilao")) return <Gavel className="h-5 w-5 text-red-500" />;
          if (msg.includes("Mensagem Caique")) return <Bot className="h-5 w-5 text-teal-500" />;
          return <Bell className="h-5 w-5 text-muted-foreground" />;
        };

        const getNotifType = (msg: string): string => {
          if (msg.includes("Novo Lead") || msg.includes("Novo lead")) return "lead";
          if (msg.includes("Clique WhatsApp")) return "whatsapp";
          if (msg.includes("Visita") || msg.includes("agendad")) return "agendamento";
          if (msg.includes("Post") || msg.includes("publicado")) return "social";
          if (msg.includes("Dica") || msg.includes("dica")) return "dica";
          if (msg.includes("Resumo")) return "resumo";
          if (msg.includes("Pedido Contacto")) return "contacto";
          if (msg.includes("Lance Leilao") || msg.includes("lance")) return "leilao";
          if (msg.includes("Mensagem Caique")) return "caique";
          return "outro";
        };

        const getNotifBg = (msg: string) => {
          if (msg.includes("Novo Lead") || msg.includes("Novo lead")) return "bg-blue-100 dark:bg-blue-900/30";
          if (msg.includes("Clique WhatsApp")) return "bg-green-100 dark:bg-green-900/30";
          if (msg.includes("Visita") || msg.includes("agendad")) return "bg-orange-100 dark:bg-orange-900/30";
          if (msg.includes("Post") || msg.includes("publicado")) return "bg-purple-100 dark:bg-purple-900/30";
          if (msg.includes("Dica") || msg.includes("dica")) return "bg-yellow-100 dark:bg-yellow-900/30";
          if (msg.includes("Resumo")) return "bg-cyan-100 dark:bg-cyan-900/30";
          return "bg-muted";
        };

        const filteredNotifications = notifications?.filter((n) => {
          if (notifFilter === "all") return true;
          return getNotifType(n.message) === notifFilter;
        }) || [];

        const filterCounts: Record<string, number> = {};
        notifications?.forEach((n) => {
          const t = getNotifType(n.message);
          filterCounts[t] = (filterCounts[t] || 0) + 1;
        });

        return (
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                size="sm"
                variant={notifFilter === "all" ? "default" : "outline"}
                onClick={() => setNotifFilter("all")}
                data-testid="filter-all"
              >
                Todas ({notifications?.length || 0})
              </Button>
              {Object.entries({
                lead: "Leads",
                whatsapp: "WhatsApp",
                agendamento: "Visitas",
                social: "Redes Sociais",
                dica: "Dicas",
                resumo: "Resumos",
                contacto: "Contactos",
                leilao: "Leiloes",
                caique: "Caique",
              }).map(([key, label]) =>
                filterCounts[key] ? (
                  <Button
                    key={key}
                    size="sm"
                    variant={notifFilter === key ? "default" : "outline"}
                    onClick={() => setNotifFilter(key)}
                    data-testid={`filter-${key}`}
                  >
                    {label} ({filterCounts[key]})
                  </Button>
                ) : null
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await apiRequest("POST", "/api/admin/send-daily-tip");
                    queryClient.invalidateQueries({ queryKey: ["/api/caique/notifications"] });
                    toast({ title: "Dica diaria gerada" });
                  } catch {
                    toast({ title: "Erro ao gerar dica", variant: "destructive" });
                  }
                }}
                data-testid="btn-generate-tip"
              >
                <Lightbulb className="h-4 w-4 mr-1" />
                Gerar Dica
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await apiRequest("POST", "/api/admin/send-daily-summary");
                    queryClient.invalidateQueries({ queryKey: ["/api/caique/notifications"] });
                    toast({ title: "Resumo diario gerado" });
                  } catch {
                    toast({ title: "Erro ao gerar resumo", variant: "destructive" });
                  }
                }}
                data-testid="btn-generate-summary"
              >
                <BarChart3 className="h-4 w-4 mr-1" />
                Gerar Resumo
              </Button>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="h-5 w-5" />
                  Notificacoes ({filteredNotifications.length})
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Todas as interacoes e alertas. Clique para abrir no WhatsApp.
                </p>
              </CardHeader>
              <CardContent>
                {filteredNotifications.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Nenhuma notificacao {notifFilter !== "all" ? "nesta categoria" : "pendente"}.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {filteredNotifications.map((notif) => (
                      <div
                        key={notif.id}
                        className="flex items-start gap-3 p-3 rounded-md border"
                        data-testid={`notification-${notif.id}`}
                      >
                        <div className={`flex items-center justify-center h-10 w-10 rounded-full ${getNotifBg(notif.message)} shrink-0`}>
                          {getNotifIcon(notif.message)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium">{notif.name || notif.phone}</span>
                            {notif.matchScore && (
                              <Badge variant="secondary">Match: {notif.matchScore}%</Badge>
                            )}
                            <Badge variant="outline">{notif.status}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                            {notif.message.length > 120 ? `${notif.message.slice(0, 120)}...` : notif.message}
                          </p>
                          {notif.createdAt && (
                            <p className="text-xs text-muted-foreground mt-1">
                              {new Date(notif.createdAt).toLocaleString("pt-PT")}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Button
                            size="sm"
                            onClick={() => {
                              window.open(notif.waLink, "_blank");
                              apiRequest("PATCH", `/api/caique/notifications/${notif.id}/status`, { status: "sent" });
                              queryClient.invalidateQueries({ queryKey: ["/api/caique/notifications"] });
                            }}
                            data-testid={`btn-send-notification-${notif.id}`}
                          >
                            <SiWhatsapp className="h-4 w-4 mr-1" />
                            Enviar
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleCopy(notif.message, notif.id)}
                            data-testid={`btn-copy-notification-${notif.id}`}
                          >
                            {copiedId === notif.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        );
      })()}

      {activeTab === "dashboard" && <><div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Testar Caique
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Envie mensagens de teste sem usar WhatsApp
            </p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div
                className="h-64 overflow-y-auto rounded-md border p-3 space-y-3"
                data-testid="test-chat-area"
              >
                {testResponses.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Envie uma mensagem para testar o agente
                  </p>
                )}
                {testResponses.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-md p-3 text-sm whitespace-pre-wrap ${
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                      data-testid={`test-message-${i}`}
                    >
                      {msg.content}
                    </div>
                  </div>
                ))}
                {testMutation.isPending && (
                  <div className="flex justify-start">
                    <div className="bg-muted rounded-md p-3">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Textarea
                  value={testMessage}
                  onChange={(e) => setTestMessage(e.target.value)}
                  placeholder="Escreva uma mensagem de teste..."
                  className="resize-none text-sm"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleTestSend();
                    }
                  }}
                  data-testid="input-test-message"
                />
                <Button
                  size="icon"
                  onClick={handleTestSend}
                  disabled={!testMessage.trim() || testMutation.isPending}
                  data-testid="button-test-send"
                >
                  <Send />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Enviar Imovel a Cliente
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Gere a mensagem, copie ou abra no WhatsApp
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Imovel</label>
                  <Select
                    value={sendPropertyId}
                    onValueChange={handlePropertySelect}
                  >
                    <SelectTrigger data-testid="select-send-property">
                      <SelectValue placeholder="Selecione um imovel" />
                    </SelectTrigger>
                    <SelectContent>
                      {properties?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">
                    Numero WhatsApp do cliente
                  </label>
                  <Input
                    value={sendPropertyPhone}
                    onChange={(e) => setSendPropertyPhone(e.target.value)}
                    placeholder="351912345678"
                    data-testid="input-send-phone"
                  />
                </div>

                {generatedPropertyMsg && selectedProperty && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">
                      Mensagem gerada:
                    </label>
                    <Textarea
                      value={generatedPropertyMsg}
                      onChange={(e) => setGeneratedPropertyMsg(e.target.value)}
                      className="text-sm min-h-[120px]"
                      data-testid="textarea-property-message"
                    />
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        onClick={() =>
                          openWhatsApp(sendPropertyPhone, generatedPropertyMsg)
                        }
                        disabled={!sendPropertyPhone}
                        data-testid="button-open-whatsapp-property"
                      >
                        <SiWhatsapp className="h-4 w-4 mr-2" />
                        Abrir no WhatsApp
                        <ExternalLink className="h-3 w-3 ml-1" />
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() =>
                          handleCopy(generatedPropertyMsg, "property")
                        }
                        data-testid="button-copy-property-msg"
                      >
                        {copiedId === "property" ? (
                          <Check className="h-4 w-4 mr-2" />
                        ) : (
                          <Copy className="h-4 w-4 mr-2" />
                        )}
                        {copiedId === "property" ? "Copiado" : "Copiar"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Contactar Lead
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Gere mensagem AI e envie ao lead via WhatsApp
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Lead</label>
                  <Select
                    value={respondLeadId}
                    onValueChange={handleLeadSelect}
                  >
                    <SelectTrigger data-testid="select-respond-lead">
                      <SelectValue placeholder="Selecione um lead" />
                    </SelectTrigger>
                    <SelectContent>
                      {leads?.map((l) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.name} {l.phone ? `(${l.phone})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {generatedLeadMsg && selectedLead && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">
                      Mensagem gerada:
                    </label>
                    <Textarea
                      value={generatedLeadMsg}
                      onChange={(e) => setGeneratedLeadMsg(e.target.value)}
                      className="text-sm min-h-[120px]"
                      data-testid="textarea-lead-message"
                    />
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        onClick={() =>
                          openWhatsApp(
                            selectedLead.phone || "",
                            generatedLeadMsg,
                          )
                        }
                        disabled={!selectedLead.phone}
                        data-testid="button-open-whatsapp-lead"
                      >
                        <SiWhatsapp className="h-4 w-4 mr-2" />
                        Abrir no WhatsApp
                        <ExternalLink className="h-3 w-3 ml-1" />
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => handleCopy(generatedLeadMsg, "lead")}
                        data-testid="button-copy-lead-msg"
                      >
                        {copiedId === "lead" ? (
                          <Check className="h-4 w-4 mr-2" />
                        ) : (
                          <Copy className="h-4 w-4 mr-2" />
                        )}
                        {copiedId === "lead" ? "Copiado" : "Copiar"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {selectedConversation ? (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedConversation(null)}
                  data-testid="button-back-conversations"
                >
                  <ArrowLeft />
                </Button>
                Conversa ***{selectedConversation.slice(-4)}
              </>
            ) : (
              <>
                <Activity className="h-5 w-5" />
                Conversas Recentes
              </>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {selectedConversation ? (
            historyLoading ? (
              <div className="space-y-3">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !conversationHistory || conversationHistory.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                Nenhuma mensagem nesta conversa
              </p>
            ) : (
              <div
                className="space-y-3 max-h-96 overflow-y-auto"
                data-testid="conversation-detail"
              >
                {conversationHistory.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-md p-3 text-sm whitespace-pre-wrap ${
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                      data-testid={`conv-message-${i}`}
                    >
                      <p>{msg.content}</p>
                      <p className="text-xs opacity-60 mt-1">
                        {new Date(msg.timestamp).toLocaleString("pt-PT")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : convsLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : !conversations || conversations.length === 0 ? (
            <div className="text-center py-8">
              <MessageSquare className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">Nenhuma conversa ainda</p>
              <p className="text-xs text-muted-foreground mt-1">
                As conversas do WhatsApp aparecerao aqui
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {conversations.map((conv) => (
                <div
                  key={conv.phone}
                  className="flex items-center gap-3 p-3 rounded-md hover-elevate cursor-pointer"
                  onClick={() => setSelectedConversation(conv.phone)}
                  data-testid={`conversation-${conv.maskedPhone}`}
                >
                  <div className="flex items-center justify-center h-10 w-10 rounded-full bg-green-100 dark:bg-green-900/30 shrink-0">
                    <SiWhatsapp className="h-5 w-5 text-green-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium">
                        {conv.maskedPhone}
                      </span>
                      <Badge variant="secondary">{conv.messagesCount} msgs</Badge>
                      {conv.leadId && <Badge variant="default">Lead</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                      {conv.lastMessage}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                    <Clock className="h-3 w-3" />
                    {timeAgo(conv.lastActivity)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card></>}
    </div>
  );
}
