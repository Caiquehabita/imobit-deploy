import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/hooks/useAuth";
import { User, Bell, Shield, Zap } from "lucide-react";

export default function Settings() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Configurações</h1>
        <p className="text-muted-foreground">
          Gerencie suas preferências e integrações
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Perfil
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="firstName">Nome</Label>
              <Input
                id="firstName"
                defaultValue={user?.firstName || ""}
                data-testid="input-first-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Sobrenome</Label>
              <Input
                id="lastName"
                defaultValue={user?.lastName || ""}
                data-testid="input-last-name"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              defaultValue={user?.email || ""}
              disabled
              data-testid="input-email-disabled"
            />
          </div>
          <Button data-testid="button-save-profile">Salvar Alterações</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Notificações
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="font-medium">Novos Leads</div>
              <div className="text-sm text-muted-foreground">
                Receba notificação quando capturar novos leads
              </div>
            </div>
            <Button variant="outline" size="sm" data-testid="button-toggle-leads">
              Ativado
            </Button>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="font-medium">Agendamentos</div>
              <div className="text-sm text-muted-foreground">
                Lembrete de visitas agendadas
              </div>
            </div>
            <Button variant="outline" size="sm" data-testid="button-toggle-appointments">
              Ativado
            </Button>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="font-medium">WhatsApp</div>
              <div className="text-sm text-muted-foreground">
                Confirmações via WhatsApp
              </div>
            </div>
            <Button variant="outline" size="sm" data-testid="button-toggle-whatsapp">
              Ativado
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5" />
            Integrações
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="font-medium">Facebook & Instagram</div>
              <div className="text-sm text-muted-foreground">
                Captura automática de leads
              </div>
            </div>
            <Button variant="outline" size="sm" data-testid="button-config-facebook">
              Configurar
            </Button>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="font-medium">Caique IA (WhatsApp)</div>
              <div className="text-sm text-muted-foreground">
                Agente IA WhatsApp 24/7
              </div>
            </div>
            <Button variant="outline" size="sm" data-testid="button-config-caique">
              Configurar
            </Button>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="font-medium">WhatsApp Business</div>
              <div className="text-sm text-muted-foreground">
                Notificações e confirmações
              </div>
            </div>
            <Button variant="outline" size="sm" data-testid="button-config-whatsapp-business">
              Configurar
            </Button>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="font-medium">SendGrid</div>
              <div className="text-sm text-muted-foreground">
                Envio de emails transacionais
              </div>
            </div>
            <Button variant="outline" size="sm" data-testid="button-config-sendgrid">
              Configurar
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Segurança
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Autenticação</Label>
            <p className="text-sm text-muted-foreground">
              Você está autenticado via Replit Auth
            </p>
          </div>
          <Button variant="destructive" data-testid="button-logout-security">
            Encerrar Sessão
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
