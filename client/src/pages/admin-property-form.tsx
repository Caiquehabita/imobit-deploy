import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useLocation } from "wouter";
import { ArrowLeft, Sparkles, Upload, X, Home, MapPin, Bed, Bath, Maximize, Euro, Tag, Image as ImageIcon, CheckCircle2, Clock, XCircle, GripVertical, Video, ChevronUp, ChevronDown, Star, Building2, Eye, Download } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Property } from "@shared/schema";
import { safeParseArray } from "@/lib/utils";

interface PropertyFormProps {
  propertyId?: string;
}

export default function AdminPropertyForm({ propertyId }: PropertyFormProps) {
  const { isAuthenticated, isLoading } = useAdminAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const isEditing = !!propertyId;

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    price: 0,
    location: "",
    address: "",
    city: "",
    state: "Setúbal",
    zipCode: "",
    bedrooms: 0,
    bathrooms: 0,
    area: 0,
    type: "sale",
    propertyType: "apartment",
    status: "available",
    features: [] as string[],
    featured: false,
    videoUrl: "",
  });

  const [images, setImages] = useState<string[]>([]);
  const [featureInput, setFeatureInput] = useState("");
  const [isGeneratingDescription, setIsGeneratingDescription] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [isVideoLocal, setIsVideoLocal] = useState(false);
  const [videoDownloadUrl, setVideoDownloadUrl] = useState("");
  const [isDownloadingVideo, setIsDownloadingVideo] = useState(false);

  const { data: property, isLoading: isLoadingProperty } = useQuery<Property>({
    queryKey: ["/api/admin/properties", propertyId],
    enabled: isEditing && isAuthenticated && !isLoading,
    queryFn: async () => {
      const res = await fetch(`/api/admin/properties/${propertyId}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch property");
      return res.json();
    },
  });

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/admin/login");
    }
  }, [isLoading, isAuthenticated, setLocation]);

  useEffect(() => {
    if (property && isEditing) {
      const videoUrl = property.videoUrl || "";
      setFormData({
        title: property.title,
        description: property.description || "",
        price: property.price,
        location: property.location,
        address: property.address || "",
        city: property.city,
        state: property.state || "Setúbal",
        zipCode: property.zipCode || "",
        bedrooms: property.bedrooms,
        bathrooms: property.bathrooms,
        area: property.area,
        type: property.type,
        propertyType: property.propertyType,
        status: property.status,
        features: safeParseArray<string>(property.features),
        featured: property.featured,
        videoUrl,
      });
      setIsVideoLocal(videoUrl.startsWith('/attached_assets/'));
      const parsedImages = safeParseArray<string>(property.images);
      setImages(parsedImages);
      
      if (parsedImages.length > 30) {
        toast({
          title: "Limite de fotos excedido",
          description: `Este imóvel tem ${parsedImages.length} fotos. O novo limite é de 30 fotos. Por favor, remova ${parsedImages.length - 30} foto(s) antes de salvar.`,
          variant: "destructive",
        });
      }
    }
  }, [property, isEditing, toast]);

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { images: string[] }) => {
      const method = isEditing ? "PATCH" : "POST";
      const url = isEditing ? `/api/admin/properties/${propertyId}` : "/api/admin/properties";
      return await apiRequest(method, url, { ...data, images });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/properties"] });
      
      const description = isEditing
        ? "As alteracoes foram salvas."
        : "Imovel criado! O Caique vai tratar de tudo: publicacao no marketplace, redes sociais e notificacao de clientes.";
      
      toast({
        title: isEditing ? "Imóvel atualizado!" : "Imóvel criado!",
        description,
      });
      setLocation("/admin/properties");
    },
    onError: (error: any) => {
      const errorMessage = error?.message || "Não foi possível salvar o imóvel.";
      toast({
        title: "Erro ao salvar",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = 30 - images.length;
    if (remainingSlots <= 0) {
      toast({
        title: "Limite atingido",
        description: "Você já adicionou o máximo de 30 fotos. Remova algumas para adicionar novas.",
        variant: "destructive",
      });
      e.target.value = "";
      return;
    }

    const filesToUpload = Math.min(files.length, remainingSlots);
    if (files.length > remainingSlots) {
      toast({
        title: "Aviso",
        description: `Apenas ${remainingSlots} foto(s) será(ão) adicionada(s) para não exceder o limite de 30.`,
      });
    }

    setIsUploadingImages(true);
    const uploadedPaths: string[] = [];

    try {
      for (let i = 0; i < filesToUpload; i++) {
        const file = files[i];

        if (!file.type.startsWith("image/")) {
          console.warn(`Arquivo ${file.name} não é uma imagem, pulando...`);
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
        title: "Upload concluído!",
        description: `${uploadedPaths.length} imagem(ns) adicionada(s). Total: ${images.length + uploadedPaths.length}/30`,
      });
      
      e.target.value = "";
    } catch (error) {
      console.error("Upload error:", error);
      toast({
        title: "Erro no upload",
        description: "Não foi possível fazer upload das imagens.",
        variant: "destructive",
      });
    } finally {
      setIsUploadingImages(false);
    }
  };

  const handleGenerateDescription = async () => {
    setIsGeneratingDescription(true);
    try {
      const res = await fetch("/api/admin/properties/describe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          bedrooms: formData.bedrooms,
          bathrooms: formData.bathrooms,
          area: formData.area,
          propertyType: formData.propertyType,
          features: formData.features,
        }),
        credentials: "include",
      });

      if (!res.ok) throw new Error("Failed to generate description");

      const data = await res.json();
      setFormData({ ...formData, description: data.description });
      toast({
        title: "Descrição gerada!",
        description: "A descrição foi criada com IA.",
      });
    } catch (error) {
      toast({
        title: "Erro ao gerar descrição",
        description: "Não foi possível gerar a descrição.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingDescription(false);
    }
  };

  const moveImage = (fromIndex: number, toIndex: number) => {
    const newImages = [...images];
    const [movedImage] = newImages.splice(fromIndex, 1);
    newImages.splice(toIndex, 0, movedImage);
    setImages(newImages);
  };

  const moveImageUp = (index: number) => {
    if (index > 0) {
      moveImage(index, index - 1);
    }
  };

  const moveImageDown = (index: number) => {
    if (index < images.length - 1) {
      moveImage(index, index + 1);
    }
  };

  const moveImageToTop = (index: number) => {
    if (index > 0) {
      moveImage(index, 0);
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

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 100 * 1024 * 1024) {
      toast({
        title: "Arquivo muito grande",
        description: "O vídeo deve ter no máximo 100MB.",
        variant: "destructive",
      });
      return;
    }

    setIsUploadingVideo(true);
    const formDataUpload = new FormData();
    formDataUpload.append("video", file);

    try {
      const res = await fetch("/api/admin/upload-video", {
        method: "POST",
        body: formDataUpload,
        credentials: "include",
      });

      if (!res.ok) throw new Error("Upload failed");

      const data = await res.json();
      setFormData({ ...formData, videoUrl: data.videoUrl });
      setVideoFile(file);
      setIsVideoLocal(true);
      toast({
        title: "Vídeo carregado!",
        description: "O vídeo foi enviado com sucesso.",
      });
      
      e.target.value = "";
    } catch (error) {
      console.error("Video upload error:", error);
      toast({
        title: "Erro no upload",
        description: "Não foi possível fazer upload do vídeo.",
        variant: "destructive",
      });
    } finally {
      setIsUploadingVideo(false);
    }
  };

  const handleVideoFromUrl = async () => {
    if (!videoDownloadUrl.trim()) {
      toast({ title: "URL em falta", description: "Insira o URL direto do vídeo.", variant: "destructive" });
      return;
    }
    setIsDownloadingVideo(true);
    try {
      const res = await fetch("/api/admin/video-from-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ url: videoDownloadUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Erro ao descarregar");
      setFormData((prev) => ({ ...prev, videoUrl: data.videoUrl }));
      setIsVideoLocal(true);
      setVideoFile(null);
      setVideoDownloadUrl("");
      toast({ title: "Vídeo descarregado!", description: "O vídeo foi guardado com sucesso." });
    } catch (error: any) {
      toast({ title: "Erro no download", description: error?.message || "Não foi possível descarregar o vídeo.", variant: "destructive" });
    } finally {
      setIsDownloadingVideo(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (images.length === 0) {
      toast({
        title: "Imagens obrigatórias",
        description: "Adicione pelo menos uma imagem antes de salvar o imóvel.",
        variant: "destructive",
      });
      return;
    }
    
    saveMutation.mutate({ ...formData, images });
  };

  const showLoadingSpinner = isLoading || (isEditing && isLoadingProperty);
  const canRenderForm = !showLoadingSpinner && isAuthenticated;

  return showLoadingSpinner ? (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    </div>
  ) : !isAuthenticated ? (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-muted-foreground">Redirecionando para login...</p>
      </div>
    </div>
  ) : (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <Button
            variant="ghost"
            onClick={() => setLocation("/admin/properties")}
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">
            {isEditing ? "Editar Imóvel" : "Novo Imóvel"}
          </h1>
          <p className="text-muted-foreground">
            Preencha os detalhes do imóvel abaixo
          </p>
        </div>

        {(formData.title || formData.description || images.length > 0) && (
          <Card className="mb-6 bg-muted/30">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Eye className="h-5 w-5" />
                Preview do Imóvel
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Veja como o imóvel aparecerá no site
              </p>
            </CardHeader>
            <CardContent>
              <Card className="overflow-hidden max-w-sm">
                {images[0] && (
                  <div className="relative h-48 bg-muted overflow-hidden">
                    <img
                      src={images[0]}
                      alt={formData.title || "Preview"}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
                      }}
                    />
                    <div className="absolute top-3 left-3 flex gap-2 flex-wrap">
                      <Badge className="bg-primary/90 backdrop-blur-sm text-white">
                        {formData.type === "sale" ? "Venda" : "Arrendamento"}
                      </Badge>
                      {formData.videoUrl && (
                        <Badge className="bg-accent/90 backdrop-blur-sm">
                          <Video className="w-3 h-3 mr-1" />
                          Vídeo
                        </Badge>
                      )}
                    </div>
                    <div className="absolute bottom-3 left-3">
                      <Badge 
                        variant={
                          formData.status === "available" ? "default" :
                          formData.status === "pending" ? "secondary" :
                          formData.status === "sold" ? "destructive" : "outline"
                        }
                        className="backdrop-blur-sm font-semibold"
                      >
                        {formData.status === "available" ? "Disponível" :
                         formData.status === "pending" ? "Reservado" :
                         formData.status === "sold" ? "Vendido" : "Arrendado"}
                      </Badge>
                    </div>
                  </div>
                )}
                <CardHeader className="gap-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-lg line-clamp-1">
                        {formData.title || "Título do Imóvel"}
                      </h3>
                      <div className="flex items-center text-muted-foreground text-sm gap-1">
                        <MapPin className="w-4 h-4 flex-shrink-0" />
                        <span className="line-clamp-1">{formData.location || formData.city || "Localização"}</span>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {formData.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                      {formData.description}
                    </p>
                  )}
                  <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                    {formData.bedrooms > 0 && (
                      <div className="flex items-center gap-1">
                        <Bed className="w-4 h-4" />
                        <span>{formData.bedrooms}</span>
                      </div>
                    )}
                    {formData.bathrooms > 0 && (
                      <div className="flex items-center gap-1">
                        <Bath className="w-4 h-4" />
                        <span>{formData.bathrooms}</span>
                      </div>
                    )}
                    {formData.area > 0 && (
                      <div className="flex items-center gap-1">
                        <Maximize className="w-4 w-4" />
                        <span>{formData.area}m²</span>
                      </div>
                    )}
                  </div>
                  {formData.price > 0 && (
                    <div className="text-2xl font-bold text-primary">
                      {new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(formData.price)}
                    </div>
                  )}
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Informações Básicas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Título</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                  data-testid="input-title"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="description">Descrição</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleGenerateDescription}
                    disabled={isGeneratingDescription || !formData.title}
                    data-testid="button-generate-description"
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    {isGeneratingDescription ? "Gerando..." : "Gerar com IA"}
                  </Button>
                </div>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={5}
                  data-testid="input-description"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="price" className="flex items-center gap-2">
                  <Euro className="h-4 w-4" />
                  Preço
                </Label>
                <div className="relative">
                  <Input
                    id="price"
                    type="text"
                    value={formData.price > 0 ? new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(formData.price) : ''}
                    onChange={(e) => {
                      const rawValue = e.target.value.replace(/[^\d]/g, '');
                      const numericValue = rawValue ? parseInt(rawValue, 10) : 0;
                      setFormData({ ...formData, price: numericValue });
                    }}
                    required
                    className="pl-8"
                    placeholder="€ 0"
                    data-testid="input-price"
                  />
                  <Euro className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>
                {formData.price > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Valor numérico: {formData.price}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="bedrooms" className="flex items-center gap-2">
                    <Bed className="h-4 w-4" />
                    Quartos
                  </Label>
                  <Input
                    id="bedrooms"
                    type="number"
                    min="0"
                    value={formData.bedrooms}
                    onChange={(e) => setFormData({ ...formData, bedrooms: Number(e.target.value) })}
                    required
                    data-testid="input-bedrooms"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="bathrooms" className="flex items-center gap-2">
                    <Bath className="h-4 w-4" />
                    Casas de Banho
                  </Label>
                  <Input
                    id="bathrooms"
                    type="number"
                    min="0"
                    value={formData.bathrooms}
                    onChange={(e) => setFormData({ ...formData, bathrooms: Number(e.target.value) })}
                    required
                    data-testid="input-bathrooms"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="area" className="flex items-center gap-2">
                    <Maximize className="h-4 w-4" />
                    Área (m²)
                  </Label>
                  <Input
                    id="area"
                    type="number"
                    min="0"
                    value={formData.area}
                    onChange={(e) => setFormData({ ...formData, area: Number(e.target.value) })}
                    required
                    data-testid="input-area"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="type" className="flex items-center gap-2">
                    <Tag className="h-4 w-4" />
                    Tipo de Negócio
                  </Label>
                  <Select
                    value={formData.type}
                    onValueChange={(value) => setFormData({ ...formData, type: value })}
                  >
                    <SelectTrigger id="type" data-testid="select-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sale">Venda</SelectItem>
                      <SelectItem value="rent">Arrendamento</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="propertyType" className="flex items-center gap-2">
                    <Home className="h-4 w-4" />
                    Tipo de Imóvel
                  </Label>
                  <Select
                    value={formData.propertyType}
                    onValueChange={(value) => setFormData({ ...formData, propertyType: value })}
                  >
                    <SelectTrigger id="propertyType" data-testid="select-property-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="apartment">Apartamento</SelectItem>
                      <SelectItem value="house">Moradia</SelectItem>
                      <SelectItem value="condo">Condomínio</SelectItem>
                      <SelectItem value="land">Terreno</SelectItem>
                      <SelectItem value="commercial">Comercial</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="status" className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    Status do Imóvel
                  </Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value })}
                  >
                    <SelectTrigger id="status" data-testid="select-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="available">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                          <span>Disponível</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="reserved">
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-blue-500" />
                          <span>Reservado</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="rented">
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-orange-500" />
                          <span>Arrendado</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="sold">
                        <div className="flex items-center gap-2">
                          <XCircle className="h-4 w-4 text-red-500" />
                          <span>Vendido</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <Switch
                  id="featured"
                  checked={formData.featured}
                  onCheckedChange={(checked) => setFormData({ ...formData, featured: checked })}
                  data-testid="switch-featured"
                />
                <Label htmlFor="featured" className="cursor-pointer">
                  Destacar na página inicial
                </Label>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                <CardTitle>Localização</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="city">Cidade</Label>
                  <Input
                    id="city"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    required
                    placeholder="Ex: Setúbal, Almada"
                    data-testid="input-city"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="state">Distrito</Label>
                  <Input
                    id="state"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    required
                    placeholder="Ex: Setúbal"
                    data-testid="input-state"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="location">Bairro/Zona</Label>
                <Input
                  id="location"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  required
                  placeholder="Ex: Centro Histórico, Praia da Costa"
                  data-testid="input-location"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="address">Morada Completa</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="Rua, número, andar (opcional)"
                    data-testid="input-address"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="zipCode">Código Postal</Label>
                  <Input
                    id="zipCode"
                    value={formData.zipCode}
                    onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                    placeholder="0000-000"
                    data-testid="input-zipcode"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-5 w-5" />
                  <CardTitle>Imagens do Imóvel</CardTitle>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-medium ${images.length >= 30 ? 'text-destructive' : images.length > 20 ? 'text-orange-500' : 'text-muted-foreground'}`}>
                    {images.length}/30 fotos
                  </span>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                A primeira imagem será a capa do anúncio • Máximo de 30 fotos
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
                          alt={`Imóvel ${index + 1}`}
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
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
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
                          JPG, PNG ou WEBP • Máximo 10MB por imagem • Até 30 fotos no total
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

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Video className="h-5 w-5" />
                <CardTitle>Vídeo do Imóvel</CardTitle>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Adicione um vídeo do YouTube/Vimeo, descarregue por URL direto (MP4) ou faça upload do seu computador
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="videoUrl">YouTube ou Vimeo</Label>
                  <Input
                    id="videoUrl"
                    value={isVideoLocal ? '' : formData.videoUrl}
                    onChange={(e) => {
                      setFormData({ ...formData, videoUrl: e.target.value.trim() });
                      setVideoFile(null);
                      setIsVideoLocal(false);
                    }}
                    placeholder="https://www.youtube.com/watch?v=..."
                    data-testid="input-video-url"
                    disabled={isUploadingVideo || isDownloadingVideo || !!videoFile || isVideoLocal}
                  />
                  <p className="text-xs text-muted-foreground">
                    Cole o link do YouTube ou Vimeo
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="videoDownloadUrl">Download por URL Direto</Label>
                  <div className="flex gap-2">
                    <Input
                      id="videoDownloadUrl"
                      value={videoDownloadUrl}
                      onChange={(e) => setVideoDownloadUrl(e.target.value)}
                      placeholder="https://exemplo.com/video.mp4"
                      data-testid="input-video-download-url"
                      disabled={isDownloadingVideo || isUploadingVideo || isVideoLocal || (!!formData.videoUrl && !isVideoLocal)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handleVideoFromUrl}
                      disabled={isDownloadingVideo || isUploadingVideo || !videoDownloadUrl.trim() || isVideoLocal || (!!formData.videoUrl && !isVideoLocal)}
                      data-testid="button-download-video-url"
                      title="Descarregar vídeo do URL"
                    >
                      {isDownloadingVideo ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    URL direto de ficheiro MP4, MOV, AVI, WebM
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="video-upload">Upload do Computador</Label>
                  <div className="flex gap-2">
                    <Label htmlFor="video-upload" className="flex-1 cursor-pointer">
                      <div className={`border-2 border-dashed rounded-lg p-3 text-center transition-all ${!isUploadingVideo && !formData.videoUrl && 'hover-elevate'} ${isUploadingVideo && 'opacity-50'}`}>
                        {isUploadingVideo ? (
                          <div className="flex items-center justify-center gap-2">
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                            <span className="text-xs">Enviando...</span>
                          </div>
                        ) : videoFile || isVideoLocal ? (
                          <div className="flex items-center justify-center gap-2">
                            <Video className="h-4 w-4 text-primary" />
                            <span className="text-xs font-medium">Vídeo carregado</span>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-2">
                            <Upload className="h-4 w-4 text-muted-foreground" />
                            <span className="text-xs">Clique para enviar</span>
                          </div>
                        )}
                      </div>
                      <Input
                        id="video-upload"
                        type="file"
                        accept="video/*"
                        onChange={handleVideoUpload}
                        className="hidden"
                        disabled={isUploadingVideo || isDownloadingVideo || (formData.videoUrl !== '' && !isVideoLocal)}
                        data-testid="input-video-upload"
                      />
                    </Label>
                    {(videoFile || isVideoLocal) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          setFormData({ ...formData, videoUrl: '' });
                          setVideoFile(null);
                          setIsVideoLocal(false);
                        }}
                        data-testid="button-remove-video"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    MP4, MOV, AVI • Máximo 100MB
                  </p>
                </div>
              </div>

              {formData.videoUrl && formData.videoUrl.trim() && (() => {
                const url = formData.videoUrl.toLowerCase();
                const isYoutube = url.includes('youtube.com') || url.includes('youtu.be');
                const isVimeo = url.includes('vimeo.com');
                
                let videoId = '';
                if (isYoutube) {
                  if (url.includes('youtu.be/')) {
                    videoId = formData.videoUrl.split('youtu.be/')[1]?.split('?')[0]?.split('/')[0] || '';
                  } else {
                    const params = new URLSearchParams(formData.videoUrl.split('?')[1] || '');
                    videoId = params.get('v') || '';
                  }
                } else if (isVimeo) {
                  const match = formData.videoUrl.match(/vimeo\.com\/(\d+)/i);
                  videoId = match ? match[1] : '';
                }
                
                const isValid = isVideoLocal || ((isYoutube || isVimeo) && videoId);
                
                return (
                  <div className="space-y-2">
                    <Label>Preview do Vídeo</Label>
                    <div className="aspect-video rounded-lg overflow-hidden border bg-muted">
                      {isValid ? (
                        isVideoLocal ? (
                          <video
                            className="w-full h-full"
                            controls
                            src={formData.videoUrl}
                          >
                            O seu navegador não suporta a reprodução de vídeo.
                          </video>
                        ) : isYoutube ? (
                          <iframe
                            className="w-full h-full"
                            src={`https://www.youtube.com/embed/${videoId}`}
                            title="Preview do vídeo"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        ) : (
                          <iframe
                            className="w-full h-full"
                            src={`https://player.vimeo.com/video/${videoId}`}
                            title="Preview do vídeo"
                            allow="autoplay; fullscreen; picture-in-picture"
                            allowFullScreen
                          />
                        )
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-4">
                          <div className="text-center">
                            <p className="text-sm font-medium text-destructive mb-1">
                              URL de vídeo inválida
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Formatos aceitos: youtube.com/watch?v=..., youtu.be/..., vimeo.com/...
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Características</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  value={featureInput}
                  onChange={(e) => setFeatureInput(e.target.value)}
                  placeholder="Ex: Piscina, Academia, Churrasqueira"
                  data-testid="input-feature"
                />
                <Button
                  type="button"
                  onClick={() => {
                    if (featureInput.trim()) {
                      setFormData({ ...formData, features: [...formData.features, featureInput.trim()] });
                      setFeatureInput("");
                    }
                  }}
                  data-testid="button-add-feature"
                >
                  Adicionar
                </Button>
              </div>

              {formData.features.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {formData.features.map((feature, index) => (
                    <div
                      key={index}
                      className="bg-secondary text-secondary-foreground px-3 py-1 rounded-full text-sm flex items-center gap-2"
                    >
                      {feature}
                      <button
                        type="button"
                        onClick={() => setFormData({ 
                          ...formData, 
                          features: formData.features.filter((_, i) => i !== index) 
                        })}
                        className="hover:text-destructive"
                        data-testid={`button-remove-feature-${index}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="sticky bottom-0 bg-background border-t pt-6 -mx-4 px-4 pb-4 mt-8">
            <div className="flex gap-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLocation("/admin/properties")}
                className="flex-1"
                data-testid="button-cancel"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saveMutation.isPending || images.length === 0 || images.length > 30}
                className="flex-1"
                data-testid="button-save"
              >
                {saveMutation.isPending ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Salvando...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    {isEditing ? "Atualizar Imóvel" : "Criar Imóvel"}
                  </>
                )}
              </Button>
            </div>
            {images.length === 0 && (
              <p className="text-sm text-destructive text-center mt-2">
                Adicione pelo menos uma imagem antes de salvar
              </p>
            )}
            {images.length > 30 && (
              <p className="text-sm text-destructive text-center mt-2">
                Remova {images.length - 30} foto(s) para poder salvar (máximo: 30 fotos)
              </p>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}
