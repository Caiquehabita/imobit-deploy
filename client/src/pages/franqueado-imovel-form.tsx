import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Building2, Globe, Save, Plus, Trash2,
  Upload, Calculator, CheckCircle2, Loader2,
} from "lucide-react";
import type { Franchise, Property } from "@shared/schema";

interface FormData {
  title: string;
  description: string;
  price: string;
  rentalPrice: string;
  location: string;
  city: string;
  bedrooms: string;
  bathrooms: string;
  area: string;
  type: string;
  propertyType: string;
  status: string;
  images: string[];
}

const EMPTY_FORM: FormData = {
  title: "", description: "", price: "", rentalPrice: "",
  location: "", city: "", bedrooms: "0", bathrooms: "0",
  area: "", type: "sale", propertyType: "apartment", status: "available", images: [],
};

export default function FranqueadoImovelForm() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const isEdit = !!id;
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [uploadingFiles, setUploadingFiles] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: franchise, error: meError } = useQuery<Franchise>({
    queryKey: ["/api/franqueado/me"],
    retry: false,
  });

  const { data: properties = [] } = useQuery<Property[]>({
    queryKey: ["/api/franqueado/properties"],
    enabled: !!franchise && isEdit,
  });

  useEffect(() => {
    if (isEdit && properties.length > 0) {
      const p = properties.find((prop: Property) => prop.id === id);
      if (p) {
        setForm({
          title: p.title, description: p.description || "",
          price: String(p.price), rentalPrice: p.rentalPrice ? String(p.rentalPrice) : "",
          location: p.location, city: p.city,
          bedrooms: String(p.bedrooms), bathrooms: String(p.bathrooms),
          area: String(p.area), type: p.type, propertyType: p.propertyType,
          status: p.status, images: Array.isArray(p.images) ? (p.images as string[]) : [],
        });
      }
    }
  }, [isEdit, properties, id]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        price: parseInt(form.price),
        rentalPrice: form.rentalPrice ? parseInt(form.rentalPrice) : null,
        bedrooms: parseInt(form.bedrooms),
        bathrooms: parseInt(form.bathrooms),
        area: parseInt(form.area),
      };
      if (isEdit) return apiRequest("PATCH", `/api/franqueado/properties/${id}`, payload);
      return apiRequest("POST", "/api/franqueado/properties", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/franqueado/properties"] });
      queryClient.invalidateQueries({ queryKey: ["/api/franqueado/metrics"] });
      toast({ title: isEdit ? "Imóvel atualizado" : "Imóvel criado com sucesso", description: form.title });
      setLocation("/franqueado");
    },
    onError: () => toast({ title: "Erro ao guardar", variant: "destructive" }),
  });

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) {
        toast({ title: "Apenas imagens são suportadas", variant: "destructive" });
        continue;
      }
      const tempId = `uploading-${Date.now()}-${file.name}`;
      setUploadingFiles(prev => [...prev, tempId]);
      try {
        const { uploadURL, objectPath } = await apiRequest("POST", "/api/franqueado/upload-url");
        await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
        const publicUrl = `${window.location.origin}${objectPath}`;
        setForm(prev => ({ ...prev, images: [...prev.images, publicUrl] }));
        toast({ title: "Foto carregada", description: file.name });
      } catch {
        toast({ title: `Erro ao carregar ${file.name}`, variant: "destructive" });
      } finally {
        setUploadingFiles(prev => prev.filter(id => id !== tempId));
      }
    }
  };

  const addImageUrl = () => {
    if (!newImageUrl.trim()) return;
    setForm(prev => ({ ...prev, images: [...prev.images, newImageUrl.trim()] }));
    setNewImageUrl("");
  };

  const removeImage = (i: number) =>
    setForm(prev => ({ ...prev, images: prev.images.filter((_, idx) => idx !== i) }));

  if (meError) { setLocation("/franqueado/login"); return null; }
  if (!franchise) return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );

  const f = (key: keyof FormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [key]: e.target.value }));

  const isBRL = franchise.currency === "BRL";
  const currencySym = isBRL ? "R$" : "€";
  const price = parseFloat(form.price) || 0;
  const commission = price * (franchise.commissionRate || 0.05);
  const taxRate = franchise.taxRate || 0.06;
  const taxAmount = price * taxRate;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-50">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Link href="/franqueado">
              <Button variant="ghost" size="icon" data-testid="button-back-dashboard">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <Globe className="h-5 w-5 text-primary" />
            <div>
              <h1 className="font-bold text-sm">{isEdit ? "Editar Imóvel" : "Novo Imóvel"}</h1>
              <p className="text-xs text-muted-foreground">{franchise.name}</p>
            </div>
          </div>
          <Badge variant="secondary" className="text-xs">
            {franchise.countryCode === "PT" ? "🇵🇹" : "🇧🇷"} {franchise.currency}
          </Badge>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" /> Informações Gerais
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Título do imóvel *</Label>
              <Input value={form.title} onChange={f("title")} placeholder="Ex: Apartamento T3 com terraço" data-testid="input-title" />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Textarea value={form.description} onChange={f("description")} placeholder="Descreve o imóvel..." rows={4} data-testid="input-description" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Endereço *</Label>
                <Input value={form.location} onChange={f("location")} placeholder="Rua, número, bairro" data-testid="input-location" />
              </div>
              <div className="space-y-1.5">
                <Label>Cidade *</Label>
                <Input value={form.city} onChange={f("city")} placeholder="Setúbal / São Paulo" data-testid="input-city" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Tipo e Estado</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Negócio</Label>
              <Select value={form.type} onValueChange={v => setForm(p => ({ ...p, type: v }))}>
                <SelectTrigger data-testid="select-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sale">Venda</SelectItem>
                  <SelectItem value="rent">Arrendamento</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={form.propertyType} onValueChange={v => setForm(p => ({ ...p, propertyType: v }))}>
                <SelectTrigger data-testid="select-property-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="apartment">Apartamento</SelectItem>
                  <SelectItem value="house">Moradia</SelectItem>
                  <SelectItem value="villa">Vivenda</SelectItem>
                  <SelectItem value="commercial">Comercial</SelectItem>
                  <SelectItem value="land">Terreno</SelectItem>
                  <SelectItem value="garage">Garagem</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Estado</Label>
              <Select value={form.status} onValueChange={v => setForm(p => ({ ...p, status: v }))}>
                <SelectTrigger data-testid="select-status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="available">Disponível</SelectItem>
                  <SelectItem value="reserved">Reservado</SelectItem>
                  <SelectItem value="sold">Vendido</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Preço e Características</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Preço ({currencySym}) *</Label>
                <Input type="number" value={form.price} onChange={f("price")} placeholder={isBRL ? "350000" : "180000"} data-testid="input-price" />
              </div>
              <div className="space-y-1.5">
                <Label>Renda mensal ({currencySym})</Label>
                <Input type="number" value={form.rentalPrice} onChange={f("rentalPrice")} placeholder="Opcional" data-testid="input-rental-price" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label>Quartos</Label>
                <Input type="number" min="0" value={form.bedrooms} onChange={f("bedrooms")} data-testid="input-bedrooms" />
              </div>
              <div className="space-y-1.5">
                <Label>Casas de banho</Label>
                <Input type="number" min="0" value={form.bathrooms} onChange={f("bathrooms")} data-testid="input-bathrooms" />
              </div>
              <div className="space-y-1.5">
                <Label>Área (m²) *</Label>
                <Input type="number" min="0" value={form.area} onChange={f("area")} placeholder="90" data-testid="input-area" />
              </div>
            </div>

            {price > 0 && (
              <div className="bg-muted/50 rounded-md p-4 space-y-3" data-testid="commission-calculator">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Calculator className="h-4 w-4 text-primary" />
                  Calculadora de comissão
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="space-y-0.5">
                    <div className="text-xs text-muted-foreground">Preço de venda</div>
                    <div className="font-bold text-sm">{currencySym} {price.toLocaleString()}</div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs text-muted-foreground">
                      {franchise.taxLabel} ({(taxRate * 100).toFixed(0)}%)
                    </div>
                    <div className="font-bold text-sm text-orange-500">{currencySym} {taxAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs text-muted-foreground">
                      A tua comissão ({((franchise.commissionRate || 0.05) * 100).toFixed(0)}%)
                    </div>
                    <div className="font-bold text-base text-primary">{currencySym} {commission.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Upload className="h-4 w-4 text-primary" /> Fotos do Imóvel
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="border-2 border-dashed border-border rounded-md p-6 text-center space-y-3">
              <Upload className="h-8 w-8 text-muted-foreground mx-auto" />
              <div>
                <p className="text-sm font-medium">Carrega fotos diretamente</p>
                <p className="text-xs text-muted-foreground">JPG, PNG, WebP até 10MB cada</p>
              </div>
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFiles.length > 0}
                data-testid="button-upload-files"
              >
                {uploadingFiles.length > 0 ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> A carregar {uploadingFiles.length} foto(s)...</>
                ) : (
                  <><Upload className="h-4 w-4 mr-2" /> Selecionar fotos</>
                )}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={e => handleFileUpload(e.target.files)}
                data-testid="input-file-upload"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground">ou adiciona por URL</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            <div className="flex gap-2">
              <Input
                placeholder="https://... URL da foto"
                value={newImageUrl}
                onChange={e => setNewImageUrl(e.target.value)}
                onKeyDown={e => e.key === "Enter" && addImageUrl()}
                data-testid="input-image-url"
              />
              <Button variant="outline" onClick={addImageUrl} data-testid="button-add-image">
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {form.images.length > 0 && (
              <div className="grid grid-cols-3 gap-3">
                {form.images.map((url, i) => (
                  <div key={i} className="relative group" data-testid={`image-preview-${i}`}>
                    <img
                      src={url}
                      alt=""
                      className="w-full h-24 object-cover rounded-md border"
                      onError={e => { e.currentTarget.style.display = "none"; }}
                    />
                    {i === 0 && (
                      <div className="absolute bottom-1 left-1">
                        <Badge className="text-xs px-1.5 py-0.5">
                          <CheckCircle2 className="h-2.5 w-2.5 mr-1" />Principal
                        </Badge>
                      </div>
                    )}
                    <button
                      className="absolute top-1 right-1 bg-background/90 rounded-md p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => removeImage(i)}
                      data-testid={`button-remove-image-${i}`}
                    >
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          <Link href="/franqueado">
            <Button variant="outline" data-testid="button-cancel">Cancelar</Button>
          </Link>
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || uploadingFiles.length > 0 || !form.title || !form.price || !form.area || !form.city || !form.location}
            data-testid="button-save-property"
          >
            <Save className="h-4 w-4 mr-2" />
            {saveMutation.isPending ? "A guardar..." : isEdit ? "Atualizar imóvel" : "Publicar imóvel"}
          </Button>
        </div>
      </div>
    </div>
  );
}
