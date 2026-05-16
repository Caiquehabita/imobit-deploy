import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  TrendingUp,
  Settings,
  RefreshCw,
  Zap,
  Image,
} from "lucide-react";
import { SiFacebook, SiInstagram } from "react-icons/si";

interface PostResult {
  platform: string;
  success: boolean;
  postId?: string;
  error?: string;
}

interface SocialPostLog {
  id: string;
  type: "property" | "viral";
  propertyId?: string;
  propertyTitle?: string;
  headline?: string;
  platforms: PostResult[];
  imageUrl?: string;
  createdAt: string;
}

interface ScheduleItem {
  hour: number;
  type: "property" | "viral";
  label: string;
  nextPost: string;
}

interface SocialStatus {
  enabled: boolean;
  facebookConfigured: boolean;
  instagramConfigured: boolean;
  totalPosts: number;
  lastPost: SocialPostLog | null;
  schedule?: ScheduleItem[];
}

interface Property {
  id: string;
  title: string;
  images?: string[];
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "agora";
  if (mins < 60) return `${mins}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

export default function SocialAutoPost() {
  const { toast } = useToast();
  const [postType, setPostType] = useState<"property" | "viral">("property");
  const [selectedProperty, setSelectedProperty] = useState("");

  const { data: status, isLoading: statusLoading } = useQuery<SocialStatus>({
    queryKey: ["/api/social-autopost/status"],
  });

  const { data: history, isLoading: historyLoading } = useQuery<SocialPostLog[]>({
    queryKey: ["/api/social-autopost/history"],
  });

  const { data: properties } = useQuery<Property[]>({
    queryKey: ["/api/properties"],
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      const body: Record<string, string> = { type: postType };
      if (postType === "property" && selectedProperty) {
        body.propertyId = selectedProperty;
      }
      const res = await apiRequest("POST", "/api/social-autopost/publish", body);
      return res.json();
    },
    onSuccess: (data) => {
      const fbResult = data.platforms?.find((p: PostResult) => p.platform === "facebook");
      const igResult = data.platforms?.find((p: PostResult) => p.platform === "instagram");
      toast({
        title: "Publicado!",
        description: `Facebook: ${fbResult?.success ? "OK" : fbResult?.error || "N/A"} | Instagram: ${igResult?.success ? "OK" : igResult?.error || "N/A"}`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/social-autopost/history"] });
      queryClient.invalidateQueries({ queryKey: ["/api/social-autopost/status"] });
    },
    onError: (err: Error) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  const fbOk = status?.facebookConfigured;
  const igOk = status?.instagramConfigured;

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-3xl font-semibold">Auto-Post Redes Sociais</h1>
        <p className="text-muted-foreground">
          3 publicacoes diarias no Facebook: 9h (imovel), 11h (post viral), 16h (imovel) - hora de Portugal
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Estado</CardTitle>
            <Settings className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statusLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="space-y-2">
                <Badge variant={status?.enabled ? "default" : "destructive"} data-testid="badge-autopost-status">
                  {status?.enabled ? "Ativo" : "Inativo"}
                </Badge>
                {!status?.enabled && (
                  <p className="text-xs text-muted-foreground">
                    Configure as variaveis de ambiente para ativar
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Plataformas</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statusLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <SiFacebook className="h-4 w-4 text-blue-600" />
                  <span className="text-sm">Facebook</span>
                  {fbOk ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600 ml-auto" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-red-500 ml-auto" />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <SiInstagram className="h-4 w-4 text-pink-600" />
                  <span className="text-sm">Instagram</span>
                  {igOk ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600 ml-auto" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-red-500 ml-auto" />
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Publicacoes</CardTitle>
            <Send className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statusLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <>
                <div className="text-2xl font-bold" data-testid="stat-total-posts">
                  {status?.totalPosts || 0}
                </div>
                {status?.lastPost && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Ultimo: {timeAgo(status.lastPost.createdAt)}
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {status?.schedule && status.schedule.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Horario Diario (Hora de Portugal)
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              3 publicacoes automaticas por dia no Facebook
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-3">
              {status.schedule.map((s) => (
                <div
                  key={s.hour}
                  className="flex items-center gap-3 p-3 rounded-md bg-muted/50"
                  data-testid={`schedule-${s.hour}h`}
                >
                  <div className="flex items-center justify-center h-10 w-10 rounded-md bg-primary/10 text-primary font-bold text-sm shrink-0">
                    {s.hour}h
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{s.label}</p>
                    <p className="text-xs text-muted-foreground">
                      Proxima: {s.nextPost}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="h-5 w-5" />
            Publicar Agora
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Publique manualmente um imovel ou post viral no Facebook. A automacao diaria publica 3 posts: 9h e 16h (imovel) + 11h (post viral).
          </p>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {!status?.enabled && (
              <div className="p-4 rounded-md bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/30">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-200">Configuracao Necessaria</p>
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                  Adicione as seguintes variaveis de ambiente:
                </p>
                <ul className="text-xs text-amber-700 dark:text-amber-300 mt-2 space-y-1 list-disc list-inside">
                  <li><code>FACEBOOK_PAGE_ACCESS_TOKEN</code> — Token de acesso da Pagina Facebook</li>
                  <li><code>FACEBOOK_PAGE_ID</code> — ID da Pagina Facebook</li>
                  <li><code>INSTAGRAM_BUSINESS_ACCOUNT_ID</code> — ID da conta Instagram Business (opcional)</li>
                </ul>
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-2">
                  Crie uma app em developers.facebook.com, adicione as permissoes pages_manage_posts, pages_read_engagement e instagram_basic, instagram_content_publish.
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 space-y-1.5">
                <label className="text-sm font-medium">Tipo de Post</label>
                <Select value={postType} onValueChange={(v) => setPostType(v as "property" | "viral")}>
                  <SelectTrigger data-testid="select-post-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="property">
                      <span className="flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5" />
                        Imovel do Catalogo
                      </span>
                    </SelectItem>
                    <SelectItem value="viral">
                      <span className="flex items-center gap-2">
                        <TrendingUp className="h-3.5 w-3.5" />
                        Post Viral (Noticias)
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {postType === "property" && (
                <div className="flex-1 space-y-1.5">
                  <label className="text-sm font-medium">Imovel</label>
                  <Select value={selectedProperty} onValueChange={setSelectedProperty}>
                    <SelectTrigger data-testid="select-property-autopost">
                      <SelectValue placeholder="Selecione um imovel" />
                    </SelectTrigger>
                    <SelectContent>
                      {properties?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <Button
              onClick={() => publishMutation.mutate()}
              disabled={publishMutation.isPending || !status?.enabled || (postType === "property" && !selectedProperty)}
              className="w-full sm:w-auto"
              data-testid="button-publish-social"
            >
              {publishMutation.isPending ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  A publicar...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Publicar no Facebook e Instagram
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Historico de Publicacoes
          </CardTitle>
        </CardHeader>
        <CardContent>
          {historyLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : !history || history.length === 0 ? (
            <div className="text-center py-8">
              <Image className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">Nenhuma publicacao ainda</p>
              <p className="text-xs text-muted-foreground mt-1">
                As publicacoes automaticas e manuais aparecera aqui
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((post) => (
                <div
                  key={post.id}
                  className="flex items-start gap-4 p-3 rounded-md bg-muted/50"
                  data-testid={`post-log-${post.id}`}
                >
                  {post.imageUrl && (
                    <img
                      src={post.imageUrl}
                      alt=""
                      className="h-16 w-16 rounded-md object-cover shrink-0"
                      onError={(e) => { e.currentTarget.style.display = "none"; }}
                    />
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={post.type === "viral" ? "destructive" : "secondary"}>
                        {post.type === "viral" ? "Viral" : "Imovel"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{timeAgo(post.createdAt)}</span>
                    </div>
                    <p className="text-sm font-medium line-clamp-1">
                      {post.propertyTitle || post.headline || "Post"}
                    </p>
                    <div className="flex items-center gap-3">
                      {post.platforms.map((p) => (
                        <div key={p.platform} className="flex items-center gap-1">
                          {p.platform === "facebook" ? (
                            <SiFacebook className="h-3 w-3 text-blue-600" />
                          ) : (
                            <SiInstagram className="h-3 w-3 text-pink-600" />
                          )}
                          {p.success ? (
                            <CheckCircle2 className="h-3 w-3 text-green-600" />
                          ) : (
                            <span className="text-xs text-red-500 line-clamp-1">{p.error?.slice(0, 40)}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
