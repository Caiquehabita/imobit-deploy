import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState } from "react";
import { Plus, Calendar as CalendarIcon, Clock, MapPin } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Appointment, Lead } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { pt } from "date-fns/locale";
import { format } from "date-fns";

export default function Appointments() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    new Date()
  );
  const [selectedTime, setSelectedTime] = useState("09:00");

  const { data: appointments, isLoading } = useQuery<Appointment[]>({
    queryKey: ["/api/appointments"],
  });

  const { data: leads } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const createAppointmentMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("POST", "/api/appointments", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      toast({
        title: "Agendamento criado!",
        description: "A visita foi agendada com sucesso.",
      });
      setDialogOpen(false);
    },
  });

  const updateAppointmentMutation = useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<Appointment>;
    }) => {
      return await apiRequest("PATCH", `/api/appointments/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({
        title: "Status atualizado!",
        description: "O agendamento foi atualizado.",
      });
    },
  });

  const handleCreateAppointment = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    if (!selectedDate) {
      toast({
        title: "Data obrigatória",
        description: "Selecione uma data para o agendamento.",
        variant: "destructive",
      });
      return;
    }

    const [hours, minutes] = selectedTime.split(":");
    const scheduledAt = new Date(selectedDate);
    scheduledAt.setHours(parseInt(hours), parseInt(minutes), 0, 0);

    createAppointmentMutation.mutate({
      leadId: formData.get("leadId") as string,
      consultantId: "current-user-id",
      scheduledAt: scheduledAt.toISOString(),
      duration: parseInt(formData.get("duration") as string) || 60,
      propertyAddress: formData.get("propertyAddress") as string,
      status: "scheduled",
      notes: formData.get("notes") as string,
    });
  };

  const availableLeads = leads?.filter((l) => l.status !== "converted") || [];

  const upcomingAppointments =
    appointments
      ?.filter((a) => new Date(a.scheduledAt) >= new Date())
      .sort(
        (a, b) =>
          new Date(a.scheduledAt).getTime() -
          new Date(b.scheduledAt).getTime()
      ) || [];

  const pastAppointments =
    appointments
      ?.filter((a) => new Date(a.scheduledAt) < new Date())
      .sort(
        (a, b) =>
          new Date(b.scheduledAt).getTime() -
          new Date(a.scheduledAt).getTime()
      ) || [];

  const timeSlots = [
    "08:00",
    "09:00",
    "10:00",
    "11:00",
    "12:00",
    "13:00",
    "14:00",
    "15:00",
    "16:00",
    "17:00",
    "18:00",
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Agendamentos</h1>
          <p className="text-muted-foreground">
            Gerencie suas visitas agendadas
          </p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-new-appointment">
              <Plus className="h-4 w-4 mr-2" />
              Nova Visita
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Agendar Visita</DialogTitle>
              <DialogDescription>
                Escolha data, horário e detalhes da visita
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateAppointment} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="leadId">Lead *</Label>
                  <Select name="leadId" required>
                    <SelectTrigger data-testid="select-appointment-lead">
                      <SelectValue placeholder="Selecione um lead" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableLeads.map((lead) => (
                        <SelectItem key={lead.id} value={lead.id}>
                          {lead.name} - {lead.phone}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="duration">Duração (minutos)</Label>
                  <Input
                    id="duration"
                    name="duration"
                    type="number"
                    defaultValue="60"
                    min="15"
                    step="15"
                    data-testid="input-appointment-duration"
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Data *</Label>
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    disabled={(date) => date < new Date()}
                    locale={pt}
                    className="rounded-md border"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Horário *</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {timeSlots.map((time) => (
                      <Button
                        key={time}
                        type="button"
                        variant={selectedTime === time ? "default" : "outline"}
                        onClick={() => setSelectedTime(time)}
                        className="justify-start"
                        data-testid={`button-time-${time}`}
                      >
                        <Clock className="h-4 w-4 mr-2" />
                        {time}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="propertyAddress">Endereço do Imóvel</Label>
                <Input
                  id="propertyAddress"
                  name="propertyAddress"
                  placeholder="Rua, número, bairro..."
                  data-testid="input-appointment-address"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Observações</Label>
                <Textarea
                  id="notes"
                  name="notes"
                  rows={3}
                  placeholder="Informações adicionais sobre a visita..."
                  data-testid="input-appointment-notes"
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={createAppointmentMutation.isPending}
                data-testid="button-save-appointment"
              >
                {createAppointmentMutation.isPending
                  ? "Agendando..."
                  : "Agendar Visita"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5" />
              Próximas Visitas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : upcomingAppointments.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                Nenhuma visita agendada
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingAppointments.map((appointment) => (
                  <Card
                    key={appointment.id}
                    className="p-4 hover-elevate"
                    data-testid={`appointment-card-${appointment.id}`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="font-medium mb-1">
                            Lead: #{appointment.leadId.substring(0, 8)}
                          </div>
                          {appointment.propertyAddress && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <MapPin className="h-3 w-3" />
                              <span className="truncate">
                                {appointment.propertyAddress}
                              </span>
                            </div>
                          )}
                        </div>
                        <Select
                          value={appointment.status}
                          onValueChange={(value) =>
                            updateAppointmentMutation.mutate({
                              id: appointment.id,
                              data: { status: value },
                            })
                          }
                        >
                          <SelectTrigger className="w-32" data-testid={`select-status-${appointment.id}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="scheduled">Agendado</SelectItem>
                            <SelectItem value="completed">Realizado</SelectItem>
                            <SelectItem value="cancelled">Cancelado</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <CalendarIcon className="h-3 w-3" />
                            {format(
                              new Date(appointment.scheduledAt),
                              "dd/MM/yyyy",
                              { locale: pt }
                            )}
                          </div>
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {format(new Date(appointment.scheduledAt), "HH:mm")}
                          </div>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {appointment.duration} min
                        </span>
                      </div>

                      {appointment.notes && (
                        <p className="text-sm text-muted-foreground">
                          {appointment.notes}
                        </p>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Histórico</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : pastAppointments.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                Nenhum histórico
              </div>
            ) : (
              <div className="space-y-3">
                {pastAppointments.slice(0, 10).map((appointment) => (
                  <Card
                    key={appointment.id}
                    className="p-4 opacity-75"
                    data-testid={`past-appointment-${appointment.id}`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="font-medium mb-1">
                            Lead: #{appointment.leadId.substring(0, 8)}
                          </div>
                          {appointment.propertyAddress && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <MapPin className="h-3 w-3" />
                              <span className="truncate">
                                {appointment.propertyAddress}
                              </span>
                            </div>
                          )}
                        </div>
                        <span
                          className={`text-xs px-2 py-1 rounded ${
                            appointment.status === "completed"
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {appointment.status === "completed"
                            ? "Realizado"
                            : "Cancelado"}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <CalendarIcon className="h-3 w-3" />
                          {format(
                            new Date(appointment.scheduledAt),
                            "dd/MM/yyyy"
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {format(new Date(appointment.scheduledAt), "HH:mm")}
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
