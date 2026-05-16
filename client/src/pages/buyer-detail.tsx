import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useState } from "react";
import { 
  ArrowLeft, 
  Phone, 
  Mail, 
  MapPin, 
  Home, 
  Euro, 
  Bed, 
  Target, 
  Send, 
  FileText,
  MessageCircle,
  CheckCircle,
  Clock,
  RefreshCw
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Buyer, Property } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useParams } from "wouter";

interface MatchResult {
  id?: string;
  property: Property;
  score: number;
  matchDetails: {
    locationMatch: number;
    priceMatch: number;
    bedroomsMatch: number;
    typeMatch: number;
  };
  status?: string;
  sentVia?: string;
  sentAt?: string;
}

interface MatchResponse {
  buyer: Buyer;
  matches: MatchResult[];
  totalFound: number;
  returned: number;
}

export default function BuyerDetail() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const [sendingTo, setSendingTo] = useState<string | null>(null);

  const { data: buyer, isLoading: buyerLoading } = useQuery<Buyer>({
    queryKey: ["/api/buyers", id],
    enabled: !!id,
  });

  const { data: matchData, isLoading: matchesLoading, refetch: refetchMatches } = useQuery<MatchResponse>({
    queryKey: ["/api/matches", id],
    queryFn: async () => {
      const response = await apiRequest("POST", `/api/matches/${id}`, { minScore: 30, limit: 20 });
      return response.json();
    },
    enabled: !!id,
  });

  const sendWhatsAppMutation = useMutation({
    mutationFn: async ({ propertyId, phone }: { propertyId: string; phone: string }) => {
      return await apiRequest("POST", `/api/properties/${propertyId}/send-whatsapp`, {
        phone,
        includePdf: true,
      });
    },
    onSuccess: () => {
      toast({
        title: "Enviado com sucesso!",
        description: "A propriedade foi enviada via WhatsApp.",
      });
      setSendingTo(null);
      refetchMatches();
    },
    onError: () => {
      toast({
        title: "Erro ao enviar",
        description: "Nao foi possível enviar via WhatsApp.",
        variant: "destructive",
      });
      setSendingTo(null);
    },
  });

  const formatCurrency = (value: number | null | undefined) => {
    if (!value) return "-";
    return new Intl.NumberFormat("pt-PT", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(value);
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600";
    if (score >= 60) return "text-blue-600";
    if (score >= 40) return "text-yellow-600";
    return "text-red-600";
  };

  const getScoreBadgeVariant = (score: number): "default" | "secondary" | "destructive" | "outline" => {
    if (score >= 80) return "default";
    if (score >= 60) return "secondary";
    return "outline";
  };

  if (buyerLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!buyer) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-semibold">Comprador nao encontrado</h2>
        <Button asChild className="mt-4">
          <Link href="/buyers">Voltar</Link>
        </Button>
      </div>
    );
  }

  const matches = matchData?.matches || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild data-testid="button-back">
          <Link href="/buyers">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-semibold" data-testid="text-buyer-name">{buyer.name}</h1>
          <p className="text-muted-foreground">Perfil de comprador e imoveis compatíveis</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5" />
              Perfil do Comprador
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <span>{buyer.phone}</span>
              </div>
              {buyer.email && (
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{buyer.email}</span>
                </div>
              )}
            </div>

            <div className="border-t pt-4 space-y-3">
              <h4 className="font-medium text-sm text-muted-foreground">Preferencias</h4>
              {buyer.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-blue-500" />
                  <span>{buyer.location}</span>
                </div>
              )}
              {buyer.propertyType && (
                <div className="flex items-center gap-2">
                  <Home className="h-4 w-4 text-green-500" />
                  <span className="capitalize">{buyer.propertyType}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Euro className="h-4 w-4 text-yellow-500" />
                <span>{formatCurrency(buyer.priceMin)} - {formatCurrency(buyer.priceMax)}</span>
              </div>
              {buyer.bedroomsMin && (
                <div className="flex items-center gap-2">
                  <Bed className="h-4 w-4 text-purple-500" />
                  <span>Mínimo {buyer.bedroomsMin} quartos</span>
                </div>
              )}
            </div>

            {buyer.notes && (
              <div className="border-t pt-4">
                <h4 className="font-medium text-sm text-muted-foreground mb-2">Notas</h4>
                <p className="text-sm">{buyer.notes}</p>
              </div>
            )}

            <div className="border-t pt-4">
              <Badge variant={buyer.status === "active" ? "default" : "secondary"}>
                {buyer.status === "active" ? "Ativo" : buyer.status === "matched" ? "Com Matches" : "Inativo"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Imoveis Compatíveis</CardTitle>
              <CardDescription>
                {matchData ? `${matchData.totalFound} imoveis encontrados` : "Carregando..."}
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetchMatches()} disabled={matchesLoading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${matchesLoading ? "animate-spin" : ""}`} />
              Atualizar
            </Button>
          </CardHeader>
          <CardContent>
            {matchesLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : matches.length === 0 ? (
              <div className="text-center py-12">
                <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium">Nenhum imovel compatível</h3>
                <p className="text-muted-foreground">
                  Nao encontramos imoveis que correspondam as preferencias
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {matches.map((match, index) => (
                  <Card key={match.property.id} className="hover-elevate" data-testid={`card-match-${index}`}>
                    <CardContent className="p-4">
                      <div className="flex gap-4">
                        <div className="w-24 h-24 rounded-lg overflow-hidden flex-shrink-0">
                          <img
                            src={(Array.isArray(match.property.images) && match.property.images[0]) || "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=200"}
                            alt={match.property.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-semibold truncate">{match.property.title}</h4>
                              <p className="text-sm text-muted-foreground flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {match.property.location}
                              </p>
                            </div>
                            <Badge variant={getScoreBadgeVariant(match.score)} className={getScoreColor(match.score)}>
                              {match.score}% Match
                            </Badge>
                          </div>
                          
                          <div className="flex flex-wrap gap-2 mt-2">
                            <Badge variant="outline" className="text-xs">
                              {formatCurrency(match.property.price)}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              T{match.property.bedrooms}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {match.property.area}m2
                            </Badge>
                          </div>

                          <div className="mt-3 grid grid-cols-4 gap-2">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="space-y-1">
                                  <div className="flex justify-between text-xs">
                                    <span>Loc</span>
                                    <span>{match.matchDetails.locationMatch}%</span>
                                  </div>
                                  <Progress value={match.matchDetails.locationMatch} className="h-1" />
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>Localizacao: {match.matchDetails.locationMatch}%</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="space-y-1">
                                  <div className="flex justify-between text-xs">
                                    <span>Preco</span>
                                    <span>{match.matchDetails.priceMatch}%</span>
                                  </div>
                                  <Progress value={match.matchDetails.priceMatch} className="h-1" />
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>Preco: {match.matchDetails.priceMatch}%</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="space-y-1">
                                  <div className="flex justify-between text-xs">
                                    <span>Quartos</span>
                                    <span>{match.matchDetails.bedroomsMatch}%</span>
                                  </div>
                                  <Progress value={match.matchDetails.bedroomsMatch} className="h-1" />
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>Quartos: {match.matchDetails.bedroomsMatch}%</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="space-y-1">
                                  <div className="flex justify-between text-xs">
                                    <span>Tipo</span>
                                    <span>{match.matchDetails.typeMatch}%</span>
                                  </div>
                                  <Progress value={match.matchDetails.typeMatch} className="h-1" />
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>Tipo: {match.matchDetails.typeMatch}%</TooltipContent>
                            </Tooltip>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            asChild
                            data-testid={`button-view-property-${match.property.id}`}
                          >
                            <Link href={`/properties/${match.property.id}`}>
                              <FileText className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => {
                              setSendingTo(match.property.id);
                              sendWhatsAppMutation.mutate({
                                propertyId: match.property.id,
                                phone: buyer.phone,
                              });
                            }}
                            disabled={sendingTo === match.property.id}
                            data-testid={`button-send-whatsapp-${match.property.id}`}
                          >
                            {sendingTo === match.property.id ? (
                              <Clock className="h-4 w-4 animate-spin" />
                            ) : match.status === "sent" ? (
                              <CheckCircle className="h-4 w-4" />
                            ) : (
                              <MessageCircle className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
