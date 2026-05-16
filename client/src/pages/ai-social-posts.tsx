import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Copy, RefreshCw, Facebook, Instagram, MessageCircle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Property } from "@shared/schema";

interface SocialPost {
  platform: string;
  content: string;
}

const platformIcons = {
  Facebook: Facebook,
  Instagram: Instagram,
  WhatsApp: MessageCircle,
};

const platformColors = {
  Facebook: "bg-blue-600/10 text-blue-600 dark:text-blue-400",
  Instagram: "bg-pink-600/10 text-pink-600 dark:text-pink-400",
  WhatsApp: "bg-green-600/10 text-green-600 dark:text-green-400",
};

export default function AISocialPosts() {
  const { toast } = useToast();
  const [propertyId, setPropertyId] = useState("");
  const [posts, setPosts] = useState<SocialPost[]>([]);

  const { data: properties, isLoading: isLoadingProperties } = useQuery<Property[]>({
    queryKey: ["/api/admin/properties"],
  });

  const generateMutation = useMutation({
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
        description: "3 posts otimizados foram criados com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro ao gerar posts",
        description: "Não foi possível gerar posts para este imóvel.",
        variant: "destructive",
      });
    },
  });

  const handleCopyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copiado!",
      description: "Post copiado para a área de transferência.",
    });
  };

  const selectedProperty = properties?.find((p) => p.id === propertyId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold" data-testid="heading-social-posts">
          Gerador de Posts Sociais
        </h1>
        <p className="text-muted-foreground">
          Crie automaticamente posts otimizados para Facebook, Instagram e WhatsApp
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Selecione um Imóvel</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Select value={propertyId} onValueChange={setPropertyId} data-testid="select-property">
            <SelectTrigger>
              <SelectValue placeholder="Escolha um imóvel..." />
            </SelectTrigger>
            <SelectContent>
              {isLoadingProperties ? (
                <SelectItem value="">Carregando...</SelectItem>
              ) : !properties || properties.length === 0 ? (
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

          {selectedProperty && (
            <div className="grid gap-2 p-4 bg-muted rounded-lg">
              <div>
                <p className="text-sm text-muted-foreground">Localização</p>
                <p className="font-medium">{selectedProperty.city}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Tipo</p>
                <p className="font-medium">{selectedProperty.propertyType}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Preço</p>
                <p className="font-medium">€{selectedProperty.price}</p>
              </div>
            </div>
          )}

          <Button
            onClick={() => generateMutation.mutate()}
            disabled={!propertyId || generateMutation.isPending}
            className="w-full"
            data-testid="button-generate-posts"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            {generateMutation.isPending ? "Gerando..." : "Gerar Posts"}
          </Button>
        </CardContent>
      </Card>

      {posts.length > 0 && (
        <div className="grid gap-4">
          {posts.map((post, index) => {
            const Icon = platformIcons[post.platform as keyof typeof platformIcons] || Copy;
            const colorClass = platformColors[post.platform as keyof typeof platformColors] || "bg-gray-600/10 text-gray-600";

            return (
              <Card key={index} data-testid={`post-card-${post.platform}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icon className="h-5 w-5" />
                      <CardTitle className="text-base">{post.platform}</CardTitle>
                    </div>
                    <Badge className={colorClass}>{post.platform}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Textarea
                    value={post.content}
                    readOnly
                    className="min-h-[120px] resize-none"
                    data-testid={`textarea-post-${post.platform}`}
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => handleCopyToClipboard(post.content)}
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
                      Publicar
                    </Button>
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
