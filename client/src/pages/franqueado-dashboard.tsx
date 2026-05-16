import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import {
  Globe, Building2, Users, TrendingUp, Plus, LogOut,
  MapPin, Bed, Bath, Maximize, Pencil, Trash2, Eye,
  Phone, CheckCircle2, Clock, Calendar, Bell, Loader2,
} from "lucide-react";
import type { Franchise, Property } from "@shared/schema";

interface Metrics {
  totalProperties: number;
  availableProperties: number;
  soldProperties: number;
  totalLeads: number;
  newLeadsThisMonth: number;
}

interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string;
  status: string;
  propertyId: string;
  createdAt: string;
}

interface Appointment {
  id: string;
  leadName: string;
  date: string;
  time: string;
  propertyId: string;
  status: string;
  notes: string;
}

type Tab = "properties" | "leads" | "agenda";

export default function FranqueadoDashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<Tab>("properties");

  const { data: franchise, isLoading: loadingMe, error: meError } = useQuery<Franchise>({
    queryKey: ["/api/franqueado/me"],
    retry: false,
  });

  const { data: properties = [], isLoading: loadingProps } = useQuery<Property[]>({
    queryKey: ["/api/franqueado/properties"],
    enabled: !!franchise,
  });

  const { data: leads = [], isLoading: loadingLeads } = useQuery<Lead[]>({
    queryKey: ["/api/franqueado/leads"],
    enabled: !!franchise,
  });

  const { data: appointments = [], isLoading: loadingAgenda } = useQuery<Appointment[]>({
    queryKey: ["/api/franqueado/appointments"],
    enabled: !!franchise,
  });

  const { data: metrics } = useQuery<Metrics>({
    queryKey: ["/api/franqueado/metrics"],
    enabled: !!franchise,
  });

  const { data: notifications } = useQuery<{ count: number; leads: Lead[] }>({
    queryKey: ["/api/franqueado/notifications"],
    enabled: !!franchise,
    refetchInterval: 30000,
  });

  const logoutMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/franqueado/logout"),
    onSuccess: () => {
      queryClient.clear();
      setLocation("/franqueado/login");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/franqueado/properties/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/franqueado/properties"] });
      queryClient.invalidateQueries({ queryKey: ["/api/franqueado/metrics"] });
      toast({ title: "Imóvel eliminado" });
    },
    onError: () => toast({ title: "Erro ao eliminar", variant: "destructive" }),
  });

  if (loadingMe) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-3">
          <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto" />
          <p className="text-muted-foreground text-sm">A carregar o portal...</p>
        </div>
      </div>
    );
  }

  if (meError || !franchise) {
    setLocation("/franqueado/login");
    return null;
  }

  const isPortugal = franchise.countryCode === "PT";
  const notifCount = notifications?.count || 0;

  const tabs: { id: Tab; label: string; count: number; icon: typeof Building2 }[] = [
    { id: "properties", label: "Imóveis", count: properties.length, icon: Building2 },
    { id: "leads", label: "Leads", count: leads.length, icon: Users },
    { id: "agenda", label: "Agenda", count: appointments.length, icon: Calendar },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Globe className="h-5 w-5 text-primary" />
            <div>
              <span className="font-bold">{franchise.name}</span>
              <div className="text-xs text-muted-foreground flex items-center gap-1">
                <span>{isPortugal ? "🇵🇹" : "🇧🇷"}</span>
                <span>{franchise.country}</span>
              </div>
            </div>
            <Badge variant={franchise.active ? "default" : "secondary"} className="text-xs">
              {franchise.active ? <><CheckCircle2 className="h-3 w-3 mr-1" />Ativa</> : "Inativa"}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            {notifCount > 0 && (
              <button
                className="relative p-2 rounded-md hover-elevate"
                onClick={() => setActiveTab("leads")}
                data-testid="button-notifications"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-xs rounded-full h-4 w-4 flex items-center justify-center font-bold">
                  {notifCount}
                </span>
              </button>
            )}
            <Link href={`/rede?country=${franchise.countryCode}`}>
              <Button variant="outline" size="sm" data-testid="button-view-marketplace">
                <Eye className="h-3.5 w-3.5 mr-1" /> Marketplace
              </Button>
            </Link>
            <Link href="/franqueado/imoveis/novo">
              <Button size="sm" data-testid="button-add-property">
                <Plus className="h-3.5 w-3.5 mr-1" /> Novo imóvel
              </Button>
            </Link>
            <Button
              variant="ghost" size="icon"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              data-testid="button-logout-franqueado"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <Building2 className="h-4 w-4" /> Imóveis
              </div>
              <div className="text-2xl font-bold" data-testid="metric-properties">{metrics?.totalProperties ?? 0}</div>
              <div className="text-xs text-muted-foreground">{metrics?.availableProperties ?? 0} disponíveis</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <CheckCircle2 className="h-4 w-4" /> Fechados
              </div>
              <div className="text-2xl font-bold text-green-500" data-testid="metric-sold">{metrics?.soldProperties ?? 0}</div>
              <div className="text-xs text-muted-foreground">vendas/arrendamentos</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <Users className="h-4 w-4" /> Leads
                {notifCount > 0 && <Badge className="text-xs ml-auto">{notifCount} novos</Badge>}
              </div>
              <div className="text-2xl font-bold" data-testid="metric-leads">{metrics?.totalLeads ?? 0}</div>
              <div className="text-xs text-muted-foreground">{metrics?.newLeadsThisMonth ?? 0} este mês</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <TrendingUp className="h-4 w-4" /> Comissão
              </div>
              <div className="text-2xl font-bold text-primary" data-testid="metric-commission">
                {franchise.commissionRate ? `${(franchise.commissionRate * 100).toFixed(0)}%` : "—"}
              </div>
              <div className="text-xs text-muted-foreground">taxa acordada</div>
            </CardContent>
          </Card>
        </div>

        <div className="flex gap-4 border-b">
          {tabs.map(tab => (
            <button
              key={tab.id}
              className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${activeTab === tab.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
              onClick={() => setActiveTab(tab.id)}
              data-testid={`tab-${tab.id}`}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
              <span className="text-xs text-muted-foreground">({tab.count})</span>
              {tab.id === "leads" && notifCount > 0 && (
                <span className="bg-destructive text-destructive-foreground text-xs rounded-full h-4 w-4 flex items-center justify-center">
                  {notifCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {activeTab === "properties" && (
          <div>
            {loadingProps ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map(i => <Card key={i} className="animate-pulse"><div className="h-36 bg-muted rounded-t-md" /><CardContent className="p-4 h-20" /></Card>)}
              </div>
            ) : properties.length === 0 ? (
              <div className="text-center py-16 space-y-4">
                <Building2 className="h-10 w-10 text-muted-foreground mx-auto" />
                <p className="text-muted-foreground">Ainda não tens imóveis.</p>
                <Link href="/franqueado/imoveis/novo">
                  <Button data-testid="button-add-first-property">
                    <Plus className="h-4 w-4 mr-2" /> Adicionar primeiro imóvel
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {properties.map(p => (
                  <PropertyCard key={p.id} property={p} franchise={franchise}
                    onDelete={() => { if (confirm(`Eliminar "${p.title}"?`)) deleteMutation.mutate(p.id); }} />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "leads" && (
          <div className="space-y-3">
            {loadingLeads ? (
              [1, 2, 3].map(i => <Card key={i} className="animate-pulse"><CardContent className="p-4 h-16" /></Card>)
            ) : leads.length === 0 ? (
              <div className="text-center py-16 space-y-2">
                <Users className="h-10 w-10 text-muted-foreground mx-auto" />
                <p className="text-muted-foreground">Sem leads ainda.</p>
              </div>
            ) : leads.map(lead => (
              <Card key={lead.id} className={lead.status === "new" ? "border-primary/40" : ""} data-testid={`card-lead-${lead.id}`}>
                <CardContent className="p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="space-y-0.5">
                    <div className="font-medium flex items-center gap-2">
                      {lead.name}
                      {lead.status === "new" && <Badge className="text-xs">Novo</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-3 flex-wrap">
                      <span>{lead.email}</span>
                      {lead.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{lead.phone}</span>}
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {lead.createdAt ? new Date(lead.createdAt).toLocaleDateString("pt-PT") : "—"}
                      </span>
                    </div>
                  </div>
                  {lead.phone && (
                    <Button variant="outline" size="sm"
                      onClick={() => window.open(`https://wa.me/${lead.phone.replace(/\D/g, "")}`, "_blank")}
                      data-testid={`button-whatsapp-lead-${lead.id}`}>
                      WhatsApp
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {activeTab === "agenda" && (
          <div className="space-y-3">
            {loadingAgenda ? (
              [1, 2].map(i => <Card key={i} className="animate-pulse"><CardContent className="p-4 h-16" /></Card>)
            ) : appointments.length === 0 ? (
              <div className="text-center py-16 space-y-2">
                <Calendar className="h-10 w-10 text-muted-foreground mx-auto" />
                <p className="text-muted-foreground">Sem visitas agendadas ainda.</p>
                <p className="text-xs text-muted-foreground">
                  Os agendamentos feitos pelos teus clientes aparecem aqui automaticamente.
                </p>
              </div>
            ) : appointments.map(a => {
              const prop = properties.find(p => p.id === a.propertyId);
              return (
                <Card key={a.id} data-testid={`card-appointment-${a.id}`}>
                  <CardContent className="p-4 flex items-center justify-between gap-3 flex-wrap">
                    <div className="space-y-0.5">
                      <div className="font-medium">{a.leadName}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-3 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {a.date} {a.time && `às ${a.time}`}
                        </span>
                        {prop && (
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />{prop.title.substring(0, 30)}...
                          </span>
                        )}
                      </div>
                      {a.notes && <div className="text-xs text-muted-foreground italic">{a.notes}</div>}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={a.status === "scheduled" ? "default" : a.status === "completed" ? "secondary" : "outline"} className="text-xs">
                        {a.status === "scheduled" ? "Agendado" : a.status === "completed" ? "Realizado" : a.status}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <div className="border-t pt-6 text-center space-y-1">
          <p className="text-xs text-muted-foreground">
            {franchise.name} · {franchise.taxLabel} {(franchise.taxRate * 100).toFixed(0)}% · Comissão {franchise.commissionRate ? `${(franchise.commissionRate * 100).toFixed(0)}%` : "—"}
          </p>
          <a
            href={`https://wa.me/351910603386?text=Franquia ${franchise.name}: preciso de ajuda`}
            target="_blank" rel="noopener noreferrer"
            className="text-xs text-primary hover:underline"
          >
            Contactar Imobit HQ
          </a>
        </div>
      </div>
    </div>
  );
}

function PropertyCard({ property: p, franchise, onDelete }: {
  property: Property; franchise: Franchise; onDelete: () => void;
}) {
  const img = Array.isArray(p.images) && p.images.length > 0 ? p.images[0] : null;
  const formatPrice = (price: number) =>
    franchise.currency === "BRL" ? `R$ ${price.toLocaleString("pt-BR")}` : `€${price.toLocaleString("pt-PT")}`;

  return (
    <Card className="overflow-hidden" data-testid={`card-property-${p.id}`}>
      <div className="relative">
        {img ? (
          <img src={img} alt={p.title} className="w-full h-36 object-cover" />
        ) : (
          <div className="w-full h-36 bg-muted flex items-center justify-center">
            <Building2 className="h-8 w-8 text-muted-foreground" />
          </div>
        )}
        <div className="absolute top-2 left-2">
          <Badge variant={p.status === "available" ? "default" : p.status === "sold" ? "secondary" : "outline"} className="text-xs">
            {p.status === "available" ? "Disponível" : p.status === "sold" ? "Vendido" : "Reservado"}
          </Badge>
        </div>
      </div>
      <CardContent className="p-4 space-y-2">
        <h3 className="font-semibold text-sm line-clamp-2">{p.title}</h3>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3" /><span className="truncate">{p.city}</span>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><Bed className="h-3 w-3" />{p.bedrooms}</span>
          <span className="flex items-center gap-1"><Bath className="h-3 w-3" />{p.bathrooms}</span>
          <span className="flex items-center gap-1"><Maximize className="h-3 w-3" />{p.area}m²</span>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="font-bold text-primary">{formatPrice(p.price)}</span>
          <div className="flex gap-1">
            <Link href={`/franqueado/imoveis/${p.id}/editar`}>
              <Button variant="outline" size="icon" data-testid={`button-edit-property-${p.id}`}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            </Link>
            <Button variant="outline" size="icon" onClick={onDelete} data-testid={`button-delete-property-${p.id}`}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
