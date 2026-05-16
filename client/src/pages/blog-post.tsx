import { useQuery } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Calendar, Newspaper, TrendingUp, Share2, BookOpen } from "lucide-react";
import type { BlogPost } from "@shared/schema";

interface ContentBlock {
  type: "heading" | "paragraph" | "list-item" | "numbered-item";
  level?: number;
  text: string;
}

function parseContent(content: string): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  const lines = content.split("\n");

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith("### ")) {
      blocks.push({ type: "heading", level: 3, text: trimmed.slice(4) });
    } else if (trimmed.startsWith("## ")) {
      blocks.push({ type: "heading", level: 2, text: trimmed.slice(3) });
    } else if (trimmed.startsWith("# ")) {
      blocks.push({ type: "heading", level: 1, text: trimmed.slice(2) });
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      blocks.push({ type: "list-item", text: trimmed.slice(2) });
    } else if (/^\d+\.\s/.test(trimmed)) {
      blocks.push({ type: "numbered-item", text: trimmed.replace(/^\d+\.\s/, "") });
    } else {
      blocks.push({ type: "paragraph", text: trimmed });
    }
  }
  return blocks;
}

function renderInlineMarkdown(text: string): (string | JSX.Element)[] {
  const cleaned = text.replace(/\[\d+\]/g, "");
  const parts: (string | JSX.Element)[] = [];
  let remaining = cleaned;
  let keyIdx = 0;

  while (remaining.length > 0) {
    const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
    const italicMatch = remaining.match(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/);
    const linkMatch = remaining.match(/\[([^\]]+)\]\(([^)]+)\)/);

    let earliest: { index: number; length: number; element: JSX.Element } | null = null;

    if (boldMatch && boldMatch.index !== undefined) {
      const idx = boldMatch.index;
      if (!earliest || idx < earliest.index) {
        earliest = {
          index: idx,
          length: boldMatch[0].length,
          element: <strong key={`b-${keyIdx++}`}>{boldMatch[1]}</strong>,
        };
      }
    }

    if (linkMatch && linkMatch.index !== undefined) {
      const idx = linkMatch.index;
      const href = linkMatch[2];
      const isSafe = /^https?:\/\//.test(href) || /^mailto:/.test(href);
      if (isSafe && (!earliest || idx < earliest.index)) {
        earliest = {
          index: idx,
          length: linkMatch[0].length,
          element: (
            <a key={`a-${keyIdx++}`} href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
              {linkMatch[1]}
            </a>
          ),
        };
      } else if (!isSafe && (!earliest || idx < earliest.index)) {
        earliest = {
          index: idx,
          length: linkMatch[0].length,
          element: <span key={`a-${keyIdx++}`}>{linkMatch[1]}</span>,
        };
      }
    }

    if (italicMatch && italicMatch.index !== undefined) {
      const idx = italicMatch.index;
      if (!earliest || idx < earliest.index) {
        earliest = {
          index: idx,
          length: italicMatch[0].length,
          element: <em key={`i-${keyIdx++}`}>{italicMatch[1]}</em>,
        };
      }
    }

    if (earliest) {
      if (earliest.index > 0) {
        parts.push(remaining.slice(0, earliest.index));
      }
      parts.push(earliest.element);
      remaining = remaining.slice(earliest.index + earliest.length);
    } else {
      parts.push(remaining);
      break;
    }
  }

  return parts;
}

export default function BlogPostPage() {
  const [, params] = useRoute("/blog/:id");
  const postId = params?.id;

  const { data: post, isLoading } = useQuery<BlogPost>({
    queryKey: ["/api/blog", postId],
    queryFn: async () => {
      const res = await fetch(`/api/blog/${postId}`);
      if (!res.ok) throw new Error("Post not found");
      return res.json();
    },
    enabled: !!postId,
  });

  const handleShare = () => {
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({ title: post?.title, url });
    } else {
      navigator.clipboard.writeText(url);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Artigo nao encontrado</p>
        <Link href="/blog">
          <Button variant="outline" data-testid="button-back-blog">
            <ArrowLeft className="h-4 w-4 mr-2" /> Voltar ao Blog
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <Link href="/blog">
            <Button variant="ghost" size="icon" data-testid="button-back-blog">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={handleShare} data-testid="button-share">
            <Share2 className="h-4 w-4 mr-1" /> Partilhar
          </Button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="relative rounded-md overflow-hidden mb-8">
          <img
            src={post.imageUrl || "/attached_assets/stock_images/blog_real_estate_1_1.jpg"}
            alt={post.title}
            className="w-full h-64 md:h-80 object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6">
            {post.category === "guia" ? (
              <Badge variant="outline" className="mb-3 border-amber-400 text-amber-300" data-testid="badge-post-category">
                <BookOpen className="h-3 w-3 mr-1" /> Guia do Comprador
              </Badge>
            ) : post.category === "pulso" ? (
              <Badge variant="default" className="mb-3" data-testid="badge-post-category">
                <Newspaper className="h-3 w-3 mr-1" /> Pulso Imobiliario
              </Badge>
            ) : (
              <Badge variant="secondary" className="mb-3" data-testid="badge-post-category">
                <TrendingUp className="h-3 w-3 mr-1" /> Radar do Mercado
              </Badge>
            )}
            <h1 className="text-2xl md:text-3xl font-bold text-white" data-testid="text-post-title">
              {post.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 mb-6 text-sm text-muted-foreground">
          <span className="flex items-center gap-1">
            <Calendar className="h-4 w-4" />
            {new Date(post.createdAt!).toLocaleDateString("pt-PT", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </span>
        </div>

        {post.summary && (
          <Card className="p-4 mb-8">
            <p className="text-muted-foreground italic" data-testid="text-post-summary">
              {post.summary}
            </p>
          </Card>
        )}

        <article
          className="max-w-none text-foreground leading-relaxed space-y-4"
          data-testid="text-post-content"
        >
          {(() => {
            let numCounter = 0;
            return parseContent(post.content).map((block, i) => {
              const inline = renderInlineMarkdown(block.text);
              if (block.type !== "numbered-item") numCounter = 0;
              if (block.type === "heading" && block.level === 1) {
                return <h2 key={i} className="text-2xl font-bold mt-8 mb-4">{inline}</h2>;
              }
              if (block.type === "heading" && block.level === 2) {
                return <h3 key={i} className="text-xl font-bold mt-6 mb-3">{inline}</h3>;
              }
              if (block.type === "heading" && block.level === 3) {
                return <h4 key={i} className="text-lg font-semibold mt-4 mb-2">{inline}</h4>;
              }
              if (block.type === "list-item") {
                return (
                  <div key={i} className="flex gap-2 ml-4">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary flex-shrink-0" />
                    <p>{inline}</p>
                  </div>
                );
              }
              if (block.type === "numbered-item") {
                numCounter++;
                return (
                  <div key={i} className="flex gap-2 ml-4">
                    <span className="text-muted-foreground font-medium min-w-[1.2rem]">{numCounter}.</span>
                    <p>{inline}</p>
                  </div>
                );
              }
              return <p key={i} className="mb-3">{inline}</p>;
            });
          })()}
        </article>

        {post.tags && Array.isArray(post.tags) && (post.tags as string[]).length > 0 && (
          <div className="flex flex-wrap gap-2 mt-8 pt-6 border-t">
            {(post.tags as string[]).map((tag) => (
              <Badge key={tag} variant="outline" data-testid={`badge-tag-${tag}`}>
                {tag}
              </Badge>
            ))}
          </div>
        )}

        <div className="mt-8 pt-6 border-t text-center">
          <p className="text-sm text-muted-foreground mb-4">
            Quer saber mais sobre imoveis na Margem Sul?
          </p>
          <div className="flex gap-3 justify-center flex-wrap">
            <Link href="/catalog">
              <Button data-testid="button-see-properties">
                Ver Imoveis
              </Button>
            </Link>
            <Button
              variant="outline"
              onClick={() => window.open("https://wa.me/351910603386?text=Ola! Vi o blog e gostaria de mais informacoes.", "_blank")}
              data-testid="button-whatsapp-blog"
            >
              Falar no WhatsApp
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
