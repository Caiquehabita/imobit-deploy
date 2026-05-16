import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Copy,
  RefreshCw,
  Lightbulb,
  Facebook,
  Instagram,
  MessageCircle,
  Loader2,
  Image,
  Newspaper,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Property, AiTip } from "@shared/schema";

interface SocialPost {
  platform: string;
  content: string;
}

interface BlogImageResult {
  id: string;
  title: string;
  success: boolean;
  imageUrl?: string;
}

interface BlogRegenerateResponse {
  updated: number;
  total: number;
  results: BlogImageResult[];
}

export default function AdminAITools() {
  const { toast } = useToast();
  const [propertyId, setPropertyId] = useState("");
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [blogResults, setBlogResults] = useState<BlogImageResult[]>([]);
  const [selectedTopic, setSelectedTopic] = useState("seo");

  const { data: properties } = useQuery<Property[]>({
    queryKey: ["/api/admin/properties"],
  });

  const { data: tips, isLoading: tipsLoading } = useQuery<AiTip[]>({
    queryKey: ["/api/ai/tips"],
  });

  const generateTipsMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/ai/tips/generate");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai/tips"] });
      toast({
        title: "Sucesso!",
        description: "3 dicas semanais foram geradas com ChatGPT.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Falha ao gerar dicas.",
        variant: "destructive",
      });
    },
  });

  const generatePostsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/ai/social-post/generate", {
        propertyId,
      });
      return response.posts;
    },
    onSuccess: (generatedPosts: SocialPost[]) => {
      setPosts(generatedPosts);
      toast({
        title: "Posts gerados!",
        description: "3 posts para redes sociais foram criados.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Falha ao gerar posts.",
        variant: "destructive",
      });
    },
  });

  const regenerateBlogImagesMutation = useMutation({
    mutationFn: async (): Promise<BlogRegenerateResponse> => {
      const response = await apiRequest("POST", "/api/blog/regenerate-all-images", {});
      return response as BlogRegenerateResponse;
    },
    onSuccess: (data: BlogRegenerateResponse) => {
      setBlogResults(data.results);
      queryClient.invalidateQueries({ queryKey: ["/api/blog"] });
      toast({
        title: `${data.updated} imagens atualizadas!`,
        description: `DALL-E 3 gerou novas imagens para ${data.updated} de ${data.total} artigos do blog.`,
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Falha ao regenerar imagens do blog. Verifique a chave OpenAI.",
        variant: "destructive",
      });
    },
  });

  const generateBlogPostMutation = useMutation({
    mutationFn: async (category: string) => {
      return await apiRequest("POST", "/api/blog/generate", { category });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/blog"] });
      toast({
        title: "Artigo gerado!",
        description: "Novo artigo do blog criado com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Falha ao gerar artigo do blog.",
        variant: "destructive",
      });
    },
  });

  const handleCopyPost = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copiado!",
      description: "Post copiado para área de transferência.",
    });
  };

  const categoryLabels = {
    seo: "SEO / Google",
    "social-media": "Redes Sociais",
    conversion: "Conversão",
    growth: "Crescimento",
  };

  const categoryIcons = {
    seo: "🔍",
    "social-media": "📱",
    conversion: "📈",
    growth: "⭐",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold" data-testid="heading-admin-ai">
          Ferramentas de IA para Crescimento
        </h1>
        <p className="text-muted-foreground mt-2">
          Gerador automático de dicas inteligentes e publicações para redes sociais
        </p>
      </div>

      <Tabs defaultValue="tips" className="w-full" data-testid="tabs-ai-tools">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="tips" data-testid="tab-tips">
            Dicas
          </TabsTrigger>
          <TabsTrigger value="posts" data-testid="tab-posts">
            Posts Sociais
          </TabsTrigger>
          <TabsTrigger value="blog" data-testid="tab-blog">
            Blog IA
          </TabsTrigger>
          <TabsTrigger value="strategies" data-testid="tab-strategies">
            Estratégias
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: DICAS DE CRESCIMENTO */}
        <TabsContent value="tips" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle>Gerador de Dicas Semanais</CardTitle>
                <Button
                  onClick={() => generateTipsMutation.mutate()}
                  disabled={generateTipsMutation.isPending}
                  size="sm"
                  data-testid="button-generate-tips"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  {generateTipsMutation.isPending ? "Gerando..." : "Gerar Dicas"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Cria 3 dicas inteligentes baseadas em IA sobre visibilidade Google, estratégias de
              crescimento e otimização de conversão.
            </CardContent>
          </Card>

          {tipsLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : tips && tips.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {tips.map((tip) => (
                <Card
                  key={tip.id}
                  className="border-l-4 border-l-primary hover-elevate"
                  data-testid={`tip-${tip.id}`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <CardTitle className="text-base">{tip.title}</CardTitle>
                        <Badge className="mt-2 bg-primary/10 text-primary">
                          {categoryLabels[tip.category as keyof typeof categoryLabels]}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground leading-relaxed">{tip.content}</p>
                    <div className="mt-4 p-3 bg-green-500/10 border border-green-500/20 rounded-md">
                      <p className="text-xs font-semibold text-green-700 dark:text-green-400">
                        Dica gerada em: {tip.createdAt ? new Date(tip.createdAt).toLocaleDateString("pt-PT") : "Data indisponível"}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Nenhuma dica gerada ainda. Clique em "Gerar Dicas" para começar.
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* TAB 2: POSTS AUTOMÁTICOS */}
        <TabsContent value="posts" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Publicações Automáticas para Redes Sociais</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Selecione um Imóvel</label>
                <Select value={propertyId} onValueChange={setPropertyId}>
                  <SelectTrigger data-testid="select-property-posts">
                    <SelectValue placeholder="Escolha um imóvel..." />
                  </SelectTrigger>
                  <SelectContent>
                    {!properties || properties.length === 0 ? (
                      <SelectItem value="">Nenhum imóvel disponível</SelectItem>
                    ) : (
                      properties.map((prop) => (
                        <SelectItem key={prop.id} value={prop.id}>
                          {prop.title} - €{prop.price}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              <Button
                onClick={() => generatePostsMutation.mutate()}
                disabled={!propertyId || generatePostsMutation.isPending}
                className="w-full"
                data-testid="button-generate-posts"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                {generatePostsMutation.isPending ? "Gerando posts..." : "Gerar Posts para Redes Sociais"}
              </Button>
            </CardContent>
          </Card>

          {posts.length > 0 && (
            <div className="space-y-4">
              {posts.map((post, idx) => {
                const icons = {
                  Facebook: Facebook,
                  Instagram: Instagram,
                  WhatsApp: MessageCircle,
                };
                const Icon = icons[post.platform as keyof typeof icons] || Copy;
                const colors = {
                  Facebook: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
                  Instagram: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
                  WhatsApp: "bg-green-500/10 text-green-600 dark:text-green-400",
                };

                return (
                  <Card
                    key={idx}
                    className="border-l-4 border-l-primary"
                    data-testid={`post-${post.platform}`}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Icon className="h-5 w-5" />
                          <CardTitle className="text-base">{post.platform}</CardTitle>
                        </div>
                        <Badge className={colors[post.platform as keyof typeof colors]}>
                          {post.platform}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Textarea
                        value={post.content}
                        readOnly
                        className="min-h-[100px] resize-none bg-muted"
                        data-testid={`post-content-${post.platform}`}
                      />
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          className="flex-1"
                          onClick={() => handleCopyPost(post.content)}
                          data-testid={`button-copy-${post.platform}`}
                        >
                          <Copy className="h-4 w-4 mr-2" />
                          Copiar
                        </Button>
                        <Button
                          variant="default"
                          className="flex-1"
                          data-testid={`button-publish-${post.platform}`}
                        >
                          Agendar Publicação
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* TAB 3: BLOG IA */}
        <TabsContent value="blog" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Newspaper className="h-5 w-5" />
                    Gestão do Blog com IA
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Gera novos artigos ou atualiza imagens com DALL-E 3
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Button
                  onClick={() => generateBlogPostMutation.mutate("pulso")}
                  disabled={generateBlogPostMutation.isPending}
                  variant="outline"
                  data-testid="button-generate-blog-pulso"
                >
                  {generateBlogPostMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Newspaper className="h-4 w-4 mr-2" />
                  )}
                  Gerar Artigo "Pulso"
                </Button>
                <Button
                  onClick={() => generateBlogPostMutation.mutate("radar")}
                  disabled={generateBlogPostMutation.isPending}
                  variant="outline"
                  data-testid="button-generate-blog-radar"
                >
                  {generateBlogPostMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Newspaper className="h-4 w-4 mr-2" />
                  )}
                  Gerar Artigo "Radar"
                </Button>
              </div>

              <div className="border-t pt-4">
                <div className="flex items-center justify-between gap-4 flex-wrap mb-3">
                  <div>
                    <p className="font-medium text-sm">Regenerar Imagens com DALL-E 3</p>
                    <p className="text-xs text-muted-foreground">
                      Atualiza as imagens dos últimos 10 artigos com imagens fotorrealistas geradas por IA
                    </p>
                  </div>
                  <Button
                    onClick={() => regenerateBlogImagesMutation.mutate()}
                    disabled={regenerateBlogImagesMutation.isPending}
                    data-testid="button-regenerate-blog-images"
                  >
                    {regenerateBlogImagesMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Image className="h-4 w-4 mr-2" />
                    )}
                    {regenerateBlogImagesMutation.isPending ? "A gerar..." : "Regenerar Imagens"}
                  </Button>
                </div>

                {blogResults.length > 0 && (
                  <div className="space-y-2">
                    {blogResults.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center gap-3 text-sm p-2 rounded-md bg-muted/40"
                        data-testid={`blog-result-${r.id}`}
                      >
                        {r.success ? (
                          <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                        ) : (
                          <XCircle className="h-4 w-4 text-destructive shrink-0" />
                        )}
                        <span className="flex-1 truncate text-muted-foreground">{r.title}</span>
                        {r.success && (
                          <Badge variant="secondary" className="text-xs shrink-0">
                            Atualizada
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: ESTRATÉGIAS */}
        <TabsContent value="strategies" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="border-l-4 border-l-blue-500">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <span>🔍</span> Visibilidade Google (SEO)
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-2">
                <ul className="space-y-2">
                  <li>• Otimizar títulos e descrições de imóveis</li>
                  <li>• Usar palavras-chave locais (Margem Sul, Setúbal)</li>
                  <li>• Criar conteúdo sobre bairros e regiões</li>
                  <li>• Implementar schema markup para propriedades</li>
                  <li>• Gerar backlinks de qualidade</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-pink-500">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <span>📱</span> Estratégia de Redes Sociais
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-2">
                <ul className="space-y-2">
                  <li>• Postar 3-5 vezes por semana</li>
                  <li>• Usar hashtags de mercado imobiliário</li>
                  <li>• Publicar vídeos de tours de imóveis</li>
                  <li>• Destacar histórias de sucesso</li>
                  <li>• Responder comentários em tempo real</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-green-500">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <span>📈</span> Crescimento de Conversão
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-2">
                <ul className="space-y-2">
                  <li>• Simplificar formulários de contato</li>
                  <li>• Usar agente IA WhatsApp (Caique)</li>
                  <li>• Criar landing pages por tipo de imóvel</li>
                  <li>• Oferecer consultoria gratuita inicial</li>
                  <li>• Usar urgência e disponibilidade limitada</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-purple-500">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <span>⭐</span> Crescimento de Audiência
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-2">
                <ul className="space-y-2">
                  <li>• Parcerias com influenciadores locais</li>
                  <li>• Criar conteúdo educativo (dicas de compra)</li>
                  <li>• Anúncios pagos em Facebook/Instagram</li>
                  <li>• Programa de referência para clientes</li>
                  <li>• Webinars e eventos virtuais</li>
                </ul>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-primary/5 border-primary/20">
            <CardHeader>
              <CardTitle className="text-base">Recomendações da IA</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-3">
              <p>
                <strong>Próximos passos prioritários:</strong>
              </p>
              <ul className="space-y-2">
                <li>1. Gerar dicas semanais automaticamente toda segunda-feira</li>
                <li>2. Criar posts para redes sociais para cada novo imóvel listado</li>
                <li>3. Implementar agendamento automático de posts</li>
                <li>4. Rastrear performance dos posts e ajustar estratégia</li>
                <li>5. A/B testar mensagens para melhorar conversão</li>
              </ul>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
