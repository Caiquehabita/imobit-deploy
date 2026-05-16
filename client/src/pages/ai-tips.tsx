import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation } from "@tanstack/react-query";
import { RefreshCw, Lightbulb, TrendingUp, Target } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import type { AiTip } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";

const categoryColors = {
  seo: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  "social-media": "bg-pink-500/10 text-pink-600 dark:text-pink-400",
  conversion: "bg-green-500/10 text-green-600 dark:text-green-400",
  growth: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
};

const categoryLabels = {
  seo: "SEO / Google",
  "social-media": "Redes Sociais",
  conversion: "Conversão",
  growth: "Crescimento",
};

const categoryIcons = {
  seo: TrendingUp,
  "social-media": Target,
  conversion: Lightbulb,
  growth: RefreshCw,
};

export default function AITips() {
  const { toast } = useToast();
  const { isAuthenticated: isAdminAuth } = useAdminAuth();

  const { data: tips, isLoading } = useQuery<AiTip[]>({
    queryKey: ["/api/ai/tips"],
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/ai/tips/generate");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai/tips"] });
      toast({
        title: "Dicas geradas!",
        description: "3 novas dicas de crescimento foram criadas com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro ao gerar dicas",
        description: "Não foi possível gerar as dicas.",
        variant: "destructive",
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold" data-testid="heading-ai-tips">
            Dicas de Crescimento
          </h1>
          <p className="text-muted-foreground">
            Sugestões inteligentes para melhorar seu desempenho
          </p>
        </div>
        {isAdminAuth && (
          <Button
            onClick={() => generateMutation.mutate()}
            disabled={generateMutation.isPending}
            data-testid="button-generate-tips"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            {generateMutation.isPending ? "Gerando..." : "Gerar Dicas"}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : !tips || tips.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Lightbulb className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Nenhuma dica gerada ainda</p>
            {isAdminAuth && (
              <Button onClick={() => generateMutation.mutate()} data-testid="button-generate-first-tips">
                Gerar Primeiras Dicas
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tips.map((tip) => {
            const Icon = categoryIcons[tip.category as keyof typeof categoryIcons] || Lightbulb;
            const colorClass = categoryColors[tip.category as keyof typeof categoryColors] || "bg-gray-500/10";

            return (
              <Card key={tip.id} className="hover-elevate" data-testid={`tip-card-${tip.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        <CardTitle className="text-base">{tip.title}</CardTitle>
                      </div>
                      <Badge className={colorClass}>
                        {categoryLabels[tip.category as keyof typeof categoryLabels] || tip.category}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground leading-relaxed">{tip.content}</p>
                  <div className="mt-4 p-3 bg-primary/5 rounded-md border border-primary/10">
                    <p className="text-xs font-medium text-primary dark:text-primary">
                      📌 Dica: Implemente esta sugestão esta semana para melhores resultados!
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
