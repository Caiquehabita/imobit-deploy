import { useQuery, useMutation } from "@tanstack/react-query";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";
import { LogOut, Calendar, Phone, Mail, MapPin, Home, CheckCircle, XCircle, Clock, Briefcase } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AppointmentWithDetails {
  appointment: {
    id: string;
    leadId: string;
    propertyId: string;
    consultantId: string;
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
    phone: string;
    propertyInterest: string | null;
    source: string;
    status: string;
  } | null;
  property: {
    id: string;
    title: string;
    location: string;
    city: string;
    price: number;
    bedrooms: number;
    bathrooms: number;
    area: number;
  } | null;
}

export default function AdminAppointments() {
  const { admin, logout, isAuthenticated, isLoading } = useAdminAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: appointmentsData, isLoading: isLoadingAppointments } = useQuery<AppointmentWithDetails[]>({
    queryKey: ["/api/admin/appointments"],
    enabled: isAuthenticated,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return await apiRequest("PATCH", `/api/admin/appointments/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/appointments"] });
      toast({
        title: "Status atualizado!",
        description: "O status da visita foi atualizado com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro ao atualizar",
        description: "Não foi possível atualizar o status.",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/admin/login");
    }
  }, [isLoading, isAuthenticated, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const filteredAppointments = appointmentsData?.filter(item => {
    if (statusFilter === "all") return true;
    return item.appointment.status === statusFilter;
  }) || [];

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat("pt-PT", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(date);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(price);
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
      scheduled: { label: "Agendada", variant: "default" },
      confirmed: { label: "Confirmada", variant: "secondary" },
      completed: { label: "Concluída", variant: "outline" },
      cancelled: { label: "Cancelada", variant: "destructive" },
    };

    const config = statusMap[status] || { label: status, variant: "outline" };
    return (
      <Badge variant={config.variant} data-testid={`badge-status-${status}`}>
        {config.label}
      </Badge>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Painel Admin</h1>
            <p className="text-sm text-muted-foreground">{admin?.email}</p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setLocation("/crm")}
              data-testid="button-crm"
            >
              <Briefcase className="h-4 w-4 mr-2" />
              CRM
            </Button>
            <Button
              variant="outline"
              onClick={() => setLocation("/admin/properties")}
              data-testid="button-properties"
            >
              <Home className="h-4 w-4 mr-2" />
              Imóveis
            </Button>
            <Button
              variant="outline"
              onClick={() => logout()}
              data-testid="button-logout"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-3xl font-bold">Visitas Agendadas & Leads</h2>
        </div>

        <div className="mb-6">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[200px]" data-testid="select-status-filter">
              <SelectValue placeholder="Filtrar por status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="scheduled">Agendadas</SelectItem>
              <SelectItem value="confirmed">Confirmadas</SelectItem>
              <SelectItem value="completed">Concluídas</SelectItem>
              <SelectItem value="cancelled">Canceladas</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoadingAppointments ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Carregando visitas...</p>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Calendar className="w-16 h-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">Nenhuma visita agendada</h3>
              <p className="text-muted-foreground text-center max-w-md">
                {statusFilter !== "all" 
                  ? "Não há visitas com este status."
                  : "Quando alguém agendar uma visita, ela aparecerá aqui."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {filteredAppointments.map((item) => (
              <Card key={item.appointment.id} data-testid={`appointment-card-${item.appointment.id}`}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">
                          {formatDate(item.appointment.scheduledAt)}
                        </span>
                        {getStatusBadge(item.appointment.status)}
                      </div>
                      <CardTitle className="text-xl">
                        {item.lead?.name || "Lead não encontrado"}
                      </CardTitle>
                    </div>
                    <Select
                      value={item.appointment.status}
                      onValueChange={(value) =>
                        updateStatusMutation.mutate({
                          id: item.appointment.id,
                          status: value,
                        })
                      }
                    >
                      <SelectTrigger className="w-[160px]" data-testid={`select-status-${item.appointment.id}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="scheduled">Agendada</SelectItem>
                        <SelectItem value="confirmed">Confirmada</SelectItem>
                        <SelectItem value="completed">Concluída</SelectItem>
                        <SelectItem value="cancelled">Cancelada</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="font-semibold mb-3 text-sm text-muted-foreground">
                        Informações do Lead
                      </h4>
                      <div className="space-y-2">
                        {item.lead && item.lead.phone && (
                          <div className="flex items-center gap-2 text-sm">
                            <Phone className="h-4 w-4 text-muted-foreground" />
                            <span data-testid={`lead-phone-${item.appointment.id}`}>
                              {item.lead.phone}
                            </span>
                          </div>
                        )}
                        {item.lead && item.lead.email && (
                          <div className="flex items-center gap-2 text-sm">
                            <Mail className="h-4 w-4 text-muted-foreground" />
                            <span data-testid={`lead-email-${item.appointment.id}`}>
                              {item.lead.email}
                            </span>
                          </div>
                        )}
                        {item.lead && (
                          <div className="flex items-center gap-2 text-sm">
                            <Badge variant="outline">
                              Origem: {item.lead.source || "N/A"}
                            </Badge>
                            <Badge variant="outline">
                              Lead: {item.lead.status || "N/A"}
                            </Badge>
                          </div>
                        )}
                      </div>
                    </div>

                    {item.property && (
                      <div>
                        <h4 className="font-semibold mb-3 text-sm text-muted-foreground">
                          Imóvel de Interesse
                        </h4>
                        <div className="space-y-2">
                          <p className="font-medium" data-testid={`property-title-${item.appointment.id}`}>
                            {item.property.title}
                          </p>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <MapPin className="h-4 w-4" />
                            <span>{item.property.location}, {item.property.city}</span>
                          </div>
                          <div className="flex items-center gap-3 text-sm">
                            <span className="font-semibold text-primary">
                              {formatPrice(item.property?.price || 0)}
                            </span>
                            <span className="text-muted-foreground">
                              {item.property?.bedrooms || 0} quartos • {item.property?.bathrooms || 0} WC • {item.property?.area || 0}m²
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {item.appointment.notes && (
                    <div className="mt-4 pt-4 border-t">
                      <h4 className="font-semibold mb-2 text-sm text-muted-foreground">
                        Observações
                      </h4>
                      <p className="text-sm" data-testid={`notes-${item.appointment.id}`}>
                        {item.appointment.notes}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
