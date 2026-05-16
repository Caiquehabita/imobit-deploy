import { useQuery, useMutation } from "@tanstack/react-query";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";
import { 
  Plus, 
  Edit, 
  Trash2, 
  LogOut, 
  Star, 
  Calendar, 
  Download, 
  Image as ImageIcon,
  Video,
  Eye,
  CheckCircle2,
  Clock,
  XCircle,
  Home,
  Briefcase,
  Share2
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Property } from "@shared/schema";
import { useEffect, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { safeParseArray } from "@/lib/utils";

export default function AdminProperties() {
  const { admin, logout, isAuthenticated, isLoading } = useAdminAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [previewImages, setPreviewImages] = useState<{ propertyId: string; images: string[] } | null>(null);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const { data: properties, isLoading: isLoadingProperties } = useQuery<Property[]>({
    queryKey: ["/api/admin/properties"],
    enabled: isAuthenticated,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/admin/properties/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/properties"] });
      toast({
        title: "Imóvel deletado!",
        description: "O imóvel foi removido com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro ao deletar",
        description: "Não foi possível remover o imóvel.",
        variant: "destructive",
      });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return await apiRequest("PATCH", `/api/admin/properties/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/properties"] });
      toast({
        title: "Status atualizado!",
        description: "O status do imóvel foi alterado com sucesso.",
      });
    },
    onError: () => {
      toast({
        title: "Erro ao atualizar",
        description: "Não foi possível atualizar o status.",
        variant: "destructive",
      });
    },
  });

  const handleDownloadData = () => {
    if (!properties || properties.length === 0) {
      toast({
        title: "Sem dados",
        description: "Não há imóveis para exportar.",
        variant: "destructive",
      });
      return;
    }

    const dataStr = JSON.stringify(properties, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `imoveis-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({
      title: "Download iniciado!",
      description: `Exportando ${properties.length} imóveis em JSON.`,
    });
  };

  const getStatusIcon = (status: string) => {
    const icons = {
      available: <CheckCircle2 className="h-4 w-4 text-green-500" />,
      pending: <Clock className="h-4 w-4 text-blue-500" />,
      sold: <XCircle className="h-4 w-4 text-red-500" />,
      rented: <Home className="h-4 w-4 text-orange-500" />
    };
    return icons[status as keyof typeof icons] || icons.available;
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      available: "Disponível",
      pending: "Reservado",
      sold: "Vendido",
      rented: "Arrendado"
    };
    return labels[status] || status;
  };

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/admin/login");
    }
  }, [isLoading, isAuthenticated, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b sticky top-0 bg-background z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold">Painel Admin - Imóveis</h1>
              <p className="text-sm text-muted-foreground">{admin?.email}</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setLocation("/crm")}
                data-testid="button-crm"
              >
                <Briefcase className="h-4 w-4 mr-2" />
                CRM
              </Button>
              <Button
                variant="outline"
                onClick={() => setLocation("/admin/appointments")}
                data-testid="button-appointments"
              >
                <Calendar className="h-4 w-4 mr-2" />
                Visitas
              </Button>
              <Button
                variant="outline"
                onClick={() => setLocation("/admin/auctions")}
                data-testid="button-auctions"
              >
                <span className="h-4 w-4 mr-2">Leilões</span>
                Leilões
              </Button>
              <Button
                variant="outline"
                onClick={() => logout()}
                data-testid="button-logout"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Sair
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold">
                {properties?.length || 0} Imóveis
              </h2>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleDownloadData}
                disabled={!properties || properties.length === 0}
                data-testid="button-download"
              >
                <Download className="h-4 w-4 mr-2" />
                Exportar Dados
              </Button>
              <Button
                variant="outline"
                onClick={() => setLocation("/admin/importar")}
                data-testid="button-import-property"
              >
                <Download className="h-4 w-4 mr-2" />
                Importar por URL
              </Button>
              <Button
                onClick={() => setLocation("/admin/properties/new")}
                data-testid="button-new-property"
              >
                <Plus className="h-4 w-4 mr-2" />
                Novo Imóvel
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        {isLoadingProperties ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="h-96 animate-pulse">
                <div className="h-48 bg-muted"></div>
                <CardContent className="p-4">
                  <div className="h-4 bg-muted rounded mb-2"></div>
                  <div className="h-4 bg-muted rounded w-2/3"></div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : !properties || properties.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground mb-4">Nenhum imóvel cadastrado</p>
              <Button onClick={() => setLocation("/admin/properties/new")}>
                <Plus className="h-4 w-4 mr-2" />
                Criar Primeiro Imóvel
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {properties.map((property) => {
              const images = safeParseArray<string>(property.images);
              const imageUrl = images[0] || "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";

              return (
                <Card key={property.id} className="overflow-hidden hover-elevate" data-testid={`card-property-${property.id}`}>
                  <div className="relative h-48 bg-muted overflow-hidden group">
                    <img
                      src={imageUrl}
                      alt={property.title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
                      }}
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      {images.length > 0 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setPreviewImages({ propertyId: property.id, images });
                            setSelectedImageIndex(0);
                          }}
                          data-testid={`button-view-images-${property.id}`}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Ver Fotos ({images.length})
                        </Button>
                      )}
                    </div>
                    <div className="absolute top-2 left-2 flex gap-2 flex-wrap">
                      {property.featured && (
                        <Badge className="bg-primary/90 backdrop-blur-sm text-white">
                          <Star className="h-3 w-3 mr-1 fill-current" />
                          Destaque
                        </Badge>
                      )}
                      {property.videoUrl && (
                        <Badge className="bg-accent/90 backdrop-blur-sm">
                          <Video className="h-3 w-3 mr-1" />
                          Vídeo
                        </Badge>
                      )}
                    </div>
                    <div className="absolute top-2 right-2">
                      <Badge variant="secondary" className="bg-background/90 backdrop-blur-sm">
                        <ImageIcon className="h-3 w-3 mr-1" />
                        {images.length}/30
                      </Badge>
                    </div>
                  </div>

                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-base truncate">{property.title}</CardTitle>
                        <p className="text-sm text-muted-foreground truncate">{property.city}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline" className="text-xs">
                        {property.type === "sale" ? "Venda" : "Arrendamento"}
                      </Badge>
                      <Badge variant="outline" className="text-xs font-semibold">
                        {new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(property.price)}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0">
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      <span>{property.bedrooms} quartos</span>
                      <span>•</span>
                      <span>{property.bathrooms} banhos</span>
                      <span>•</span>
                      <span>{property.area}m²</span>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground">
                        Status do Imóvel
                      </label>
                      <Select
                        value={property.status}
                        onValueChange={(value) => {
                          updateStatusMutation.mutate({ id: property.id, status: value });
                        }}
                      >
                        <SelectTrigger 
                          className="w-full"
                          data-testid={`select-status-${property.id}`}
                        >
                          <div className="flex items-center gap-2">
                            {getStatusIcon(property.status)}
                            <SelectValue />
                          </div>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="available">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 text-green-500" />
                              <span>Disponível</span>
                            </div>
                          </SelectItem>
                          <SelectItem value="pending">
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4 text-blue-500" />
                              <span>Reservado</span>
                            </div>
                          </SelectItem>
                          <SelectItem value="sold">
                            <div className="flex items-center gap-2">
                              <XCircle className="h-4 w-4 text-red-500" />
                              <span>Vendido</span>
                            </div>
                          </SelectItem>
                          <SelectItem value="rented">
                            <div className="flex items-center gap-2">
                              <Home className="h-4 w-4 text-orange-500" />
                              <span>Arrendado</span>
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex gap-2 pt-2 flex-wrap">
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={() => setLocation(`/admin/properties/${property.id}/edit`)}
                        data-testid={`button-edit-${property.id}`}
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        Editar
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          const url = encodeURIComponent(`${window.location.origin}/property/${property.id}`);
                          const text = encodeURIComponent(`${property.title} - ${property.city || ""} - ${property.price?.toLocaleString("pt-PT")}€`);
                          window.open(`https://www.facebook.com/marketplace/create/item/?url=${url}`, "_blank");
                        }}
                        data-testid={`button-share-${property.id}`}
                        title="Partilhar no Facebook"
                      >
                        <Share2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          if (confirm(`Tem certeza que deseja deletar "${property.title}"?`)) {
                            deleteMutation.mutate(property.id);
                          }
                        }}
                        data-testid={`button-delete-${property.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      <Dialog open={!!previewImages} onOpenChange={() => setPreviewImages(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              Galeria de Fotos ({previewImages?.images.length || 0} fotos)
            </DialogTitle>
          </DialogHeader>
          {previewImages && (
            <div className="space-y-4">
              <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
                <img
                  src={previewImages.images[selectedImageIndex]}
                  alt={`Foto ${selectedImageIndex + 1}`}
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
                  }}
                />
                {previewImages.images.length > 1 && (
                  <>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="absolute left-2 top-1/2 -translate-y-1/2"
                      onClick={() => setSelectedImageIndex((prev) => 
                        prev === 0 ? previewImages.images.length - 1 : prev - 1
                      )}
                      data-testid="button-gallery-prev"
                    >
                      ‹
                    </Button>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="absolute right-2 top-1/2 -translate-y-1/2"
                      onClick={() => setSelectedImageIndex((prev) => 
                        prev === previewImages.images.length - 1 ? 0 : prev + 1
                      )}
                      data-testid="button-gallery-next"
                    >
                      ›
                    </Button>
                  </>
                )}
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
                  <Badge variant="secondary" className="bg-background/90 backdrop-blur-sm">
                    {selectedImageIndex + 1} / {previewImages.images.length}
                  </Badge>
                </div>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {previewImages.images.map((img, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImageIndex(index)}
                    className={`aspect-square rounded overflow-hidden border-2 hover-elevate active-elevate-2 ${
                      index === selectedImageIndex ? 'border-primary' : 'border-transparent'
                    }`}
                    data-testid={`button-thumbnail-${index}`}
                  >
                    <img
                      src={img}
                      alt={`Miniatura ${index + 1}`}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
                      }}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
