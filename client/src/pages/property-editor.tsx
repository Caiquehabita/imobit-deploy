import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Property } from "@shared/schema";
import { safeParseArray } from "@/lib/utils";
import {
  Home,
  MapPin,
  Image as ImageIcon,
  Sparkles,
  Save,
  ArrowLeft,
  Zap,
  Euro,
  Upload,
  X,
  Star,
  ChevronUp,
  ChevronDown,
  Bed,
  Bath,
  Maximize,
} from "lucide-react";
import { Link } from "wouter";

type PropertyFormData = Partial<Property>;

export default function PropertyEditor() {
  const [, params] = useRoute("/admin/properties/:id/edit");
  const propertyId = params?.id;
  const { toast } = useToast();
  const [formData, setFormData] = useState<PropertyFormData>({});
  const [images, setImages] = useState<string[]>([]);
  const [aiTips, setAiTips] = useState<string[]>([]);
  const [loadingTips, setLoadingTips] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);

  const { data: property, isLoading } = useQuery<Property>({
    queryKey: ["/api/admin/properties", propertyId],
    queryFn: async () => {
      if (propertyId === "new") return {};
      const response = await fetch(`/api/admin/properties/${propertyId}`, {
        credentials: "include",
      });
      return response.json();
    },
    enabled: !!propertyId,
  });

  useEffect(() => {
    if (property) {
      setFormData(property);
      const parsedImages = safeParseArray<string>(property.images);
      setImages(parsedImages);
    }
  }, [property]);

  const generateAITips = async () => {
    setLoadingTips(true);
    try {
      const response = await fetch("/api/ai/property-tips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          description: formData.description,
          price: formData.price,
          bedrooms: formData.bedrooms,
          bathrooms: formData.bathrooms,
          area: formData.area,
          propertyType: formData.propertyType,
          type: formData.type,
          city: formData.city,
        }),
        credentials: "include",
      });

      if (response.ok) {
        const data = await response.json();
        setAiTips(data.tips || []);
      }
    } catch (error) {
      console.error("Erro ao gerar dicas:", error);
    } finally {
      setLoadingTips(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = 30 - images.length;
    if (remainingSlots <= 0) {
      toast({
        title: "Limite atingido",
        description: "Voce ja adicionou o maximo de 30 fotos. Remova algumas para adicionar novas.",
        variant: "destructive",
      });
      e.target.value = "";
      return;
    }

    const filesToUpload = Math.min(files.length, remainingSlots);
    if (files.length > remainingSlots) {
      toast({
        title: "Aviso",
        description: `Apenas ${remainingSlots} foto(s) sera(ao) adicionada(s) para nao exceder o limite de 30.`,
      });
    }

    setIsUploadingImages(true);
    const uploadedPaths: string[] = [];

    try {
      for (let i = 0; i < filesToUpload; i++) {
        const file = files[i];

        if (!file.type.startsWith("image/")) {
          console.warn(`Arquivo ${file.name} nao e uma imagem, pulando...`);
          continue;
        }

        if (file.size > 10 * 1024 * 1024) {
          console.warn(`Arquivo ${file.name} excede 10MB, pulando...`);
          continue;
        }

        const { uploadURL, objectPath } = await apiRequest(
          "POST",
          "/api/object-storage/upload-url"
        ) as { uploadURL: string; objectPath: string };

        const uploadResponse = await fetch(uploadURL, {
          method: "PUT",
          body: file,
          headers: {
            "Content-Type": file.type,
          },
        });

        if (!uploadResponse.ok) {
          throw new Error(`Upload failed for ${file.name}`);
        }
        
        try {
          await apiRequest(
            "POST",
            "/api/object-storage/set-acl",
            { objectPath, visibility: "public" }
          );
        } catch (error) {
          console.error("Error setting ACL:", error);
        }
        
        uploadedPaths.push(objectPath);
      }

      setImages([...images, ...uploadedPaths]);
      toast({
        title: "Upload concluido!",
        description: `${uploadedPaths.length} imagem(ns) adicionada(s). Total: ${images.length + uploadedPaths.length}/30`,
      });
      
      e.target.value = "";
    } catch (error) {
      console.error("Upload error:", error);
      toast({
        title: "Erro no upload",
        description: "Nao foi possivel fazer upload das imagens.",
        variant: "destructive",
      });
    } finally {
      setIsUploadingImages(false);
    }
  };

  const handleRemoveImage = async (index: number) => {
    const imageToRemove = images[index];
    
    if (imageToRemove.startsWith('/objects/')) {
      try {
        await apiRequest(
          "DELETE",
          "/api/object-storage/delete",
          { objectPath: imageToRemove }
        );
      } catch (error) {
        console.error("Error deleting image from storage:", error);
      }
    }
    
    setImages(images.filter((_, i) => i !== index));
  };

  const moveImageUp = (index: number) => {
    if (index > 0) {
      const newImages = [...images];
      [newImages[index - 1], newImages[index]] = [newImages[index], newImages[index - 1]];
      setImages(newImages);
    }
  };

  const moveImageDown = (index: number) => {
    if (index < images.length - 1) {
      const newImages = [...images];
      [newImages[index], newImages[index + 1]] = [newImages[index + 1], newImages[index]];
      setImages(newImages);
    }
  };

  const moveImageToTop = (index: number) => {
    if (index > 0) {
      const newImages = [...images];
      const [movedImage] = newImages.splice(index, 1);
      newImages.unshift(movedImage);
      setImages(newImages);
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { id, createdAt, updatedAt, createdBy, views, ...cleanData } = formData as any;
      const dataToSave = { ...cleanData, images };
      if (propertyId === "new") {
        return await apiRequest("POST", "/api/admin/properties", dataToSave);
      } else {
        return await apiRequest("PATCH", `/api/admin/properties/${propertyId}`, dataToSave);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/properties"] });
      toast({
        title: "Sucesso!",
        description: "Imovel salvo com sucesso.",
      });
    },
    onError: (error: any) => {
      const errorMessage = error?.message || "Nao foi possivel salvar o imovel.";
      toast({
        title: "Erro",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (!formData.title?.trim()) {
      toast({
        title: "Titulo obrigatorio",
        description: "Por favor, preencha o titulo do imovel.",
        variant: "destructive",
      });
      return;
    }
    
    if (!formData.price || formData.price <= 0) {
      toast({
        title: "Preco obrigatorio",
        description: "Por favor, preencha o preco do imovel.",
        variant: "destructive",
      });
      return;
    }

    if (!formData.city?.trim()) {
      toast({
        title: "Cidade obrigatoria",
        description: "Por favor, preencha a cidade do imovel.",
        variant: "destructive",
      });
      return;
    }

    if (images.length === 0) {
      toast({
        title: "Imagens obrigatorias",
        description: "Adicione pelo menos uma imagem antes de salvar o imovel.",
        variant: "destructive",
      });
      return;
    }
    
    saveMutation.mutate();
  };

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

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Link href="/admin/properties">
              <Button variant="ghost" size="icon" data-testid="button-back">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <h1 className="text-3xl font-bold">
              {propertyId === "new" ? "Novo Imovel" : "Editar Imovel"}
            </h1>
          </div>
          <p className="text-muted-foreground">Preencha os detalhes do imovel abaixo</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Tabs defaultValue="basico" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="basico">Basico</TabsTrigger>
              <TabsTrigger value="local">Local</TabsTrigger>
              <TabsTrigger value="detalhes">Detalhes</TabsTrigger>
              <TabsTrigger value="midia">Midia</TabsTrigger>
            </TabsList>

            <TabsContent value="basico" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Home className="h-5 w-5" />
                    Informacoes Basicas
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="title">Titulo *</Label>
                    <Input
                      id="title"
                      placeholder="Ex: Apartamento de 2 quartos com varanda"
                      value={formData.title || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, title: e.target.value })
                      }
                      data-testid="input-property-title"
                    />
                  </div>

                  <div>
                    <Label htmlFor="description">
                      Descricao{" "}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={generateAITips}
                        disabled={loadingTips}
                        className="ml-2"
                      >
                        <Sparkles className="h-3 w-3 mr-1" />
                        Gerar Dicas
                      </Button>
                    </Label>
                    <Textarea
                      id="description"
                      placeholder="Descreva o imovel com detalhes importantes..."
                      value={formData.description || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, description: e.target.value })
                      }
                      rows={6}
                      data-testid="textarea-property-description"
                    />
                  </div>

                  <div>
                    <Label htmlFor="price" className="flex items-center gap-2">
                      <Euro className="h-4 w-4" />
                      Preco *
                    </Label>
                    <Input
                      id="price"
                      type="number"
                      placeholder="0"
                      value={formData.price || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, price: parseInt(e.target.value) || 0 })
                      }
                      data-testid="input-property-price"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="type">Tipo de Negocio *</Label>
                      <Select
                        value={formData.type || "sale"}
                        onValueChange={(value) =>
                          setFormData({ ...formData, type: value })
                        }
                      >
                        <SelectTrigger data-testid="select-property-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="sale">Venda</SelectItem>
                          <SelectItem value="rent">Arrendamento</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="propertyType">Tipo de Imovel *</Label>
                      <Select
                        value={formData.propertyType || "apartment"}
                        onValueChange={(value) =>
                          setFormData({ ...formData, propertyType: value })
                        }
                      >
                        <SelectTrigger data-testid="select-property-subtype">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="apartment">Apartamento</SelectItem>
                          <SelectItem value="house">Casa</SelectItem>
                          <SelectItem value="condo">Condominio</SelectItem>
                          <SelectItem value="land">Terreno</SelectItem>
                          <SelectItem value="commercial">Comercial</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="status">Status</Label>
                    <Select
                      value={formData.status || "available"}
                      onValueChange={(value) =>
                        setFormData({ ...formData, status: value })
                      }
                    >
                      <SelectTrigger data-testid="select-property-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="available">Disponivel</SelectItem>
                        <SelectItem value="pending">Reservado</SelectItem>
                        <SelectItem value="sold">Vendido</SelectItem>
                        <SelectItem value="rented">Arrendado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="local" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MapPin className="h-5 w-5" />
                    Localizacao
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="city">Cidade *</Label>
                    <Input
                      id="city"
                      placeholder="Ex: Setubal"
                      value={formData.city || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, city: e.target.value })
                      }
                      data-testid="input-property-city"
                    />
                  </div>

                  <div>
                    <Label htmlFor="address">Endereco</Label>
                    <Input
                      id="address"
                      placeholder="Ex: Rua Jose Hermano Saraiva"
                      value={formData.address || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, address: e.target.value })
                      }
                      data-testid="input-property-address"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="state">Estado/Distrito</Label>
                      <Input
                        id="state"
                        placeholder="Ex: Setubal"
                        value={formData.state || ""}
                        onChange={(e) =>
                          setFormData({ ...formData, state: e.target.value })
                        }
                      />
                    </div>

                    <div>
                      <Label htmlFor="zipCode">Codigo Postal</Label>
                      <Input
                        id="zipCode"
                        placeholder="2900-000"
                        value={formData.zipCode || ""}
                        onChange={(e) =>
                          setFormData({ ...formData, zipCode: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="location">Referencia de Localizacao</Label>
                    <Input
                      id="location"
                      placeholder="Ex: Centro da cidade"
                      value={formData.location || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, location: e.target.value })
                      }
                      data-testid="input-property-location"
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="detalhes" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <CardTitle>Caracteristicas do Imovel</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="bedrooms" className="flex items-center gap-2">
                        <Bed className="h-4 w-4" />
                        Quartos *
                      </Label>
                      <Input
                        id="bedrooms"
                        type="number"
                        placeholder="0"
                        value={formData.bedrooms || ""}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            bedrooms: parseInt(e.target.value) || 0,
                          })
                        }
                        data-testid="input-property-bedrooms"
                      />
                    </div>

                    <div>
                      <Label htmlFor="bathrooms" className="flex items-center gap-2">
                        <Bath className="h-4 w-4" />
                        Casas de Banho *
                      </Label>
                      <Input
                        id="bathrooms"
                        type="number"
                        placeholder="0"
                        value={formData.bathrooms || ""}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            bathrooms: parseInt(e.target.value) || 0,
                          })
                        }
                        data-testid="input-property-bathrooms"
                      />
                    </div>

                    <div>
                      <Label htmlFor="area" className="flex items-center gap-2">
                        <Maximize className="h-4 w-4" />
                        Area (m2) *
                      </Label>
                      <Input
                        id="area"
                        type="number"
                        placeholder="0"
                        value={formData.area || ""}
                        onChange={(e) =>
                          setFormData({ ...formData, area: parseInt(e.target.value) || 0 })
                        }
                        data-testid="input-property-area"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="features">Caracteristicas</Label>
                    <Textarea
                      id="features"
                      placeholder="Ex: Piscina, Garagem, Varanda, Ar Condicionado (separado por virgula)"
                      rows={4}
                      value={
                        Array.isArray(formData.features)
                          ? formData.features.join(", ")
                          : ""
                      }
                      onChange={(e) => {
                        const features = e.target.value
                          .split(",")
                          .map((f) => f.trim())
                          .filter((f) => f);
                        setFormData({ ...formData, features });
                      }}
                    />
                  </div>

                  <div>
                    <Label htmlFor="videoUrl">URL do Video (Youtube/Vimeo)</Label>
                    <Input
                      id="videoUrl"
                      type="url"
                      placeholder="https://youtube.com/..."
                      value={formData.videoUrl || ""}
                      onChange={(e) =>
                        setFormData({ ...formData, videoUrl: e.target.value })
                      }
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="featured"
                      checked={formData.featured || false}
                      onChange={(e) =>
                        setFormData({ ...formData, featured: e.target.checked })
                      }
                      className="rounded"
                    />
                    <Label htmlFor="featured">Destacar esta propriedade</Label>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="midia" className="space-y-4 mt-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <ImageIcon className="h-5 w-5" />
                      Imagens do Imovel
                    </CardTitle>
                    <Badge variant={images.length >= 30 ? "destructive" : images.length > 20 ? "secondary" : "outline"}>
                      {images.length}/30 fotos
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    A primeira imagem sera a capa do anuncio
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {images.length > 0 && (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-4">
                      {images.map((image, index) => (
                        <div key={index} className="relative group">
                          <div className="relative aspect-video rounded-lg overflow-hidden border-2 border-border bg-muted">
                            <img
                              src={image}
                              alt={`Imovel ${index + 1}`}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Crect fill='%23ddd' width='100' height='100'/%3E%3Ctext fill='%23999' x='50%25' y='50%25' text-anchor='middle' dy='.3em'%3EErro%3C/text%3E%3C/svg%3E";
                              }}
                            />
                            {index === 0 && (
                              <div className="absolute top-2 left-2 bg-primary text-primary-foreground text-xs px-2 py-1 rounded flex items-center gap-1">
                                <Star className="h-3 w-3 fill-current" />
                                Destaque
                              </div>
                            )}
                            <div className="absolute bottom-2 left-2 bg-background/90 backdrop-blur-sm text-xs px-2 py-1 rounded">
                              #{index + 1}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg h-7 w-7"
                            onClick={() => handleRemoveImage(index)}
                            data-testid={`button-remove-image-${index}`}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                          <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                            {index > 0 && (
                              <>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="icon"
                                  className="h-7 w-7 shadow-lg"
                                  onClick={() => moveImageToTop(index)}
                                  title="Definir como Destaque"
                                  data-testid={`button-image-to-top-${index}`}
                                >
                                  <Star className="h-3 w-3" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="icon"
                                  className="h-7 w-7 shadow-lg"
                                  onClick={() => moveImageUp(index)}
                                  title="Mover para cima"
                                  data-testid={`button-image-up-${index}`}
                                >
                                  <ChevronUp className="h-3 w-3" />
                                </Button>
                              </>
                            )}
                            {index < images.length - 1 && (
                              <Button
                                type="button"
                                variant="secondary"
                                size="icon"
                                className="h-7 w-7 shadow-lg"
                                onClick={() => moveImageDown(index)}
                                title="Mover para baixo"
                                data-testid={`button-image-down-${index}`}
                              >
                                <ChevronDown className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <Label htmlFor="image-upload" className={isUploadingImages || images.length >= 30 ? "cursor-not-allowed" : "cursor-pointer"}>
                      <div className={`border-2 border-dashed rounded-lg p-8 text-center transition-all ${!isUploadingImages && images.length < 30 && 'hover-elevate'} ${(isUploadingImages || images.length >= 30) && 'opacity-50'}`}>
                        {isUploadingImages ? (
                          <>
                            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary mx-auto mb-3"></div>
                            <p className="text-sm font-medium text-muted-foreground">
                              A carregar imagens...
                            </p>
                          </>
                        ) : images.length >= 30 ? (
                          <>
                            <ImageIcon className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
                            <p className="text-sm font-medium mb-1 text-muted-foreground">
                              Limite de 30 fotos atingido
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Remova algumas fotos para adicionar novas
                            </p>
                          </>
                        ) : (
                          <>
                            <Upload className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
                            <p className="text-sm font-medium mb-1">
                              Clique para adicionar imagens
                            </p>
                            <p className="text-xs text-muted-foreground">
                              JPG, PNG ou WEBP - Maximo 10MB por imagem - Ate 30 fotos no total
                            </p>
                          </>
                        )}
                      </div>
                      <Input
                        id="image-upload"
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                        disabled={isUploadingImages || images.length >= 30}
                        data-testid="input-images"
                      />
                    </Label>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-24 space-y-4">
            <Card className="border-primary/20 bg-primary/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-5 w-5 text-primary" />
                  Dicas de Publicacao
                </CardTitle>
              </CardHeader>
              <CardContent>
                {aiTips.length === 0 ? (
                  <div className="text-sm text-muted-foreground space-y-3">
                    <p>Clique em "Gerar Dicas" para obter sugestoes de IA sobre como melhorar sua publicacao.</p>
                    <Button
                      onClick={generateAITips}
                      disabled={loadingTips}
                      className="w-full"
                      size="sm"
                    >
                      {loadingTips ? (
                        <>Gerando...</>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4 mr-2" />
                          Gerar Dicas IA
                        </>
                      )}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {aiTips.map((tip, index) => (
                      <div
                        key={index}
                        className="p-2 bg-background rounded border-l-2 border-primary text-sm"
                      >
                        <div className="flex gap-2">
                          <Zap className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                          <p className="text-foreground">{tip}</p>
                        </div>
                      </div>
                    ))}
                    <Button
                      onClick={generateAITips}
                      disabled={loadingTips}
                      variant="outline"
                      size="sm"
                      className="w-full"
                    >
                      {loadingTips ? "Regenerando..." : "Gerar Novas Dicas"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Preview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {images[0] && (
                  <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                    <img
                      src={images[0]}
                      alt="Preview"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Crect fill='%23ddd' width='100' height='100'/%3E%3Ctext fill='%23999' x='50%25' y='50%25' text-anchor='middle' dy='.3em'%3EPreview%3C/text%3E%3C/svg%3E";
                      }}
                    />
                  </div>
                )}
                <div className="text-sm">
                  <p className="font-semibold text-foreground line-clamp-2">
                    {formData.title || "Titulo do imovel"}
                  </p>
                  <p className="text-muted-foreground text-xs mt-1">
                    {formData.city || "Cidade"}, {formData.state || "Distrito"} - {formData.bedrooms || 0}Q - {formData.area || 0}m2
                  </p>
                  <p className="text-primary font-bold mt-2">
                    {new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(formData.price || 0)}
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-2">
              <Button
                onClick={handleSubmit}
                disabled={saveMutation.isPending}
                className="w-full"
                size="lg"
                data-testid="button-save-property"
              >
                <Save className="h-4 w-4 mr-2" />
                {saveMutation.isPending ? "Salvando..." : "Salvar Imovel"}
              </Button>

              <Link href="/admin/properties">
                <Button variant="outline" className="w-full" size="lg">
                  Cancelar
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
