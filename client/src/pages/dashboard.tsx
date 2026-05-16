import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Users, Calendar, TrendingUp, Clock, BarChart3, BellRing, UserX, Check, X, ArrowDown } from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Lead } from "@shared/schema";
import { useMemo } from "react";

interface AppointmentWithDetails {
  appointment: {
    id: string;
    leadId: string;
    propertyId: string | null;
    consultantId: string | null;
    scheduledAt: string;
    status: string;
    notes: string | null;
    propertyAddress: string | null;
    createdAt: string;
  };
  lead: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    propertyInterest: string | null;
    source: string | null;
    status: string;
  };
  property: {
    id: string;
    title: string;
    location: string;
    city: string | null;
    price: number;
    bedrooms: number;
    bathrooms: number;
    area: number;
  } | null;
}

function MiniBarChart({ data, label }: { data: { label: string; value: number }[]; label: string }) {
  const maxValue = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
      <div className="flex items-end gap-1.5 h-24">
        {data.map((d, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <span className="text-[10px] font-medium text-muted-foreground">
              {d.value > 0 ? d.value : ""}
            </span>
            <div
              className="w-full rounded-t-sm bg-primary/80 transition-all"
              style={{ height: `${Math.max((d.value / maxValue) * 80, 4)}%` }}
              data-testid={`bar-${label.toLowerCase().replace(/\s+/g, "-")}-${i}`}
            />
            <span className="text-[9px] text-muted-foreground truncate w-full text-center">
              {d.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: leads, isLoading: leadsLoading } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const { data: appointmentsData, isLoading: appointmentsLoading } = useQuery<AppointmentWithDetails[]>({
    queryKey: ["/api/appointments"],
  });

  const leadsPerDay = useMemo(() => {
    if (!leads) return [];
    const days: { label: string; value: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayStart = new Date(d.setHours(0, 0, 0, 0));
      const dayEnd = new Date(d.setHours(23, 59, 59, 999));
      const count = leads.filter((l) => {
        const created = new Date(l.createdAt!);
        return created >= dayStart && created <= dayEnd;
      }).length;
      days.push({
        label: dayStart.toLocaleDateString("pt-PT", { weekday: "short" }).slice(0, 3),
        value: count,
      });
    }
    return days;
  }, [leads]);

  const appointmentsPerDay = useMemo(() => {
    if (!appointmentsData) return [];
    const days: { label: string; value: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayStart = new Date(d.setHours(0, 0, 0, 0));
      const dayEnd = new Date(d.setHours(23, 59, 59, 999));
      const count = appointmentsData.filter((item) => {
        const scheduled = new Date(item.appointment.scheduledAt);
        return scheduled >= dayStart && scheduled <= dayEnd;
      }).length;
      days.push({
        label: dayStart.toLocaleDateString("pt-PT", { weekday: "short" }).slice(0, 3),
        value: count,
      });
    }
    return days;
  }, [appointmentsData]);

  const leadsByStatus = useMemo(() => {
    if (!leads) return [];
    const statuses = [
      { key: "new", label: "Novos", color: "bg-blue-500" },
      { key: "contacted", label: "Contactados", color: "bg-yellow-500" },
      { key: "qualified", label: "Qualificados", color: "bg-purple-500" },
      { key: "converted", label: "Convertidos", color: "bg-green-500" },
      { key: "lost", label: "Perdidos", color: "bg-red-500" },
    ];
    return statuses.map((s) => ({
      ...s,
      count: leads.filter((l) => l.status === s.key).length,
    }));
  }, [leads]);

  const stats = [
    {
      title: "Novos Leads Hoje",
      value: leads?.filter((l) => {
        const today = new Date().setHours(0, 0, 0, 0);
        const leadDate = new Date(l.createdAt!).setHours(0, 0, 0, 0);
        return leadDate === today;
      }).length || 0,
      change: `${leads?.length || 0} total`,
      trend: "up",
      icon: Users,
    },
    {
      title: "Visitas Agendadas",
      value: appointmentsData?.filter((item) => item.appointment.status === "scheduled").length || 0,
      change: `${appointmentsData?.length || 0} total`,
      trend: "up",
      icon: Calendar,
    },
    {
      title: "Taxa de Conversao",
      value: leads?.length
        ? `${Math.round(((leads.filter((l) => l.status === "converted").length) / leads.length) * 100)}%`
        : "0%",
      change: `${leads?.filter((l) => l.status === "converted").length || 0} convertidos`,
      trend: "up",
      icon: TrendingUp,
    },
    {
      title: "Total Imoveis",
      value: "-",
      change: "Ativos no catalogo",
      trend: "up",
      icon: Clock,
    },
  ];

  const recentLeads = leads?.slice(0, 5) || [];
  const upcomingAppointments = (appointmentsData || [])
    .filter((item) => new Date(item.appointment.scheduledAt) > new Date() && item.appointment.status === "scheduled")
    .sort(
      (a, b) =>
        new Date(a.appointment.scheduledAt).getTime() - new Date(b.appointment.scheduledAt).getTime()
    )
    .slice(0, 5);

  const sendReminder = (item: AppointmentWithDetails) => {
    const date = new Date(item.appointment.scheduledAt);
    const dateStr = date.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit" });
    const timeStr = date.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
    const address = item.appointment.propertyAddress || item.property?.location || "endereco a confirmar";
    const clientName = item.lead?.name || "Cliente";
    const leadPhone = item.lead?.phone?.replace(/\D/g, "") || "";
    const fullPhone = leadPhone.startsWith("351") ? leadPhone : `351${leadPhone}`;
    const targetPhone = leadPhone ? fullPhone : "351910603386";
    const msg = encodeURIComponent(
      `Ola ${clientName}! Lembrete da sua visita agendada:\n\nData: ${dateStr} as ${timeStr}\nLocal: ${address}\n\nConfirme a sua presenca respondendo a esta mensagem. Ate ja!\n\n- Central de Imoveis`
    );
    window.open(`https://wa.me/${targetPhone}?text=${msg}`, "_blank");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold" data-testid="heading-dashboard">Dashboard</h1>
        <p className="text-muted-foreground">
          Visao geral do seu desempenho
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {stat.title}
              </CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid={`stat-${stat.title.toLowerCase().replace(/\s+/g, '-')}`}>
                {leadsLoading || appointmentsLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  stat.value
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {stat.change}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Leads - Ultimos 7 dias
            </CardTitle>
          </CardHeader>
          <CardContent>
            {leadsLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <MiniBarChart data={leadsPerDay} label="leads-semana" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Visitas - Ultimos 7 dias
            </CardTitle>
          </CardHeader>
          <CardContent>
            {appointmentsLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <MiniBarChart data={appointmentsPerDay} label="visitas-semana" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Pipeline de Leads</CardTitle>
          </CardHeader>
          <CardContent>
            {leadsLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <div className="space-y-2">
                {leadsByStatus.map((s) => {
                  const total = leads?.length || 1;
                  const pct = Math.round((s.count / total) * 100);
                  return (
                    <div key={s.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">{s.label}</span>
                        <span className="font-medium">{s.count}</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full ${s.color} rounded-full transition-all`}
                          style={{ width: `${Math.max(pct, 2)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Leads Recentes</CardTitle>
          </CardHeader>
          <CardContent>
            {leadsLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : recentLeads.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                Nenhum lead ainda
              </div>
            ) : (
              <div className="space-y-3">
                {recentLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-md bg-muted/50 hover-elevate"
                    data-testid={`lead-${lead.id}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{lead.name}</div>
                      <div className="text-sm text-muted-foreground truncate">
                        {lead.phone}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`text-xs ${
                          lead.status === "new"
                            ? "bg-blue-500/10 text-blue-500"
                            : lead.status === "qualified"
                            ? "bg-green-500/10 text-green-500"
                            : lead.status === "contacted"
                            ? "bg-yellow-500/10 text-yellow-500"
                            : lead.status === "converted"
                            ? "bg-green-500/10 text-green-600"
                            : "bg-muted"
                        }`}
                      >
                        {lead.status === "new"
                          ? "Novo"
                          : lead.status === "qualified"
                          ? "Qualificado"
                          : lead.status === "contacted"
                          ? "Contactado"
                          : lead.status === "converted"
                          ? "Convertido"
                          : lead.status}
                      </Badge>
                      {lead.phone && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            const phone = lead.phone!.replace(/\D/g, "");
                            const full = phone.startsWith("351") ? phone : `351${phone}`;
                            const msg = encodeURIComponent(`Ola ${lead.name}! Sou da Central de Imoveis. Como posso ajudar?`);
                            window.open(`https://wa.me/${full}?text=${msg}`, "_blank");
                          }}
                          data-testid={`button-whatsapp-lead-${lead.id}`}
                        >
                          <SiWhatsapp className="h-4 w-4 text-green-600" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Proximas Visitas</CardTitle>
          </CardHeader>
          <CardContent>
            {appointmentsLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : upcomingAppointments.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                Nenhuma visita agendada
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingAppointments.map((item) => {
                  const scheduledDate = new Date(item.appointment.scheduledAt);
                  const now = new Date();
                  const hoursUntil = Math.round((scheduledDate.getTime() - now.getTime()) / (1000 * 60 * 60));
                  const isToday = scheduledDate.toDateString() === now.toDateString();
                  const isTomorrow = scheduledDate.toDateString() === new Date(now.getTime() + 86400000).toDateString();

                  return (
                    <div
                      key={item.appointment.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-md bg-muted/50 hover-elevate"
                      data-testid={`appointment-${item.appointment.id}`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">
                          {item.lead?.name || "Visita agendada"}
                        </div>
                        <div className="text-sm text-muted-foreground truncate">
                          {item.appointment.propertyAddress || item.property?.title || "Imovel"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {scheduledDate.toLocaleDateString("pt-PT", { day: "2-digit", month: "short" })}
                          {" as "}
                          {scheduledDate.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}
                        </div>
                        {(isToday || isTomorrow) && (
                          <Badge variant="outline" className="text-[10px] mt-1 bg-amber-500/10 text-amber-600">
                            {isToday ? "Hoje" : "Amanha"} - em {hoursUntil}h
                          </Badge>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5 shrink-0"
                        onClick={() => sendReminder(item)}
                        data-testid={`button-reminder-${item.appointment.id}`}
                      >
                        <SiWhatsapp className="h-3.5 w-3.5 text-green-600" />
                        Lembrar
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConversionFunnelWidget />
      <FollowUpWidget />
    </div>
  );
}

function ConversionFunnelWidget() {
  const { data: funnel, isLoading } = useQuery<any>({
    queryKey: ["/api/admin/conversion-funnel"],
  });

  if (isLoading) return <Card className="mt-6"><CardContent className="p-6"><Skeleton className="h-40" /></CardContent></Card>;
  if (!funnel) return null;

  const maxCount = Math.max(...(funnel.steps || []).map((s: any) => s.count), 1);

  return (
    <Card className="mt-6">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-primary" />
          Funil de Conversão (30 dias)
        </CardTitle>
        <Badge variant="outline">{funnel.conversionRate}% taxa geral</Badge>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {(funnel.steps || []).map((step: any, i: number) => (
            <div key={step.step}>
              <div className="flex items-center justify-between gap-3 mb-1">
                <span className="text-sm font-medium min-w-[140px]">{step.label}</span>
                <div className="flex-1 h-7 bg-muted rounded-md overflow-hidden relative">
                  <div
                    className="h-full bg-primary/80 rounded-md transition-all"
                    style={{ width: `${Math.max((step.count / maxCount) * 100, 2)}%` }}
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-medium">
                    {step.count}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground w-12 text-right">{step.percentage}%</span>
              </div>
              {i < (funnel.steps || []).length - 1 && step.dropoff > 0 && (
                <div className="flex items-center gap-1 ml-[152px] mb-1">
                  <ArrowDown className="h-3 w-3 text-red-400" />
                  <span className="text-[10px] text-red-400">-{step.dropoff}% abandono</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function FollowUpWidget() {
  const { toast } = useToast();
  const { data: followUps = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/follow-ups", "pending"],
    queryFn: () => fetch("/api/admin/follow-ups?status=pending").then(r => r.json()),
  });

  const { data: coldLeads = [] } = useQuery<any[]>({
    queryKey: ["/api/admin/cold-leads"],
    queryFn: () => fetch("/api/admin/cold-leads?hours=48").then(r => r.json()),
  });

  const executeMutation = useMutation({
    mutationFn: async (id: string) => apiRequest("POST", `/api/admin/follow-ups/${id}/execute`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/follow-ups"] });
      toast({ title: "Follow-up executado" });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: async (id: string) => apiRequest("POST", `/api/admin/follow-ups/${id}/dismiss`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/follow-ups"] });
    },
  });

  const totalPending = followUps.length + coldLeads.length;
  if (isLoading) return null;
  if (totalPending === 0) return null;

  return (
    <Card className="mt-6">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="flex items-center gap-2">
          <UserX className="h-5 w-5 text-amber-500" />
          Follow-up Automático
        </CardTitle>
        <Badge variant="outline" className="bg-amber-500/10 text-amber-600">
          {totalPending} pendentes
        </Badge>
      </CardHeader>
      <CardContent>
        {coldLeads.length > 0 && followUps.length === 0 && (
          <div className="text-sm text-muted-foreground mb-3">
            {coldLeads.length} lead(s) sem contacto há mais de 48h. O sistema irá gerar follow-ups automaticamente.
          </div>
        )}
        <div className="space-y-3">
          {followUps.slice(0, 5).map((fu: any) => (
            <div
              key={fu.id}
              className="flex items-center justify-between gap-3 p-3 rounded-md bg-muted/50"
              data-testid={`followup-${fu.id}`}
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{fu.message.substring(0, 80)}...</p>
                <p className="text-xs text-muted-foreground">
                  {fu.createdAt ? new Date(fu.createdAt).toLocaleDateString("pt-PT") : ""}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {fu.waLink && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1"
                    onClick={() => {
                      window.open(fu.waLink, "_blank");
                      executeMutation.mutate(fu.id);
                    }}
                    data-testid={`button-followup-send-${fu.id}`}
                  >
                    <SiWhatsapp className="h-3.5 w-3.5 text-green-600" />
                    Enviar
                  </Button>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => dismissMutation.mutate(fu.id)}
                  data-testid={`button-followup-dismiss-${fu.id}`}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
