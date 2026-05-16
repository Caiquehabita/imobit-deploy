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
import { Textarea } from "@/components/ui/textarea";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState } from "react";
import { Plus, Search, Phone, Mail, Calendar as CalendarIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Lead, InsertLead } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";

export default function Leads() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  const { data: leads, isLoading } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const createLeadMutation = useMutation({
    mutationFn: async (data: InsertLead) => {
      return await apiRequest("POST", "/api/leads", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      toast({
        title: "Lead criado!",
        description: "O lead foi adicionado com sucesso.",
      });
      setDialogOpen(false);
    },
  });

  const updateLeadMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Lead> }) => {
      return await apiRequest("PATCH", `/api/leads/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      toast({
        title: "Lead atualizado!",
        description: "As alterações foram salvas.",
      });
      setSelectedLead(null);
    },
  });

  const handleCreateLead = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createLeadMutation.mutate({
      name: formData.get("name") as string,
      email: formData.get("email") as string,
      phone: formData.get("phone") as string,
      propertyInterest: formData.get("propertyInterest") as string,
      source: formData.get("source") as string,
      status: "new",
    });
  };

  const handleUpdateStatus = (id: string, status: string) => {
    updateLeadMutation.mutate({ id, data: { status } });
  };

  const filteredLeads =
    leads?.filter((lead) => {
      const matchesSearch =
        lead.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        lead.phone.includes(searchTerm) ||
        (lead.email && lead.email.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesStatus = statusFilter === "all" || lead.status === statusFilter;
      return matchesSearch && matchesStatus;
    }) || [];

  const groupedLeads = {
    new: filteredLeads.filter((l) => l.status === "new"),
    qualified: filteredLeads.filter((l) => l.status === "qualified"),
    scheduled: filteredLeads.filter((l) => l.status === "scheduled"),
    converted: filteredLeads.filter((l) => l.status === "converted"),
  };

  const columns = [
    { id: "new", title: "Novo", status: "new" },
    { id: "qualified", title: "Qualificado", status: "qualified" },
    { id: "scheduled", title: "Agendado", status: "scheduled" },
    { id: "converted", title: "Convertido", status: "converted" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Leads</h1>
          <p className="text-muted-foreground">
            Gerencie e acompanhe todos os seus leads
          </p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-new-lead">
              <Plus className="h-4 w-4 mr-2" />
              Novo Lead
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Novo Lead</DialogTitle>
              <DialogDescription>
                Adicione as informações do novo lead
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateLead} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome Completo *</Label>
                <Input
                  id="name"
                  name="name"
                  required
                  data-testid="input-lead-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone *</Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  required
                  data-testid="input-lead-phone"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  data-testid="input-lead-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="propertyInterest">Interesse em Imóvel</Label>
                <Textarea
                  id="propertyInterest"
                  name="propertyInterest"
                  rows={3}
                  data-testid="input-lead-interest"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="source">Origem</Label>
                <Select name="source" defaultValue="website">
                  <SelectTrigger data-testid="select-lead-source">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="website">Website</SelectItem>
                    <SelectItem value="facebook">Facebook</SelectItem>
                    <SelectItem value="instagram">Instagram</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="referral">Indicação</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={createLeadMutation.isPending}
                data-testid="button-save-lead"
              >
                {createLeadMutation.isPending ? "Salvando..." : "Criar Lead"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, telefone ou email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
              data-testid="input-search-leads"
            />
          </div>
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-filter-status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="new">Novo</SelectItem>
            <SelectItem value="qualified">Qualificado</SelectItem>
            <SelectItem value="scheduled">Agendado</SelectItem>
            <SelectItem value="converted">Convertido</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {columns.map((column) => (
          <Card key={column.id} className="flex flex-col">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center justify-between">
                <span>{column.title}</span>
                <span className="text-sm font-normal text-muted-foreground">
                  {groupedLeads[column.id as keyof typeof groupedLeads].length}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 space-y-2">
              {isLoading ? (
                [...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-32 w-full" />
                ))
              ) : groupedLeads[column.id as keyof typeof groupedLeads].length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  Nenhum lead
                </div>
              ) : (
                groupedLeads[column.id as keyof typeof groupedLeads].map((lead) => (
                  <Card
                    key={lead.id}
                    className="p-3 hover-elevate cursor-pointer"
                    onClick={() => setSelectedLead(lead)}
                    data-testid={`lead-card-${lead.id}`}
                  >
                    <div className="space-y-2">
                      <div className="font-medium truncate">{lead.name}</div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Phone className="h-3 w-3" />
                        <span className="truncate">{lead.phone}</span>
                      </div>
                      {lead.email && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Mail className="h-3 w-3" />
                          <span className="truncate">{lead.email}</span>
                        </div>
                      )}
                      <div className="pt-2 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {lead.source}
                        </span>
                        <span className="text-muted-foreground">
                          {new Date(lead.createdAt!).toLocaleDateString("pt-BR")}
                        </span>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {selectedLead && (
        <Dialog open={!!selectedLead} onOpenChange={() => setSelectedLead(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{selectedLead.name}</DialogTitle>
              <DialogDescription>Detalhes do lead</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Telefone</Label>
                <div className="text-sm">{selectedLead.phone}</div>
              </div>
              {selectedLead.email && (
                <div className="space-y-2">
                  <Label>Email</Label>
                  <div className="text-sm">{selectedLead.email}</div>
                </div>
              )}
              {selectedLead.propertyInterest && (
                <div className="space-y-2">
                  <Label>Interesse</Label>
                  <div className="text-sm">{selectedLead.propertyInterest}</div>
                </div>
              )}
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={selectedLead.status}
                  onValueChange={(value) =>
                    handleUpdateStatus(selectedLead.id, value)
                  }
                >
                  <SelectTrigger data-testid="select-update-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">Novo</SelectItem>
                    <SelectItem value="qualified">Qualificado</SelectItem>
                    <SelectItem value="scheduled">Agendado</SelectItem>
                    <SelectItem value="converted">Convertido</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Origem</Label>
                <div className="text-sm capitalize">{selectedLead.source}</div>
              </div>
              <div className="space-y-2">
                <Label>Criado em</Label>
                <div className="text-sm">
                  {new Date(selectedLead.createdAt!).toLocaleString("pt-BR")}
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
