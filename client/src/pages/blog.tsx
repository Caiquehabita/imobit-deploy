import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Newspaper, TrendingUp, ArrowLeft, Calendar, Clock, ArrowRight, BookOpen } from "lucide-react";
import type { BlogPost } from "@shared/schema";

function timeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 60) return `ha ${diffMins} min`;
  if (diffHours < 24) return `ha ${diffHours}h`;
  if (diffDays === 1) return "ontem";
  if (diffDays < 30) return `ha ${diffDays} dias`;
  return date.toLocaleDateString("pt-PT");
}

function CategoryBadge({ category, className }: { category: string; className?: string }) {
  if (category === "guia") {
    return (
      <Badge variant="outline" className={`w-fit border-amber-500 text-amber-600 dark:text-amber-400 ${className || ""}`}>
        <BookOpen className="h-3 w-3 mr-1" /> Guia do Comprador
      </Badge>
    );
  }
  if (category === "pulso") {
    return (
      <Badge variant="default" className={`w-fit ${className || ""}`}>
        <Newspaper className="h-3 w-3 mr-1" /> Pulso Imobiliario
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className={`w-fit ${className || ""}`}>
      <TrendingUp className="h-3 w-3 mr-1" /> Radar do Mercado
    </Badge>
  );
}

export default function Blog() {
  const [activeCategory, setActiveCategory] = useState<string | undefined>(undefined);

  useEffect(() => {
    const existing = document.getElementById("soro-blog-script");
    if (existing) existing.remove();

    const p = new URLSearchParams(window.location.search);
    let u = "https://app.trysoro.com/api/embed/1456fef5-f5fb-4b3d-bb30-adf1ff9060ec";
    if (p.get("post")) u += "?post=" + encodeURIComponent(p.get("post")!);

    const s = document.createElement("script");
    s.id = "soro-blog-script";
    s.src = u;
    s.async = true;

    const container = document.getElementById("soro-blog");
    if (container) container.after(s);

    return () => {
      const script = document.getElementById("soro-blog-script");
      if (script) script.remove();
    };
  }, []);

  const { data: posts = [], isLoading } = useQuery<BlogPost[]>({
    queryKey: activeCategory ? [`/api/blog?category=${activeCategory}`] : ["/api/blog"],
  });

  const { data: allPosts = [] } = useQuery<BlogPost[]>({
    queryKey: ["/api/blog"],
  });

  const featuredPost = posts[0];
  const restPosts = posts.slice(1);

  return (
    <div className="min-h-screen bg-background">
      {allPosts.length > 0 && (
        <div className="overflow-hidden border-b bg-primary/5">
          <div className="animate-ticker flex whitespace-nowrap py-2">
            {[...allPosts, ...allPosts].map((post, i) => (
              <Link key={`${post.id}-${i}`} href={`/blog/${post.id}`}>
                <span
                  className="inline-flex items-center gap-2 px-6 text-sm cursor-pointer hover:text-primary transition-colors"
                  data-testid={`link-ticker-post-${post.id}-${i}`}
                >
                  <span className="text-primary font-bold">
                    {post.category === "pulso" ? "PULSO" : post.category === "guia" ? "GUIA" : "RADAR"}
                  </span>
                  <span className="text-muted-foreground">|</span>
                  <span className="text-foreground/80">{post.title}</span>
                  <span className="text-muted-foreground text-xs">
                    {post.createdAt ? timeAgo(post.createdAt) : ""}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <style>{`
        @keyframes ticker {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-ticker {
          animation: ticker 160s linear infinite;
        }
        .animate-ticker:hover {
          animation-play-state: paused;
        }
      `}</style>

      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="icon" data-testid="button-back-home">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-xl font-bold" data-testid="text-blog-title">
                Blog Imobit
              </h1>
              <p className="text-sm text-muted-foreground">
                Noticias e Analises do Mercado Imobiliario
              </p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button
              variant={activeCategory === undefined ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveCategory(undefined)}
              data-testid="button-filter-all"
            >
              Todos
            </Button>
            <Button
              variant={activeCategory === "pulso" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveCategory("pulso")}
              data-testid="button-filter-pulso"
            >
              <Newspaper className="h-4 w-4 mr-1" />
              Pulso Imobiliario
            </Button>
            <Button
              variant={activeCategory === "radar" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveCategory("radar")}
              data-testid="button-filter-radar"
            >
              <TrendingUp className="h-4 w-4 mr-1" />
              Radar do Mercado
            </Button>
            <Button
              variant={activeCategory === "guia" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveCategory("guia")}
              data-testid="button-filter-guia"
            >
              <BookOpen className="h-4 w-4 mr-1" />
              Guia do Comprador
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div id="soro-blog" className="mb-8" />

        {isLoading ? (
          <div className="space-y-6">
            <Card className="overflow-visible animate-pulse">
              <div className="h-80 bg-muted rounded-t-md" />
              <div className="p-6 space-y-3">
                <div className="h-6 bg-muted rounded w-3/4" />
                <div className="h-4 bg-muted rounded w-full" />
              </div>
            </Card>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="overflow-visible animate-pulse">
                  <div className="h-48 bg-muted rounded-t-md" />
                  <div className="p-4 space-y-3">
                    <div className="h-4 bg-muted rounded w-3/4" />
                    <div className="h-3 bg-muted rounded w-full" />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-20">
            <Newspaper className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2" data-testid="text-no-posts">
              Ainda nao ha artigos
            </h2>
            <p className="text-muted-foreground">
              Os artigos sao gerados automaticamente todos os dias. Volte em breve!
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {featuredPost && (
              <Link href={`/blog/${featuredPost.id}`}>
                <Card
                  className="overflow-visible cursor-pointer hover-elevate transition-all duration-200 group"
                  data-testid={`card-featured-post-${featuredPost.id}`}
                >
                  <div className="grid md:grid-cols-2">
                    <div className="relative overflow-hidden rounded-t-md md:rounded-l-md md:rounded-tr-none">
                      <img
                        src={featuredPost.imageUrl || "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&auto=format&fit=crop"}
                        alt={featuredPost.title}
                        className="w-full h-64 md:h-80 object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                      <div className="absolute top-4 left-4">
                        <Badge variant="default" className="text-xs">
                          Destaque
                        </Badge>
                      </div>
                    </div>
                    <div className="p-6 flex flex-col justify-center gap-3">
                      <CategoryBadge category={featuredPost.category} />
                      <h2 className="text-xl md:text-2xl font-bold leading-tight" data-testid={`text-featured-title-${featuredPost.id}`}>
                        {featuredPost.title}
                      </h2>
                      <p className="text-muted-foreground text-sm line-clamp-3">
                        {featuredPost.summary}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {featuredPost.createdAt ? new Date(featuredPost.createdAt).toLocaleDateString("pt-PT") : ""}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {featuredPost.createdAt ? timeAgo(featuredPost.createdAt) : ""}
                        </span>
                      </div>
                      <span className="text-primary text-sm font-medium flex items-center gap-1 mt-2">
                        Ler artigo <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </div>
                </Card>
              </Link>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {restPosts.map((post) => (
                <Link key={post.id} href={`/blog/${post.id}`}>
                  <Card
                    className="overflow-visible cursor-pointer hover-elevate transition-all duration-200 group h-full"
                    data-testid={`card-blog-post-${post.id}`}
                  >
                    <div className="relative overflow-hidden rounded-t-md">
                      <img
                        src={post.imageUrl || "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=600&auto=format&fit=crop"}
                        alt={post.title}
                        className="w-full h-48 object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                      <div className="absolute top-3 left-3">
                        <CategoryBadge category={post.category} />
                      </div>
                    </div>
                    <div className="p-4 space-y-2">
                      <h3 className="font-semibold text-sm leading-tight line-clamp-2" data-testid={`text-post-title-${post.id}`}>
                        {post.title}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {post.summary}
                      </p>
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground pt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {post.createdAt ? new Date(post.createdAt).toLocaleDateString("pt-PT") : ""}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {post.createdAt ? timeAgo(post.createdAt) : ""}
                        </span>
                      </div>
                      {post.tags && Array.isArray(post.tags) && (post.tags as string[]).length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {(post.tags as string[]).slice(0, 3).map((tag) => (
                            <Badge key={tag} variant="outline" className="text-[10px] px-1.5 py-0">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t py-6">
        <div className="max-w-6xl mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>Blog Imobit - Noticias e analises do mercado imobiliario portugues, com foco em Setubal e Margem Sul.</p>
          <div className="flex justify-center gap-4 mt-3 flex-wrap">
            <Link href="/" className="hover:text-foreground transition-colors">Inicio</Link>
            <span>|</span>
            <Link href="/catalog" className="hover:text-foreground transition-colors">Catalogo</Link>
            <span>|</span>
            <button
              onClick={() => window.open("https://wa.me/351910603386?text=Ola! Vi o blog e gostaria de mais informacoes.", "_blank")}
              className="hover:text-foreground transition-colors"
              data-testid="button-blog-whatsapp"
            >
              WhatsApp
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
