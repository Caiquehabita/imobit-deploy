import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  ArrowLeft, Globe, Plus, Building2, TrendingUp, Users,
  DollarSign, MapPin, Phone, Mail, Pencil, Trash2, CheckCircle2, Key, ExternalLink,
  Trophy, FileText, Loader2,
} from "lucide-react";
import type { Franchise } from "@shared/schema";

interface FranchiseMetrics {
  franchise: Franchise;
  totalProperties: number;
  availableProperties: number;
  totalLeads: number;
  monthlyRevenue: number;
}

function FranchiseForm({
  initial,
  onClose,
}: {
  initial?: Partial<Franchise>;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: initial?.name || "",
    slug: initial?.slug || "",
    country: initial?.country || "",
    currency: initial?.currency || "EUR",
    currencySymbol: initial?.currencySymbol || "€",
    countryCode: initial?.countryCode || "",
    phone: initial?.phone || "",
    taxLabel: initial?.taxLabel || "IMT",
    taxRate: String(initial?.taxRate ?? 0.06),
    exchangeRateToEur: String(initial?.exchangeRateToEur ?? 1.0),
    franchiseeEmail: initial?.franchiseeEmail || "",
    monthlyFee: String(initial?.monthlyFee ?? 0),
    commissionRate: String(initial?.commissionRate ?? 0.05),
    brandColor: initial?.brandColor || "#16a34a",
    active: initial?.active ?? true,
  });

  const isEdit = !!initial?.id;

  const mutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const payload = {
        ...data,
        taxRate: parseFloat(data.taxRate),
        exchangeRateToEur: parseFloat(data.exchangeRateToEur),
        monthlyFee: parseInt(data.monthlyFee),
        commissionRate: parseFloat(data.commissionRate),
      };
      if (isEdit) {
        return apiRequest("PUT", `/api/franchises/${initial!.id}`, payload);
      }
      return apiRequest("POST", "/api/franchises", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/franchises"] });
      toast({ title: isEdit ? "Franquia atualizada" : "Franquia criada", description: form.name });
      onClose();
    },
    onError: () => {
      toast({ title: "Erro", description: "Não foi possível guardar a franquia.", variant: "destructive" });
    },
  });

  const f = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [key]: e.target.value }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 space-y-1">
          <Label>Nome da Franquia</Label>
          <Input value={form.name} onChange={f("name")} placeholder="Imobit Brasil" data-testid="input-franchise-name" />
        </div>
        <div className="space-y-1">
          <Label>Slug (URL)</Label>
          <Input value={form.slug} onChange={f("slug")} placeholder="br" data-testid="input-franchise-slug" />
        </div>
        <div className="space-y-1">
          <Label>País</Label>
          <Input value={form.country} onChange={f("country")} placeholder="Brasil" data-testid="input-franchise-country" />
        </div>
        <div className="space-y-1">
          <Label>Código do País</Label>
          <Input value={form.countryCode} onChange={f("countryCode")} placeholder="BR" data-testid="input-franchise-code" />
        </div>
        <div className="space-y-1">
          <Label>Moeda</Label>
          <Input value={form.currency} onChange={f("currency")} placeholder="BRL" data-testid="input-franchise-currency" />
        </div>
        <div className="space-y-1">
          <Label>Símbolo da Moeda</Label>
          <Input value={form.currencySymbol} onChange={f("currencySymbol")} placeholder="R$" data-testid="input-franchise-symbol" />
        </div>
        <div className="space-y-1">
          <Label>Taxa câmbio para EUR</Label>
          <Input value={form.exchangeRateToEur} onChange={f("exchangeRateToEur")} placeholder="0.185" data-testid="input-franchise-exchange" />
        </div>
        <div className="space-y-1">
          <Label>Imposto (ex: ITBI)</Label>
          <Input value={form.taxLabel} onChange={f("taxLabel")} placeholder="ITBI" data-testid="input-franchise-tax-label" />
        </div>
        <div className="space-y-1">
          <Label>Taxa Imposto (%)</Label>
          <Input value={form.taxRate} onChange={f("taxRate")} placeholder="0.03" data-testid="input-franchise-tax-rate" />
        </div>
        <div className="space-y-1">
          <Label>Comissão (%)</Label>
          <Input value={form.commissionRate} onChange={f("commissionRate")} placeholder="0.04" data-testid="input-franchise-commission" />
        </div>
        <div className="space-y-1">
          <Label>Fee Mensal (cêntimos)</Label>
          <Input value={form.monthlyFee} onChange={f("monthlyFee")} placeholder="49900" data-testid="input-franchise-fee" />
        </div>
        <div className="space-y-1">
          <Label>Cor da Marca</Label>
          <Input type="color" value={form.brandColor} onChange={f("brandColor")} data-testid="input-franchise-color" />
        </div>
        <div className="space-y-1">
          <Label>Telefone (Caique)</Label>
          <Input value={form.phone} onChange={f("phone")} placeholder="5511999999999" data-testid="input-franchise-phone" />
        </div>
        <div className="col-span-2 space-y-1">
          <Label>Email do Franqueado</Label>
          <Input value={form.franchiseeEmail} onChange={f("franchiseeEmail")} placeholder="franquia@imobit.pt" data-testid="input-franchise-email" />
        </div>
      </div>
      <div className="flex gap-2 justify-end pt-2">
        <Button variant="outline" onClick={onClose} data-testid="button-cancel-franchise">Cancelar</Button>
        <Button
          onClick={() => mutation.mutate(form)}
          disabled={mutation.isPending}
          data-testid="button-save-franchise"
        >
          {mutation.isPending ? "A guardar..." : isEdit ? "Atualizar" : "Criar Franquia"}
        </Button>
      </div>
    </div>
  );
}

export default function AdminFranquias() {
  const { toast } = useToast();
  const [editFranchise, setEditFranchise] = useState<Franchise | null>(null);
  const [credFranchise, setCredFranchise] = useState<Franchise | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [sendingReport, setSendingReport] = useState<string | null>(null);

  const { data: franchises = [], isLoading } = useQuery<Franchise[]>({
    queryKey: ["/api/franchises"],
  });

  const { data: allProperties = [] } = useQuery<any[]>({
    queryKey: ["/api/properties"],
  });

  const { data: allLeads = [] } = useQuery<any[]>({
    queryKey: ["/api/leads"],
  });

  const { data: ranking = [] } = useQuery<any[]>({
    queryKey: ["/api/admin/franchises/ranking"],
    enabled: franchises.length > 0,
  });

  const sendMonthlyReport = async (f: Franchise) => {
    setSendingReport(f.id);
    try {
      const data = await apiRequest("GET", `/api/admin/franchises/${f.id}/monthly-report`);
      window.open(data.waLink, "_blank");
      toast({ title: "Relatório pronto", description: `Abre no WhatsApp para enviar a ${f.name}` });
    } catch {
      toast({ title: "Erro ao gerar relatório", variant: "destructive" });
    } finally {
      setSendingReport(null);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/franchises/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/franchises"] });
      toast({ title: "Franquia eliminada" });
    },
  });

  const credMutation = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      apiRequest("POST", `/api/admin/franchises/${id}/credentials`, { password }),
    onSuccess: () => {
      toast({ title: "Acesso definido", description: `O franqueado pode agora entrar em /franqueado/login` });
      setCredFranchise(null);
      setNewPassword("");
    },
    onError: () => {
      toast({ title: "Erro ao definir acesso", variant: "destructive" });
    },
  });

  const totalMonthlyRevenue = franchises
    .filter(f => !f.isHeadquarters && f.active)
    .reduce((sum, f) => sum + (f.monthlyFee || 0), 0);

  const EUR_TO_BRL = franchises.find(f => f.slug === "br")
    ? (1 / (franchises.find(f => f.slug === "br")!.exchangeRateToEur))
    : 5.41;

  const getPropertyCount = (f: Franchise) => allProperties.filter((p: any) => p.franchiseId === f.id).length;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Link href="/admin/properties">
              <Button variant="ghost" size="icon" data-testid="button-back-admin">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <Globe className="h-5 w-5 text-primary" />
            <h1 className="font-bold text-lg">Rede de Franquias</h1>
            <Badge variant="secondary">{franchises.length} franquias</Badge>
          </div>
          <div className="flex gap-2">
            <Link href="/rede">
              <Button variant="outline" size="sm" data-testid="button-view-rede">
                Ver Marketplace
              </Button>
            </Link>
            <Dialog open={showNew} onOpenChange={setShowNew}>
              <DialogTrigger asChild>
                <Button size="sm" data-testid="button-new-franchise">
                  <Plus className="h-4 w-4 mr-1" /> Nova Franquia
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Nova Franquia Imobit</DialogTitle>
                </DialogHeader>
                <FranchiseForm onClose={() => setShowNew(false)} />
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <Globe className="h-4 w-4" /> Franquias Ativas
              </div>
              <div className="text-2xl font-bold" data-testid="metric-total-franchises">{franchises.filter(f => f.active).length}</div>
              <div className="text-xs text-muted-foreground">{franchises.length} total</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <Building2 className="h-4 w-4" /> Total Imóveis
              </div>
              <div className="text-2xl font-bold" data-testid="metric-total-properties">{allProperties.length}</div>
              <div className="text-xs text-muted-foreground">em toda a rede</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <Users className="h-4 w-4" /> Total Leads
              </div>
              <div className="text-2xl font-bold" data-testid="metric-total-leads">{allLeads.length}</div>
              <div className="text-xs text-muted-foreground">todos os países</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
                <DollarSign className="h-4 w-4" /> Receita Mensal
              </div>
              <div className="text-2xl font-bold text-primary" data-testid="metric-monthly-revenue">
                €{(totalMonthlyRevenue / 100).toLocaleString("pt-PT", { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs text-muted-foreground">fees de franquia</div>
            </CardContent>
          </Card>
        </div>

        {ranking.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Trophy className="h-4 w-4 text-primary" /> Ranking da Rede
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {ranking.map((entry: any, index: number) => {
                const medal = index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : `${index + 1}º`;
                const flag = entry.franchise.countryCode === "PT" ? "🇵🇹" : "🇧🇷";
                const barWidth = ranking[0].totalProperties > 0
                  ? Math.round((entry.totalProperties / ranking[0].totalProperties) * 100)
                  : 0;
                return (
                  <div key={entry.franchise.id} className="space-y-1" data-testid={`ranking-row-${entry.franchise.slug}`}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 font-medium">
                        <span>{medal}</span>
                        <span>{flag}</span>
                        <span>{entry.franchise.name}</span>
                      </span>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Building2 className="h-3 w-3" /> {entry.totalProperties}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" /> {entry.totalLeads}
                        </span>
                        <Badge variant="secondary" className="text-xs">{entry.sold} vendidos</Badge>
                      </div>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="col-span-full md:col-span-1">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Taxa de Câmbio</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2"><span>🇵🇹</span> EUR</span>
                <span className="font-semibold">1.00 €</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2"><span>🇧🇷</span> BRL</span>
                <span className="font-semibold text-primary">R$ {EUR_TO_BRL.toFixed(2)}</span>
              </div>
              <p className="text-xs text-muted-foreground">Taxa configurada. Para atualizar, edita a franquia Brasil.</p>
            </CardContent>
          </Card>

          <Card className="col-span-full md:col-span-1">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Impostos por País</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {franchises.map(f => (
                <div key={f.id} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span>{f.countryCode === "PT" ? "🇵🇹" : "🇧🇷"}</span>
                    <span>{f.taxLabel}</span>
                  </span>
                  <Badge variant="secondary">{(f.taxRate * 100).toFixed(1)}%</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <h2 className="font-semibold text-lg">Franquias da Rede</h2>
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2].map(i => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-6 h-40" />
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {franchises.map(f => (
                <Card key={f.id} data-testid={`card-franchise-admin-${f.slug}`}>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{f.countryCode === "PT" ? "🇵🇹" : "🇧🇷"}</span>
                        <div>
                          <div className="font-bold">{f.name}</div>
                          <div className="text-xs text-muted-foreground">{f.country} · /{f.slug}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {f.isHeadquarters && <Badge variant="default" className="text-xs">Sede</Badge>}
                        <Badge variant={f.active ? "secondary" : "outline"} className="text-xs">
                          {f.active ? <><CheckCircle2 className="h-3 w-3 mr-1" />Ativa</> : "Inativa"}
                        </Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="bg-muted/50 rounded-md p-2">
                        <div className="text-lg font-bold text-primary">{getPropertyCount(f)}</div>
                        <div className="text-xs text-muted-foreground">Imóveis</div>
                      </div>
                      <div className="bg-muted/50 rounded-md p-2">
                        <div className="text-sm font-bold">{f.currency}</div>
                        <div className="text-xs text-muted-foreground">{f.currencySymbol}</div>
                      </div>
                      <div className="bg-muted/50 rounded-md p-2">
                        <div className="text-sm font-bold">
                          {f.monthlyFee > 0 ? `€${(f.monthlyFee / 100).toFixed(0)}/mês` : "Sede"}
                        </div>
                        <div className="text-xs text-muted-foreground">Fee</div>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs text-muted-foreground">
                      {f.franchiseeEmail && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="h-3 w-3" /> {f.franchiseeEmail}
                        </div>
                      )}
                      {f.phone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3 w-3" /> +{f.phone}
                        </div>
                      )}
                      {Array.isArray(f.zones) && (
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-3 w-3" />
                          {(f.zones as string[]).slice(0, 3).join(", ")}
                          {f.zones.length > 3 && ` +${f.zones.length - 3}`}
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2 pt-1 flex-wrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => sendMonthlyReport(f)}
                        disabled={sendingReport === f.id}
                        data-testid={`button-monthly-report-${f.slug}`}
                      >
                        {sendingReport === f.id ? (
                          <><Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> A gerar...</>
                        ) : (
                          <><FileText className="h-3.5 w-3.5 mr-1" /> Relatório</>
                        )}
                      </Button>

                      <Dialog
                        open={editFranchise?.id === f.id}
                        onOpenChange={open => setEditFranchise(open ? f : null)}
                      >
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" className="flex-1" data-testid={`button-edit-franchise-${f.slug}`}>
                            <Pencil className="h-3.5 w-3.5 mr-1" /> Editar
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>Editar {f.name}</DialogTitle>
                          </DialogHeader>
                          <FranchiseForm initial={f} onClose={() => setEditFranchise(null)} />
                        </DialogContent>
                      </Dialog>

                      <Dialog
                        open={credFranchise?.id === f.id}
                        onOpenChange={open => { setCredFranchise(open ? f : null); setNewPassword(""); }}
                      >
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" data-testid={`button-cred-franchise-${f.slug}`}>
                            <Key className="h-3.5 w-3.5 mr-1" /> Acesso
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-sm">
                          <DialogHeader>
                            <DialogTitle>Definir acesso — {f.name}</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 pt-2">
                            <div className="bg-muted/50 rounded-md p-3 text-sm space-y-1">
                              <p><strong>Email:</strong> {f.franchiseeEmail || "Não definido"}</p>
                              <p className="text-xs text-muted-foreground">
                                O franqueado entra em <code className="bg-muted px-1 rounded">/franqueado/login</code> com este email e a password que definires.
                              </p>
                            </div>
                            {!f.franchiseeEmail && (
                              <p className="text-xs text-destructive">Define primeiro o email do franqueado no formulário "Editar".</p>
                            )}
                            <div className="space-y-1.5">
                              <Label>Nova password (mín. 6 caracteres)</Label>
                              <Input
                                type="password"
                                placeholder="••••••••"
                                value={newPassword}
                                onChange={e => setNewPassword(e.target.value)}
                                data-testid={`input-cred-password-${f.slug}`}
                              />
                            </div>
                            <div className="flex gap-2 justify-end">
                              <Button variant="outline" onClick={() => setCredFranchise(null)}>Cancelar</Button>
                              <Button
                                onClick={() => credMutation.mutate({ id: f.id, password: newPassword })}
                                disabled={credMutation.isPending || !newPassword || newPassword.length < 6 || !f.franchiseeEmail}
                                data-testid={`button-save-cred-${f.slug}`}
                              >
                                {credMutation.isPending ? "A guardar..." : "Definir acesso"}
                              </Button>
                            </div>
                            <div className="flex items-center gap-2 pt-1">
                              <a
                                href="/franqueado/login"
                                target="_blank"
                                className="text-xs text-primary hover:underline flex items-center gap-1"
                              >
                                <ExternalLink className="h-3 w-3" /> Abrir portal do franqueado
                              </a>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>

                      {!f.isHeadquarters && (
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => deleteMutation.mutate(f.id)}
                          disabled={deleteMutation.isPending}
                          data-testid={`button-delete-franchise-${f.slug}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
