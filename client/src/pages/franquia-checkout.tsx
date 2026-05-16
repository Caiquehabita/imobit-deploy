import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Globe,
  CheckCircle,
  CreditCard,
  Building2,
  Users,
  TrendingUp,
  Sparkles,
  Shield,
  Loader2,
  ArrowRight,
  Star,
  AlertCircle,
} from "lucide-react";
import { SiWhatsapp } from "react-icons/si";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function FranquiaCheckout() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [selectedPlan, setSelectedPlan] = useState<"monthly" | "yearly">("yearly");
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
  });

  const { data: products, isLoading: loadingProducts } = useQuery<any[]>({
    queryKey: ["/api/stripe/products"],
    staleTime: 60000,
    retry: 2,
  });

  const checkoutMutation = useMutation({
    mutationFn: async (priceId: string) => {
      setCheckoutError(null);
      const result = await apiRequest("POST", "/api/stripe/checkout", {
        priceId,
        franchiseName: formData.name,
        franchiseeEmail: formData.email,
        franchiseePhone: formData.phone,
      });
      return result;
    },
    onSuccess: (data: any) => {
      if (data.url) {
        window.location.href = data.url;
      } else {
        setCheckoutError("Erro: sem URL de pagamento. Tente novamente.");
      }
    },
    onError: (error: any) => {
      const msg = error?.message || "Erro ao iniciar pagamento. Tente novamente.";
      setCheckoutError(msg);
      toast({ title: "Erro no pagamento", description: msg, variant: "destructive" });
    },
  });

  const monthlyPrice = products?.find((p: any) => p.recurring?.interval === "month");
  const yearlyPrice = products?.find((p: any) => p.recurring?.interval === "year");

  const monthlyAmount = monthlyPrice ? (monthlyPrice.unit_amount / 100) : 499;
  const yearlyAmount = yearlyPrice ? (yearlyPrice.unit_amount / 100) : 3999;
  const yearlyMonthly = Math.round(yearlyAmount / 12);
  const savingsPercent = Math.round((1 - yearlyMonthly / monthlyAmount) * 100);

  const benefits = [
    { icon: Building2, text: "Plataforma imobiliaria completa com a sua marca" },
    { icon: Sparkles, text: "Agente IA Caique para atendimento automatico 24/7" },
    { icon: Globe, text: "Marketplace internacional PT + Brasil" },
    { icon: Users, text: "Gestao de leads, clientes e imoveis" },
    { icon: TrendingUp, text: "Dashboard com analytics e relatorios" },
    { icon: Shield, text: "Publicacao automatica em redes sociais" },
  ];

  const handleCheckout = () => {
    const priceId = selectedPlan === "monthly"
      ? monthlyPrice?.price_id
      : yearlyPrice?.price_id;

    if (!priceId) return;
    checkoutMutation.mutate(priceId);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-emerald-950 text-white">
        <div className="max-w-6xl mx-auto px-4 py-16 text-center">
          <Badge variant="outline" className="border-emerald-400 text-emerald-300 mb-4" data-testid="badge-franchise">
            Franquia Digital
          </Badge>
          <h1 className="text-4xl md:text-5xl font-bold mb-4" data-testid="text-title">
            Torne-se Franqueado Imobit
          </h1>
          <p className="text-lg text-emerald-200 max-w-2xl mx-auto mb-8">
            A sua propria plataforma imobiliaria com inteligencia artificial,
            marketplace internacional e suporte completo.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <Badge className="bg-emerald-600 border-0">
              <CheckCircle className="w-3 h-3 mr-1" />
              Pagamento por Cartao
            </Badge>
            <Badge className="bg-emerald-600 border-0">
              <Shield className="w-3 h-3 mr-1" />
              Pagamento Seguro via Stripe
            </Badge>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 -mt-8">
        <div className="grid md:grid-cols-2 gap-6">
          <Card
            className={`cursor-pointer transition-all ${selectedPlan === "monthly" ? "ring-2 ring-emerald-500" : ""}`}
            onClick={() => setSelectedPlan("monthly")}
            data-testid="card-plan-monthly"
          >
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 flex-wrap">
                <span>Plano Mensal</span>
                {selectedPlan === "monthly" && (
                  <CheckCircle className="w-5 h-5 text-emerald-500" />
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <span className="text-4xl font-bold">{monthlyAmount}</span>
                <span className="text-muted-foreground ml-1">EUR/mes</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Sem compromisso. Cancele quando quiser.
              </p>
            </CardContent>
          </Card>

          <Card
            className={`cursor-pointer transition-all ${selectedPlan === "yearly" ? "ring-2 ring-emerald-500" : ""}`}
            onClick={() => setSelectedPlan("yearly")}
            data-testid="card-plan-yearly"
          >
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2 flex-wrap">
                <span>Plano Anual</span>
                <div className="flex items-center gap-2">
                  <Badge className="bg-orange-500 border-0">
                    <Star className="w-3 h-3 mr-1" />
                    Poupa {savingsPercent}%
                  </Badge>
                  {selectedPlan === "yearly" && (
                    <CheckCircle className="w-5 h-5 text-emerald-500" />
                  )}
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-2">
                <span className="text-4xl font-bold">{yearlyAmount}</span>
                <span className="text-muted-foreground ml-1">EUR/ano</span>
              </div>
              <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">
                Equivale a {yearlyMonthly} EUR/mes
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              Dados do Franqueado
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Nome / Empresa</label>
              <Input
                placeholder="Ex: Imobit Lisboa"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                data-testid="input-franchise-name"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Email</label>
              <Input
                type="email"
                placeholder="email@exemplo.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                data-testid="input-franchise-email"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Telefone / WhatsApp</label>
              <Input
                placeholder="+351 9XX XXX XXX"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                data-testid="input-franchise-phone"
              />
            </div>

            {checkoutError && (
              <div className="flex items-start gap-2 p-3 rounded-md bg-destructive/10 text-destructive text-sm">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{checkoutError}</span>
              </div>
            )}

            <Button
              className="w-full bg-emerald-600 text-white"
              size="lg"
              disabled={!formData.email || !formData.name || checkoutMutation.isPending || loadingProducts}
              onClick={handleCheckout}
              data-testid="button-checkout"
            >
              {checkoutMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  A redirecionar para pagamento...
                </>
              ) : loadingProducts ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  A carregar planos...
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4 mr-2" />
                  Pagar com Cartao - {selectedPlan === "monthly" ? `${monthlyAmount} EUR/mes` : `${yearlyAmount} EUR/ano`}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>

            <p className="text-xs text-center text-muted-foreground">
              Pagamento seguro processado pelo Stripe. Os seus dados estao protegidos.
            </p>
          </CardContent>
        </Card>

        <Card className="mt-8 mb-16">
          <CardHeader>
            <CardTitle>O que esta incluido</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-4">
              {benefits.map((b, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-md bg-muted/50">
                  <b.icon className="w-5 h-5 text-emerald-500 mt-0.5 shrink-0" />
                  <span className="text-sm">{b.text}</span>
                </div>
              ))}
            </div>

            <div className="mt-8 text-center">
              <p className="text-sm text-muted-foreground mb-3">Tem duvidas? Fale connosco</p>
              <Button
                variant="outline"
                onClick={() => window.open("https://wa.me/351910603386?text=Olá! Tenho interesse na franquia Imobit.", "_blank")}
                data-testid="button-whatsapp-contact"
              >
                <SiWhatsapp className="w-4 h-4 mr-2 text-green-500" />
                Falar pelo WhatsApp
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
