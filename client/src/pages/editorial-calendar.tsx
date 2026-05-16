import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Calendar, CheckCircle2, Clock, AlertCircle, Send, RefreshCw,
  ChevronDown, ChevronUp, Eye, Edit2, X, Check,
} from "lucide-react";
import { SiFacebook } from "react-icons/si";

type EditorialPost = {
  id: string;
  dayNumber: number;
  postDate: string;
  dayOfWeek: string;
  pilar: string;
  format: string;
  title: string;
  copyText: string;
  hashtags: string;
  visualNotes: string;
  postingTime: string;
  status: "pending" | "posting" | "posted" | "failed";
  facebookPostId: string | null;
  imageUrl: string | null;
  postedAt: string | null;
  errorMessage: string | null;
};

const PILAR_COLORS: Record<string, string> = {
  Mercado: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  Educativo: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  Marca: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  Imoveis: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
  Engagement: "bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-300",
  Noticias: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

function StatusBadge({ status }: { status: string }) {
  if (status === "posted") return (
    <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 no-default-hover-elevate">
      <CheckCircle2 className="h-3 w-3 mr-1" /> Publicado
    </Badge>
  );
  if (status === "pending") return (
    <Badge className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 no-default-hover-elevate">
      <Clock className="h-3 w-3 mr-1" /> Pendente
    </Badge>
  );
  if (status === "posting") return (
    <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300 no-default-hover-elevate">
      <RefreshCw className="h-3 w-3 mr-1 animate-spin" /> A publicar...
    </Badge>
  );
  if (status === "failed") return (
    <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 no-default-hover-elevate">
      <AlertCircle className="h-3 w-3 mr-1" /> Falhou
    </Badge>
  );
  return null;
}

function PostCard({ post }: { post: EditorialPost }) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editCopy, setEditCopy] = useState(post.copyText);
  const { toast } = useToast();
  const qc = useQueryClient();

  const publishMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/editorial/${post.id}/publish`, {}),
    onSuccess: () => {
      toast({ title: "Post publicado no Facebook!" });
      qc.invalidateQueries({ queryKey: ["/api/editorial"] });
    },
    onError: (e: any) => {
      toast({ title: "Erro ao publicar", description: e.message, variant: "destructive" });
    },
  });

  const resetMutation = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/editorial/${post.id}/reset`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/editorial"] });
    },
  });

  const saveMutation = useMutation({
    mutationFn: () => apiRequest("PATCH", `/api/editorial/${post.id}`, { copyText: editCopy }),
    onSuccess: () => {
      toast({ title: "Post atualizado" });
      setEditing(false);
      qc.invalidateQueries({ queryKey: ["/api/editorial"] });
    },
  });

  const isToday = (() => {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, "0");
    const month = String(now.getMonth() + 1).padStart(2, "0");
    return `${day}/${month}` === post.postDate;
  })();

  const isPast = (() => {
    const [d, m] = post.postDate.split("/").map(Number);
    const postD = new Date(2026, m - 1, d);
    const now = new Date();
    return postD < new Date(now.getFullYear(), now.getMonth(), now.getDate());
  })();

  return (
    <Card className={`transition-all ${isToday ? "border-primary" : ""} ${post.status === "posted" ? "opacity-75" : ""}`}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono text-muted-foreground w-6 text-right">{post.dayNumber}</span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm">{post.postDate} {post.dayOfWeek && `(${post.dayOfWeek})`}</span>
                {isToday && <Badge className="bg-primary text-primary-foreground no-default-hover-elevate text-xs">Hoje</Badge>}
                <StatusBadge status={post.status} />
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{post.postingTime && `${post.postingTime} •`} {post.format}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`text-xs px-2 py-0.5 rounded-md font-medium ${PILAR_COLORS[post.pilar] || "bg-slate-100 text-slate-700"}`}>
              {post.pilar}
            </span>
            <Button size="icon" variant="ghost" onClick={() => setExpanded((v) => !v)} data-testid={`button-expand-${post.id}`}>
              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
          </div>
        </div>
        <CardTitle className="text-sm font-medium leading-snug mt-1">{post.title}</CardTitle>
      </CardHeader>

      {expanded && (
        <CardContent className="pt-0 space-y-3">
          {editing ? (
            <div className="space-y-2">
              <Textarea
                value={editCopy}
                onChange={(e) => setEditCopy(e.target.value)}
                className="text-sm min-h-32"
                data-testid={`textarea-copy-${post.id}`}
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} data-testid={`button-save-${post.id}`}>
                  <Check className="h-3 w-3 mr-1" /> Guardar
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setEditing(false); setEditCopy(post.copyText); }}>
                  <X className="h-3 w-3 mr-1" /> Cancelar
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-muted/40 rounded-md p-3 relative">
              <pre className="text-xs whitespace-pre-wrap font-sans leading-relaxed">{post.copyText}</pre>
              <Button size="icon" variant="ghost" className="absolute top-1 right-1 h-6 w-6" onClick={() => setEditing(true)} data-testid={`button-edit-${post.id}`}>
                <Edit2 className="h-3 w-3" />
              </Button>
            </div>
          )}

          {post.hashtags && (
            <p className="text-xs text-blue-600 dark:text-blue-400 font-mono">{post.hashtags}</p>
          )}

          {post.visualNotes && (
            <div className="flex gap-2 items-start">
              <Eye className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
              <p className="text-xs text-muted-foreground italic">{post.visualNotes}</p>
            </div>
          )}

          {post.imageUrl && (
            <img src={post.imageUrl} alt="Imagem gerada" className="rounded-md w-full max-h-48 object-cover" />
          )}

          {post.facebookPostId && (
            <a
              href={`https://www.facebook.com/${post.facebookPostId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-600 flex items-center gap-1 hover:underline"
            >
              <SiFacebook className="h-3 w-3" /> Ver no Facebook
            </a>
          )}

          {post.errorMessage && (
            <p className="text-xs text-red-600 bg-red-50 dark:bg-red-900/20 rounded p-2">{post.errorMessage}</p>
          )}

          <div className="flex gap-2 flex-wrap pt-1">
            {post.status !== "posted" && (
              <Button
                size="sm"
                onClick={() => publishMutation.mutate()}
                disabled={publishMutation.isPending}
                data-testid={`button-publish-${post.id}`}
              >
                <SiFacebook className="h-3.5 w-3.5 mr-1.5" />
                {publishMutation.isPending ? "A publicar..." : "Publicar agora"}
              </Button>
            )}
            {(post.status === "posted" || post.status === "failed") && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => resetMutation.mutate()}
                disabled={resetMutation.isPending}
                data-testid={`button-reset-${post.id}`}
              >
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Repor
              </Button>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  );
}

export default function EditorialCalendarPage() {
  const [filter, setFilter] = useState<"all" | "pending" | "posted" | "today">("all");
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: posts = [], isLoading } = useQuery<EditorialPost[]>({
    queryKey: ["/api/editorial"],
  });

  const todayDate = (() => {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  })();

  const filtered = posts.filter((p) => {
    if (filter === "pending") return p.status === "pending" || p.status === "failed";
    if (filter === "posted") return p.status === "posted";
    if (filter === "today") return p.postDate === todayDate;
    return true;
  });

  const stats = {
    total: posts.length,
    posted: posts.filter((p) => p.status === "posted").length,
    pending: posts.filter((p) => p.status === "pending").length,
    failed: posts.filter((p) => p.status === "failed").length,
  };

  return (
    <div className="min-h-screen bg-background p-4 sm:p-6">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-1">
            <Calendar className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-bold">Calendario Editorial 2026</h1>
          </div>
          <p className="text-sm text-muted-foreground">30 posts de 13 Marco a 11 Abril — publicacao automatica no horario definido</p>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-green-600">{stats.posted}</div>
              <div className="text-xs text-muted-foreground">Publicados</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-slate-600 dark:text-slate-300">{stats.pending}</div>
              <div className="text-xs text-muted-foreground">Pendentes</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-red-600">{stats.failed}</div>
              <div className="text-xs text-muted-foreground">Falharam</div>
            </CardContent>
          </Card>
        </div>

        <div className="flex gap-2 mb-4 flex-wrap">
          {(["all", "today", "pending", "posted"] as const).map((f) => (
            <Button
              key={f}
              size="sm"
              variant={filter === f ? "default" : "outline"}
              onClick={() => setFilter(f)}
              data-testid={`button-filter-${f}`}
            >
              {f === "all" ? "Todos" : f === "today" ? "Hoje" : f === "pending" ? "Pendentes" : "Publicados"}
              {f !== "all" && (
                <span className="ml-1.5 text-xs opacity-70">
                  {f === "today" ? posts.filter(p => p.postDate === todayDate).length
                    : f === "pending" ? stats.pending
                    : stats.posted}
                </span>
              )}
            </Button>
          ))}
          {stats.failed > 0 && (
            <Button
              size="sm"
              variant="outline"
              className="text-red-600 border-red-300"
              onClick={async () => {
                try {
                  await apiRequest("POST", "/api/editorial/reset-failed", {});
                  qc.invalidateQueries({ queryKey: ["/api/editorial"] });
                  toast({ title: `${stats.failed} posts falhados resetados` });
                } catch (e: any) {
                  toast({ title: "Erro", description: e.message, variant: "destructive" });
                }
              }}
              data-testid="button-reset-all-failed"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Resetar {stats.failed} falhados
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">A carregar calendario...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">Nenhum post nesta categoria</div>
        ) : (
          <div className="space-y-3">
            {filtered.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
