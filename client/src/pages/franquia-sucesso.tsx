import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, ArrowRight, Loader2 } from "lucide-react";
import { SiWhatsapp } from "react-icons/si";

export default function FranquiaSucesso() {
  const [, setLocation] = useLocation();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    if (sessionId) {
      fetch(`/api/stripe/checkout-session/${sessionId}`)
        .then(r => r.json())
        .then(data => {
          setSession(data);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="max-w-lg w-full">
        <CardContent className="pt-8 pb-8 text-center space-y-6">
          {loading ? (
            <Loader2 className="w-12 h-12 mx-auto animate-spin text-emerald-500" />
          ) : (
            <>
              <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                <CheckCircle className="w-10 h-10 text-emerald-500" />
              </div>

              <div>
                <Badge className="bg-emerald-600 border-0 mb-3">Pagamento Confirmado</Badge>
                <h1 className="text-2xl font-bold mb-2" data-testid="text-success-title">
                  Bem-vindo a Rede Imobit!
                </h1>
                <p className="text-muted-foreground">
                  O seu pagamento foi processado com sucesso.
                  {session?.customerEmail && (
                    <> Enviamos confirmacao para <strong>{session.customerEmail}</strong>.</>
                  )}
                </p>
              </div>

              <div className="bg-muted/50 rounded-md p-4 text-left space-y-2">
                <h3 className="font-medium">Proximos passos:</h3>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                    A nossa equipa vai configurar a sua franquia em ate 24h
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                    Recebera credenciais de acesso ao painel do franqueado
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                    Formacao inicial e suporte incluidos
                  </li>
                </ul>
              </div>

              <div className="flex flex-col gap-3">
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => window.open("https://wa.me/351910603386?text=Olá! Acabei de subscrever a franquia Imobit. Qual o próximo passo?", "_blank")}
                  data-testid="button-whatsapp-next-steps"
                >
                  <SiWhatsapp className="w-4 h-4 mr-2" />
                  Falar com a Equipa Imobit
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setLocation("/")}
                  data-testid="button-go-home"
                >
                  Voltar ao Site
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
