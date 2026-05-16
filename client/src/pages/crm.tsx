import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Users, TrendingUp, UserCheck, UserX, Phone, Mail, Calendar, Save, StickyNote } from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Lead, Appointment } from "@shared/schema";
import { useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

const statusColors = {
  new: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  contacted: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
  qualified: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  converted: "bg-green-500/10 text-green-500 border-green-500/20",
  lost: "bg-red-500/10 text-red-500 border-red-500/20",
};

const statusLabels: Record<string, string> = {
  new: "Novo",
  contacted: "Contactado",
  qualified: "Qualificado",
  converted: "Convertido",
  lost: "Perdido",
};

const sourceLabels: Record<string, string> = {
  website: "Site",
  facebook: "Facebook",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
};

function LeadStatusSelect({ lead, onUpdate }: { lead: Lead; onUpdate: (id: string, data: Partial<Lead>) => void }) {
  return (
    <Select
      value={lead.status}
      onValueChange={(value) => onUpdate(lead.id, { status: value })}
    >
      <SelectTrigger
        className={`h-7 text-xs w-[120px] ${statusColors[lead.status as keyof typeof statusColors] || ""}`}
        data-testid={`select-lead-status-${lead.id}`}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="new">Novo</SelectItem>
        <SelectItem value="contacted">Contactado</SelectItem>
        <SelectItem value="qualified">Qualificado</SelectItem>
        <SelectItem value="converted">Convertido</SelectItem>
        <SelectItem value="lost">Perdido</SelectItem>
      </SelectContent>
    </Select>
  );
}

function LeadNotes({ lead, onUpdate }: { lead: Lead; onUpdate: (id: string, data: Partial<Lead>) => void }) {
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState(lead.notes || "");

  const save = () => {
    onUpdate(lead.id, { notes });
    setEditing(false);
  };

  if (!editing) {
    return (
      <button
        onClick={() => setEditing(true)}
        className="flex items-start gap-1.5 text-left w-full group"
        data-testid={`button-edit-notes-${lead.id}`}
      >
        <StickyNote className="h-3 w-3 mt-0.5 text-muted-foreground shrink-0" />
        <span className="text-xs text-muted-foreground italic truncate">
          {lead.notes || "Adicionar notas..."}
        </span>
      </button>
    );
  }

  return (
    <div className="flex gap-1.5 items-end w-full">
      <Textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Ex: Quer T2 ate 150k, ligar amanha..."
        className="min-h-[60px] text-xs resize-none flex-1"
        autoFocus
        onKeyDown={(e) => { if (e.key === "Enter" && e.ctrlKey) save(); }}
        data-testid={`textarea-notes-${lead.id}`}
      />
      <Button size="icon" variant="ghost" onClick={save} data-testid={`button-save-notes-${lead.id}`}>
        <Save className="h-4 w-4" />
      </Button>
    </div>
  );
}

function WhatsAppButton({ phone, name }: { phone: string; name: string }) {
  const cleanPhone = phone.replace(/\D/g, "");
  const fullPhone = cleanPhone.startsWith("351") ? cleanPhone : `351${cleanPhone}`;
  const msg = encodeURIComponent(`Ola ${name}! Sou da Central de Imoveis. Estou a contacta-lo sobre o seu interesse em imoveis na Margem Sul. Como posso ajudar?`);

  return (
    <Button
      size="icon"
      variant="ghost"
      className="shrink-0"
      onClick={() => window.open(`https://wa.me/${fullPhone}?text=${msg}`, "_blank")}
      data-testid={`button-whatsapp-lead-${cleanPhone}`}
    >
      <SiWhatsapp className="h-4 w-4 text-green-600" />
    </Button>
  );
}

export default function CRM() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");

  const { data: leads, isLoading: leadsLoading } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const { data: appointments } = useQuery<Appointment[]>({
    queryKey: ["/api/appointments"],
  });

  const updateLeadMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Lead> }) => {
      await apiRequest("PATCH", `/api/leads/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      toast({ title: "Lead atualizado" });
    },
    onError: () => {
      toast({ title: "Erro ao atualizar lead", variant: "destructive" });
    },
  });

  const handleUpdateLead = (id: string, data: Partial<Lead>) => {
    updateLeadMutation.mutate({ id, data });
  };

  const filteredLeads = leads?.filter((lead) => {
    const matchesSearch = 
      lead.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      lead.phone?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || lead.status === statusFilter;
    const matchesSource = sourceFilter === "all" || lead.source === sourceFilter;
    
    return matchesSearch && matchesStatus && matchesSource;
  }) || [];

  const leadsByStatus = {
    new: filteredLeads.filter((l) => l.status === "new"),
    contacted: filteredLeads.filter((l) => l.status === "contacted"),
    qualified: filteredLeads.filter((l) => l.status === "qualified"),
    converted: filteredLeads.filter((l) => l.status === "converted"),
    lost: filteredLeads.filter((l) => l.status === "lost"),
  };

  const stats = [
    {
      title: "Total de Leads",
      value: leads?.length || 0,
      icon: Users,
      color: "text-blue-500",
    },
    {
      title: "Taxa de Conversao",
      value: leads?.length 
        ? `${Math.round((leadsByStatus.converted.length / leads.length) * 100)}%`
        : "0%",
      icon: TrendingUp,
      color: "text-green-500",
    },
    {
      title: "Qualificados",
      value: leadsByStatus.qualified.length,
      icon: UserCheck,
      color: "text-purple-500",
    },
    {
      title: "Perdidos",
      value: leadsByStatus.lost.length,
      icon: UserX,
      color: "text-red-500",
    },
  ];

  const recentActivity = [
    ...filteredLeads.slice(0, 5).map((lead) => ({
      id: lead.id,
      type: "lead",
      title: `Novo lead: ${lead.name}`,
      description: `Origem: ${sourceLabels[lead.source as keyof typeof sourceLabels] || lead.source}`,
      time: lead.createdAt || new Date(),
      icon: Users,
    })),
    ...(appointments?.slice(0, 3).map((apt) => ({
      id: apt.id,
      type: "appointment",
      title: "Visita agendada",
      description: apt.propertyAddress || "Local nao definido",
      time: apt.scheduledAt,
      icon: Calendar,
    })) || []),
  ]
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold" data-testid="heading-crm">CRM</h1>
        <p className="text-muted-foreground">
          Gestao completa de leads e pipeline de vendas
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {stat.title}
              </CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid={`stat-${stat.title.toLowerCase().replace(/\s+/g, '-')}`}>
                {leadsLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  stat.value
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-4">
        <Input
          placeholder="Buscar por nome, email ou telefone..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm"
          data-testid="input-search-leads"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]" data-testid="select-status-filter">
            <SelectValue placeholder="Filtrar por status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            <SelectItem value="new">Novos</SelectItem>
            <SelectItem value="contacted">Contactados</SelectItem>
            <SelectItem value="qualified">Qualificados</SelectItem>
            <SelectItem value="converted">Convertidos</SelectItem>
            <SelectItem value="lost">Perdidos</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="w-[180px]" data-testid="select-source-filter">
            <SelectValue placeholder="Filtrar por origem" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as origens</SelectItem>
            <SelectItem value="website">Site</SelectItem>
            <SelectItem value="facebook">Facebook</SelectItem>
            <SelectItem value="instagram">Instagram</SelectItem>
            <SelectItem value="whatsapp">WhatsApp</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Pipeline de Vendas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-5">
              {Object.entries(leadsByStatus).map(([status, statusLeads]) => (
                <div key={status} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium">
                      {statusLabels[status] || status}
                    </h3>
                    <Badge variant="secondary" className="text-xs">
                      {statusLeads.length}
                    </Badge>
                  </div>
                  <div className="space-y-2 max-h-[400px] overflow-y-auto">
                    {statusLeads.length === 0 ? (
                      <div className="p-3 rounded-md border border-dashed text-center text-xs text-muted-foreground">
                        Nenhum lead
                      </div>
                    ) : (
                      statusLeads.map((lead) => (
                        <Card 
                          key={lead.id} 
                          className="hover-elevate"
                          data-testid={`lead-card-${lead.id}`}
                        >
                          <CardContent className="p-3">
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-1">
                                <p className="text-sm font-medium leading-none truncate">
                                  {lead.name}
                                </p>
                                {lead.phone && (
                                  <WhatsAppButton phone={lead.phone} name={lead.name} />
                                )}
                              </div>
                              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Phone className="h-3 w-3" />
                                <span className="truncate">{lead.phone || "N/A"}</span>
                              </div>
                              <LeadStatusSelect lead={lead} onUpdate={handleUpdateLead} />
                              <LeadNotes lead={lead} onUpdate={handleUpdateLead} />
                            </div>
                          </CardContent>
                        </Card>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Atividade Recente</CardTitle>
          </CardHeader>
          <CardContent>
            {leadsLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : recentActivity.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Nenhuma atividade recente
              </div>
            ) : (
              <div className="space-y-3">
                {recentActivity.map((activity) => (
                  <div
                    key={`${activity.type}-${activity.id}`}
                    className="flex items-start gap-3 p-3 rounded-md bg-muted/50"
                    data-testid={`activity-${activity.type}-${activity.id}`}
                  >
                    <div className="rounded-full bg-primary/10 p-2">
                      <activity.icon className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex-1 space-y-1 min-w-0">
                      <p className="text-sm font-medium leading-none">
                        {activity.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {activity.description}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(activity.time ? new Date(activity.time) : new Date(), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Lista de Leads</CardTitle>
        </CardHeader>
        <CardContent>
          {leadsLoading ? (
            <div className="space-y-3">
              {[...Array(8)].map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : filteredLeads.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Nenhum lead encontrado
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="flex flex-wrap items-start justify-between gap-4 p-4 rounded-md border hover-elevate"
                  data-testid={`lead-row-${lead.id}`}
                >
                  <div className="flex-1 min-w-[200px] space-y-1.5">
                    <p className="font-medium">{lead.name}</p>
                    <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                      {lead.email && (
                        <div className="flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          <span>{lead.email}</span>
                        </div>
                      )}
                      {lead.phone && (
                        <div className="flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          <span>{lead.phone}</span>
                        </div>
                      )}
                    </div>
                    <LeadNotes lead={lead} onUpdate={handleUpdateLead} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <LeadStatusSelect lead={lead} onUpdate={handleUpdateLead} />
                    <Badge variant="secondary">
                      {sourceLabels[lead.source as keyof typeof sourceLabels] || lead.source}
                    </Badge>
                    {lead.phone && (
                      <WhatsAppButton phone={lead.phone} name={lead.name} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
