import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Database,
  MessageCircle,
  Zap,
  Bot,
  Cloud,
  AlertCircle,
  CheckCircle2,
  Mail,
  Smartphone,
  RotateCw,
} from "lucide-react";
import { SiOpenai } from "react-icons/si";
import { useToast } from "@/hooks/use-toast";

interface Integration {
  id: string;
  name: string;
  description: string;
  status: "active" | "inactive";
  icon: string;
  color: string;
  features: string[];
  lastChecked?: string;
}

interface IntegrationsResponse {
  success: boolean;
  integrations: Integration[];
  activeCount: number;
  totalCount: number;
  timestamp: string;
}

const getIconComponent = (iconName: string) => {
  switch (iconName) {
    case "SiOpenai":
      return <SiOpenai className="w-8 h-8" />;
    case "MessageCircle":
      return <MessageCircle className="w-8 h-8" />;
    case "Smartphone":
      return <Smartphone className="w-8 h-8" />;
    case "Bot":
      return <Bot className="w-8 h-8" />;
    case "Database":
      return <Database className="w-8 h-8" />;
    case "Cloud":
      return <Cloud className="w-8 h-8" />;
    case "Zap":
      return <Zap className="w-8 h-8" />;
    case "AlertCircle":
      return <AlertCircle className="w-8 h-8" />;
    default:
      return <MessageCircle className="w-8 h-8" />;
  }
};

export default function AdminIntegrations() {
  const { toast } = useToast();
  const [testing, setTesting] = useState<string | null>(null);

  const { data: response, isLoading, error, refetch } = useQuery<IntegrationsResponse>({
    queryKey: ["/api/integrations/status"],
  });

  const integrations = response?.integrations || [];
  const activeCount = response?.activeCount || 0;
  const totalCount = response?.totalCount || 0;

  const handleTestIntegration = async (integrationId: string) => {
    setTesting(integrationId);
    try {
      const integration = integrations.find((i) => i.id === integrationId);
      if (integration?.status === "active") {
        toast({
          title: "Integração Ativa",
          description: `${integration.name} está funcionando corretamente.`,
          variant: "default",
        });
      } else {
        toast({
          title: "Integração Inativa",
          description: `${integration?.name} não está configurada. Verifique as variáveis de ambiente.`,
          variant: "destructive",
        });
      }
    } catch (err) {
      toast({
        title: "Erro",
        description: "Falha ao testar integração.",
        variant: "destructive",
      });
    } finally {
      setTesting(null);
    }
  };

  const handleRefresh = async () => {
    await refetch();
    toast({
      title: "Atualizado",
      description: "Status das integrações atualizado.",
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-2">
              Integrações do Sistema
            </h1>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <Card key={i}>
                <Skeleton className="h-48" />
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 p-6">
        <div className="max-w-7xl mx-auto">
          <Card className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/10">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-6 h-6 text-red-600 dark:text-red-400" />
                <div>
                  <p className="font-semibold text-red-900 dark:text-red-100">
                    Erro ao carregar integrações
                  </p>
                  <p className="text-sm text-red-800 dark:text-red-200">
                    {error instanceof Error ? error.message : "Tente novamente mais tarde"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-2">
              Integrações do Sistema
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Gerencie e visualize todas as integrações ativas do LeadFlow
            </p>
          </div>
          <Button
            onClick={handleRefresh}
            variant="outline"
            size="sm"
            data-testid="button-refresh-integrations"
            className="flex items-center gap-2"
          >
            <RotateCw className="h-4 w-4" />
            Atualizar
          </Button>
        </div>

        {/* Status Overview */}
        <Card className="mb-8 border-0 shadow-lg">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-green-500" />
                  <div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">Integrações Ativas</p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white">
                      {activeCount}/{totalCount}
                    </p>
                  </div>
                </div>
              </div>
              <div className="h-12 w-px bg-slate-200 dark:bg-slate-700" />
              <div className="flex gap-2 flex-wrap">
                {integrations.slice(0, 4).map((int) => (
                  <Badge
                    key={int.id}
                    variant="outline"
                    className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    data-testid={`badge-integration-${int.id}`}
                  >
                    {int.name.split(" ")[0]}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Integrations Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {integrations.map((integration) => (
            <Card
              key={integration.id}
              className="border-0 shadow-lg overflow-hidden hover-elevate transition-all group"
              data-testid={`card-integration-${integration.id}`}
            >
              {/* Background gradient */}
              <div
                className={`h-24 bg-gradient-to-r ${integration.color} relative overflow-hidden`}
              >
                <div className="absolute inset-0 opacity-10 group-hover:opacity-20 transition-opacity">
                  <div className="absolute top-2 right-2 text-white/30 text-4xl">
                    {getIconComponent(integration.icon)}
                  </div>
                </div>
              </div>

              {/* Icon and Status */}
              <CardHeader className="pb-3 pt-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white">
                      {getIconComponent(integration.icon)}
                    </div>
                    <div className="flex-1">
                      <CardTitle className="text-base">{integration.name}</CardTitle>
                      <CardDescription className="text-xs">
                        {integration.description}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge
                    className={
                      integration.status === "active"
                        ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 flex items-center gap-1"
                        : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 flex items-center gap-1"
                    }
                    data-testid={`badge-status-${integration.id}`}
                  >
                    <div
                      className={`w-2 h-2 rounded-full ${
                        integration.status === "active" ? "bg-green-500" : "bg-red-500"
                      }`}
                    />
                    {integration.status === "active" ? "Ativo" : "Inativo"}
                  </Badge>
                </div>
              </CardHeader>

              {/* Features */}
              <CardContent className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-2">
                    Funcionalidades
                  </p>
                  <div className="space-y-1">
                    {integration.features.map((feature, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300"
                      >
                        <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                        {feature}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
                  <Button
                    size="sm"
                    variant={integration.status === "active" ? "outline" : "destructive"}
                    onClick={() => handleTestIntegration(integration.id)}
                    disabled={testing === integration.id}
                    className="w-full"
                    data-testid={`button-test-integration-${integration.id}`}
                  >
                    {testing === integration.id ? "Testando..." : "Testar"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Integration Details */}
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle>Sobre as Integrações</CardTitle>
            <CardDescription>
              O LeadFlow utiliza as melhores tecnologias do mercado para automação e gestão de leads
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h4 className="font-semibold text-slate-900 dark:text-white">IA e Automação</h4>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Powered by OpenAI e Predis para geração inteligente de conteúdo, qualificação de
                  leads e automação de marketing em redes sociais.
                </p>
              </div>
              <div className="space-y-3">
                <h4 className="font-semibold text-slate-900 dark:text-white">Comunicação</h4>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Integração completa com WhatsApp, SMS e Caique IA para comunicação multicanal em
                  tempo real com clientes.
                </p>
              </div>
              <div className="space-y-3">
                <h4 className="font-semibold text-slate-900 dark:text-white">
                  Armazenamento e Dados
                </h4>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  PostgreSQL serverless com Neon para persistência de dados e Object Storage para
                  gestão de mídia de imóveis.
                </p>
              </div>
              <div className="space-y-3">
                <h4 className="font-semibold text-slate-900 dark:text-white">
                  Avaliação de Imóveis
                </h4>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Sistema inteligente de avaliação comparativa de mercado com análise de dados
                  históricos e recomendações automáticas.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Last Updated */}
        {response?.timestamp && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-6 text-center">
            Última atualização: {new Date(response.timestamp).toLocaleString("pt-PT")}
          </p>
        )}
      </div>
    </div>
  );
}
