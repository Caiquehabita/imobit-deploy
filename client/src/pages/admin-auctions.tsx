import { useQuery, useMutation } from "@tanstack/react-query";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";
import { Plus, Edit, LogOut, Gavel, Clock, DollarSign, MapPin, Home } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Property, Bid } from "@shared/schema";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AdminAuctions() {
  const { admin, logout, isAuthenticated, isLoading } = useAdminAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [editData, setEditData] = useState({
    auctionStartPrice: "",
    auctionEndDate: "",
  });

  const { data: properties, isLoading: isLoadingProperties } = useQuery<Property[]>({
    queryKey: ["/api/admin/properties"],
    enabled: isAuthenticated,
  });

  const { data: allBids } = useQuery<Bid[]>({
    queryKey: ["/api/admin/bids"],
    enabled: isAuthenticated,
  });

  const updateAuctionMutation = useMutation({
    mutationFn: async () => {
      if (!selectedProperty) throw new Error("Propriedade não selecionada");
      return await apiRequest("PATCH", `/api/admin/properties/${selectedProperty.id}/auction`, {
        isAuction: true,
        auctionStartPrice: parseInt(editData.auctionStartPrice),
        auctionEndDate: editData.auctionEndDate ? new Date(editData.auctionEndDate) : undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/properties"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auctions"] });
      toast({ title: "Leilão atualizado!", description: "Configurado com sucesso." });
      setSelectedProperty(null);
    },
    onError: () => {
      toast({ title: "Erro", description: "Não foi possível atualizar.", variant: "destructive" });
    },
  });

  if (!isAuthenticated && !isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Button onClick={() => setLocation("/admin/login")}>Fazer Login</Button>
      </div>
    );
  }

  const auctionProperties = properties?.filter((p) => p.isAuction) || [];
  const getBidsForProperty = (propertyId: string) => allBids?.filter((b) => b.propertyId === propertyId) || [];

  return (
    <div className="space-y-6 pb-8">
      <header className="bg-white dark:bg-neutral-900 border-b">
        <div className="max-w-7xl mx-auto px-4 py-6 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Gerenciar Leilões</h1>
            <p className="text-gray-600">Administre imóveis e licitações</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setLocation("/admin/auctions/new")} className="bg-green-600 hover:bg-green-700">
              <Plus className="h-4 w-4 mr-2" />
              Adicionar Leilão
            </Button>
            <Button variant="outline" onClick={() => setLocation("/admin/properties")}>
              <Home className="h-4 w-4 mr-2" />
              Imóveis
            </Button>
            <Button variant="outline" onClick={() => logout()}>
              <LogOut className="h-4 w-4 mr-2" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Gavel className="h-5 w-5 text-red-600" />
                Leilões Ativos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{auctionProperties.length}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <DollarSign className="h-5 w-5 text-green-600" />
                Total Licitado
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">
                €{allBids?.reduce((sum, bid) => sum + bid.bidAmount, 0).toLocaleString() || 0}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-5 w-5 text-blue-600" />
                Licitações
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{allBids?.length || 0}</p>
            </CardContent>
          </Card>
        </div>

        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Imóveis em Leilão</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingProperties ? (
              <div className="text-center py-8">Carregando...</div>
            ) : auctionProperties.length === 0 ? (
              <div className="text-center py-8 text-gray-600">Nenhum imóvel em leilão</div>
            ) : (
              <div className="space-y-4">
                {auctionProperties.map((property) => {
                  const bids = getBidsForProperty(property.id);
                  const highestBid = bids.length > 0 ? Math.max(...bids.map((b) => b.bidAmount)) : 0;

                  return (
                    <div key={property.id} className="border rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-neutral-900">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <h3 className="font-semibold text-lg mb-2">{property.title}</h3>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                            <div className="text-sm">
                              <p className="text-gray-600">Localização</p>
                              <p className="font-semibold flex items-center gap-1">
                                <MapPin className="h-4 w-4" />
                                {property.city}
                              </p>
                            </div>
                            <div className="text-sm">
                              <p className="text-gray-600">Preço Base</p>
                              <p className="font-semibold text-green-600">
                                €{property.auctionStartPrice?.toLocaleString()}
                              </p>
                            </div>
                            <div className="text-sm">
                              <p className="text-gray-600">Maior Lance</p>
                              <p className="font-semibold text-red-600">
                                €{highestBid.toLocaleString()}
                              </p>
                            </div>
                            <div className="text-sm">
                              <p className="text-gray-600">Licitações</p>
                              <p className="font-semibold">{bids.length}</p>
                            </div>
                          </div>
                          {property.auctionEndDate && (
                            <div className="text-sm text-gray-600">
                              <Clock className="h-4 w-4 inline mr-1" />
                              Encerra em: {new Date(property.auctionEndDate).toLocaleDateString("pt-PT")}
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedProperty(property);
                                  setEditData({
                                    auctionStartPrice: property.auctionStartPrice?.toString() || "",
                                    auctionEndDate: property.auctionEndDate
                                      ? new Date(property.auctionEndDate).toISOString().split("T")[0]
                                      : "",
                                  });
                                }}
                              >
                                <Edit className="h-4 w-4 mr-2" />
                                Editar
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Editar Leilão</DialogTitle>
                              </DialogHeader>
                              <div className="space-y-4">
                                <div>
                                  <Label>Preço Base (€)</Label>
                                  <Input
                                    type="number"
                                    value={editData.auctionStartPrice}
                                    onChange={(e) =>
                                      setEditData({ ...editData, auctionStartPrice: e.target.value })
                                    }
                                  />
                                </div>
                                <div>
                                  <Label>Data de Término</Label>
                                  <Input
                                    type="date"
                                    value={editData.auctionEndDate}
                                    onChange={(e) =>
                                      setEditData({ ...editData, auctionEndDate: e.target.value })
                                    }
                                  />
                                </div>
                                <Button
                                  onClick={() => updateAuctionMutation.mutate()}
                                  disabled={updateAuctionMutation.isPending}
                                  className="w-full"
                                >
                                  Salvar
                                </Button>
                              </div>
                            </DialogContent>
                          </Dialog>
                          <Button variant="outline" size="sm" onClick={() => setLocation(`/admin/properties/${property.id}/edit`)}>
                            Ver Imóvel
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {allBids && allBids.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Licitações Recentes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {allBids.slice(0, 20).map((bid) => {
                  const prop = properties?.find((p) => p.id === bid.propertyId);
                  return (
                    <div key={bid.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-neutral-900 rounded">
                      <div className="flex-1">
                        <p className="font-semibold">{prop?.title}</p>
                        <p className="text-sm text-gray-600">
                          <strong>{bid.phone}</strong> - €{bid.bidAmount.toLocaleString()}
                        </p>
                      </div>
                      <Badge variant="secondary">{new Date(bid.createdAt).toLocaleDateString("pt-PT")}</Badge>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
