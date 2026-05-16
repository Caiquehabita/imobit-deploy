import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  ArrowLeft,
  Download,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Home,
  Building2,
  Trees,
  Store,
  Warehouse,
  HelpCircle,
  Plus,
  Link,
  MapPin,
  Euro,
  BedDouble,
  Bath,
  Square,
  ImagePlus,
  X,
  ListPlus,
  Globe,
  FileText,
  ExternalLink,
} from "lucide-react";

interface ImportFormData {
  title: string;
  description: string;
  location: string;
  city: string;
  state: string;
  price: string;
  propertyType: string;
  bedrooms: string;
  bathrooms: string;
  area: string;
  sourceUrl: string;
  sourceName: string;
  images: string[];
  features: string[];
  address: string;
  zipCode: string;
}

const PROPERTY_TYPES = [
  { value: "apartment", label: "Apartamento", icon: Building2 },
  { value: "house", label: "Moradia", icon: Home },
  { value: "land", label: "Terreno", icon: Trees },
  { value: "commercial", label: "Comercial", icon: Store },
  { value: "warehouse", label: "Armazem", icon: Warehouse },
  { value: "other", label: "Outro", icon: HelpCircle },
];

const INITIAL_FORM: ImportFormData = {
  title: "",
  description: "",
  location: "",
  city: "",
  state: "Setúbal",
  price: "",
  propertyType: "apartment",
  bedrooms: "",
  bathrooms: "",
  area: "",
  sourceUrl: "",
  sourceName: "",
  images: [],
  features: [],
  address: "",
  zipCode: "",
};

type ImportMode = "url" | "bulk";

export default function AdminPropertyImport() {
  const { isAuthenticated, isLoading: authLoading } = useAdminAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [importMode, setImportMode] = useState<ImportMode>("url");
  const [importUrl, setImportUrl] = useState("");
  const [formData, setFormData] = useState<ImportFormData>(INITIAL_FORM);
  const [importStatus, setImportStatus] = useState<"idle" | "success" | "error">("idle");
  const [importMessage, setImportMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState("");

  const [bulkUrls, setBulkUrls] = useState("");
  const [bulkResults, setBulkResults] = useState<any>(null);
  const [shareLinks, setShareLinks] = useState<any>(null);

  const importMutation = useMutation({
    mutationFn: async (url: string) => {
      return await apiRequest("POST", "/api/admin/property-import", { url });
    },
    onSuccess: (result: any) => {
      if (result.success && result.data) {
        setFormData({
          title: result.data.title || "",
          description: result.data.description || "",
          location: result.data.location || "",
          city: result.data.city || "",
          state: result.data.state || "Setúbal",
          price: result.data.price?.toString() || "",
          propertyType: result.data.propertyType || "apartment",
          bedrooms: result.data.bedrooms?.toString() || "",
          bathrooms: result.data.bathrooms?.toString() || "",
          area: result.data.area?.toString() || "",
          sourceUrl: result.data.sourceUrl || importUrl,
          sourceName: result.data.sourceName || "",
          images: result.data.images || [],
          features: result.data.features || [],
          address: "",
          zipCode: "",
        });
        setImportStatus("success");
        setImportMessage(`Dados extraidos com sucesso via ${result.strategy || "scraping"}! Revise e guarde.`);
        setShowForm(true);
        toast({ title: "Importacao concluida", description: "Dados preenchidos automaticamente." });
      } else {
        setImportStatus("error");
        setImportMessage(result.error || "Nao foi possivel extrair automaticamente.");
        setShowForm(true);
        setFormData({ ...INITIAL_FORM, sourceUrl: importUrl });
        toast({ title: "Importacao parcial", description: "Preencha manualmente.", variant: "destructive" });
      }
    },
    onError: (error: any) => {
      setImportStatus("error");
      setImportMessage(error.message || "Erro ao conectar. Use o formulario manual.");
      setShowForm(true);
      setFormData({ ...INITIAL_FORM, sourceUrl: importUrl });
      toast({ title: "Erro na importacao", variant: "destructive" });
    },
  });

  const bulkImportMutation = useMutation({
    mutationFn: async () => {
      const urls = bulkUrls.split("\n").map(u => u.trim()).filter(Boolean);
      return await apiRequest("POST", "/api/admin/property-import/bulk", { urls });
    },
    onSuccess: (result: any) => {
      setBulkResults(result);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/properties"] });
      queryClient.invalidateQueries({ queryKey: ["/api/properties"] });
      toast({
        title: "Importacao em massa concluida",
        description: `${result.success || 0} importados, ${result.failed || 0} falharam`,
      });
    },
    onError: (error: any) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/admin/property-import/create", {
        title: formData.title,
        description: formData.description,
        price: formData.price,
        location: formData.location || formData.city,
        city: formData.city,
        state: formData.state,
        propertyType: formData.propertyType,
        bedrooms: formData.bedrooms,
        bathrooms: formData.bathrooms,
        area: formData.area,
        images: formData.images,
        features: formData.features,
        sourceUrl: formData.sourceUrl,
        sourceName: formData.sourceName,
        address: formData.address,
        zipCode: formData.zipCode,
      });
    },
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/properties"] });
      queryClient.invalidateQueries({ queryKey: ["/api/properties"] });
      const fbMsg = result.shareLinks ? " A publicar no Facebook..." : "";
      toast({ title: "Imovel criado com sucesso!" + fbMsg, description: `"${formData.title}" adicionado ao catalogo.` });
      if (result.shareLinks) {
        setShareLinks(result.shareLinks);
      }
      setFormData(INITIAL_FORM);
      setShowForm(false);
      setImportUrl("");
      setImportStatus("idle");
      setImportMessage("");
    },
    onError: (error: any) => {
      toast({ title: "Erro ao criar imovel", description: error.message, variant: "destructive" });
    },
  });

  const addImage = () => {
    if (newImageUrl.trim() && !formData.images.includes(newImageUrl.trim())) {
      setFormData({ ...formData, images: [...formData.images, newImageUrl.trim()] });
      setNewImageUrl("");
    }
  };

  const removeImage = (index: number) => {
    setFormData({ ...formData, images: formData.images.filter((_, i) => i !== index) });
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" data-testid="loading-spinner" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">Acesso restrito. Faca login como administrador.</p>
            <Button className="mt-4" onClick={() => setLocation("/admin/login")} data-testid="btn-go-admin">
              Ir para Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl p-4 space-y-6">
      <div className="flex items-center gap-4 flex-wrap">
        <Button variant="ghost" onClick={() => setLocation("/admin/properties")} data-testid="btn-back-admin">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Admin
        </Button>
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Importar Imoveis</h1>
          <p className="text-sm text-muted-foreground">Importe imoveis de sites parceiros por URL</p>
        </div>
      </div>

      <div className="flex gap-2">
        <Button
          variant={importMode === "url" ? "default" : "outline"}
          onClick={() => setImportMode("url")}
          data-testid="btn-mode-url"
        >
          <Link className="h-4 w-4 mr-2" />
          Por URL
        </Button>
        <Button
          variant={importMode === "bulk" ? "default" : "outline"}
          onClick={() => setImportMode("bulk")}
          data-testid="btn-mode-bulk"
        >
          <ListPlus className="h-4 w-4 mr-2" />
          Em Massa
        </Button>
      </div>

      {importMode === "url" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              Importar por URL
            </CardTitle>
            <CardDescription>
              Cole o link do imovel de qualquer site (Idealista, RE/MAX, ERA, Century21, Imovirtual, SAPO Casa, etc.)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="https://www.idealista.pt/imovel/12345678/"
                value={importUrl}
                onChange={(e) => setImportUrl(e.target.value)}
                data-testid="input-import-url"
              />
              <Button
                onClick={() => {
                  if (!importUrl.trim()) return;
                  setImportStatus("idle");
                  setImportMessage("");
                  importMutation.mutate(importUrl.trim());
                }}
                disabled={importMutation.isPending || !importUrl.trim()}
                data-testid="btn-import-url"
              >
                {importMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Download className="h-4 w-4 mr-2" />
                )}
                Importar
              </Button>
            </div>

            {importStatus !== "idle" && (
              <div className={`flex items-center gap-2 p-3 rounded-md ${importStatus === "success" ? "bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400" : "bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400"}`}>
                {importStatus === "success" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
                <span className="text-sm">{importMessage}</span>
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground">Sites suportados:</span>
              {["Idealista", "RE/MAX", "ERA", "Century21", "Imovirtual", "SAPO Casa", "SuperCasa", "CustoJusto", "IAD", "KW"].map(site => (
                <Badge key={site} variant="outline">{site}</Badge>
              ))}
            </div>

            <Button
              variant="outline"
              onClick={() => {
                setShowForm(true);
                setFormData({ ...INITIAL_FORM });
              }}
              data-testid="btn-manual-form"
            >
              <FileText className="h-4 w-4 mr-2" />
              Preencher Manualmente
            </Button>
          </CardContent>
        </Card>
      )}

      {importMode === "bulk" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ListPlus className="h-5 w-5" />
              Importacao em Massa
            </CardTitle>
            <CardDescription>
              Cole varios links (um por linha). Max 20 URLs por vez.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder={"https://www.idealista.pt/imovel/123/\nhttps://www.remax.pt/imovel/456/\nhttps://www.era.pt/imovel/789/"}
              value={bulkUrls}
              onChange={(e) => setBulkUrls(e.target.value)}
              rows={6}
              data-testid="textarea-bulk-urls"
            />
            <div className="flex items-center gap-2">
              <Button
                onClick={() => bulkImportMutation.mutate()}
                disabled={bulkImportMutation.isPending || !bulkUrls.trim()}
                data-testid="btn-bulk-import"
              >
                {bulkImportMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Download className="h-4 w-4 mr-2" />
                )}
                Importar Todos
              </Button>
              <span className="text-sm text-muted-foreground">
                {bulkUrls.split("\n").filter(u => u.trim()).length} URLs
              </span>
            </div>

            {bulkResults && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="default">{bulkResults.success} importados</Badge>
                  {bulkResults.failed > 0 && <Badge variant="destructive">{bulkResults.failed} falharam</Badge>}
                </div>
                <div className="space-y-1 max-h-60 overflow-y-auto">
                  {bulkResults.results?.map((r: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-sm p-2 rounded-md border" data-testid={`bulk-result-${i}`}>
                      {r.success ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                      )}
                      <span className="truncate flex-1">{r.title || r.url}</span>
                      {r.error && <span className="text-xs text-muted-foreground">{r.error}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {showForm && importMode === "url" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Dados do Imovel
            </CardTitle>
            <CardDescription>
              Revise os dados extraidos e ajuste se necessario antes de guardar.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Titulo</Label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Ex: T3 em Setubal com Vista Mar"
                  data-testid="input-title"
                />
              </div>

              <div className="sm:col-span-2">
                <Label>Descricao</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={4}
                  placeholder="Descricao do imovel..."
                  data-testid="input-description"
                />
              </div>

              <div>
                <Label className="flex items-center gap-1"><Euro className="h-3 w-3" /> Preco</Label>
                <Input
                  type="number"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="150000"
                  data-testid="input-price"
                />
              </div>

              <div>
                <Label>Tipo de Imovel</Label>
                <Select
                  value={formData.propertyType}
                  onValueChange={(v) => setFormData({ ...formData, propertyType: v })}
                >
                  <SelectTrigger data-testid="select-property-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROPERTY_TYPES.map(t => (
                      <SelectItem key={t.value} value={t.value}>
                        <span className="flex items-center gap-2">
                          <t.icon className="h-4 w-4" />
                          {t.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="flex items-center gap-1"><MapPin className="h-3 w-3" /> Cidade</Label>
                <Input
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="Setubal"
                  data-testid="input-city"
                />
              </div>

              <div>
                <Label>Distrito</Label>
                <Input
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  placeholder="Setúbal"
                  data-testid="input-state"
                />
              </div>

              <div>
                <Label>Localizacao</Label>
                <Input
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="Centro, Bairro, Zona..."
                  data-testid="input-location"
                />
              </div>

              <div>
                <Label>Morada</Label>
                <Input
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Rua, numero..."
                  data-testid="input-address"
                />
              </div>

              <div>
                <Label className="flex items-center gap-1"><BedDouble className="h-3 w-3" /> Quartos</Label>
                <Input
                  type="number"
                  value={formData.bedrooms}
                  onChange={(e) => setFormData({ ...formData, bedrooms: e.target.value })}
                  placeholder="3"
                  data-testid="input-bedrooms"
                />
              </div>

              <div>
                <Label className="flex items-center gap-1"><Bath className="h-3 w-3" /> Casas de Banho</Label>
                <Input
                  type="number"
                  value={formData.bathrooms}
                  onChange={(e) => setFormData({ ...formData, bathrooms: e.target.value })}
                  placeholder="2"
                  data-testid="input-bathrooms"
                />
              </div>

              <div>
                <Label className="flex items-center gap-1"><Square className="h-3 w-3" /> Area (m2)</Label>
                <Input
                  type="number"
                  value={formData.area}
                  onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                  placeholder="100"
                  data-testid="input-area"
                />
              </div>

              <div>
                <Label>Fonte</Label>
                <div className="flex items-center gap-2">
                  <Input
                    value={formData.sourceName}
                    onChange={(e) => setFormData({ ...formData, sourceName: e.target.value })}
                    placeholder="idealista"
                    data-testid="input-source-name"
                  />
                  {formData.sourceUrl && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => window.open(formData.sourceUrl, "_blank")}
                      data-testid="btn-open-source"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div>
              <Label className="flex items-center gap-1 mb-2"><ImagePlus className="h-3 w-3" /> Imagens ({formData.images.length})</Label>
              {formData.images.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-3">
                  {formData.images.map((img, i) => (
                    <div key={i} className="relative group rounded-md overflow-hidden border aspect-square">
                      <img src={img} alt={`Foto ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        onClick={() => removeImage(i)}
                        className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        data-testid={`btn-remove-image-${i}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  placeholder="https://... (URL da imagem)"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addImage()}
                  data-testid="input-new-image"
                />
                <Button variant="outline" onClick={addImage} data-testid="btn-add-image">
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex gap-2 pt-4 border-t flex-wrap">
              <Button
                onClick={() => createMutation.mutate()}
                disabled={createMutation.isPending || !formData.title || !formData.price || !formData.city}
                data-testid="btn-save-property"
              >
                {createMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                )}
                Guardar Imovel
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowForm(false);
                  setFormData(INITIAL_FORM);
                  setImportStatus("idle");
                }}
                data-testid="btn-cancel-form"
              >
                Cancelar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {shareLinks && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              Imovel Guardado - Partilhar nas Redes Sociais
            </CardTitle>
            <CardDescription>
              O imovel foi publicado automaticamente na Pagina do Facebook. Use os links abaixo para partilhar no Marketplace e Grupos.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <a
              href={shareLinks.facebookMarketplace}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-3 rounded-md border hover-elevate"
              data-testid="link-share-marketplace"
            >
              <Store className="h-5 w-5 text-blue-600 shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-sm">Facebook Marketplace</p>
                <p className="text-xs text-muted-foreground">Publicar no Marketplace do Facebook</p>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </a>

            <a
              href={shareLinks.facebookGroups}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-3 rounded-md border hover-elevate"
              data-testid="link-share-groups"
            >
              <Globe className="h-5 w-5 text-blue-500 shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-sm">Facebook Grupos</p>
                <p className="text-xs text-muted-foreground">Partilhar nos Grupos do Facebook</p>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </a>

            <a
              href={shareLinks.facebookPage}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-3 rounded-md border hover-elevate"
              data-testid="link-share-page"
            >
              <Globe className="h-5 w-5 text-blue-700 shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-sm">Facebook Pagina</p>
                <p className="text-xs text-muted-foreground">Partilhar na Pagina do Facebook</p>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </a>

            <a
              href={shareLinks.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-3 rounded-md border hover-elevate"
              data-testid="link-share-whatsapp"
            >
              <ExternalLink className="h-5 w-5 text-green-600 shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-sm">WhatsApp</p>
                <p className="text-xs text-muted-foreground">Partilhar por WhatsApp</p>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </a>

            <div className="flex gap-2 pt-2 flex-wrap">
              <Button
                variant="outline"
                onClick={() => setShareLinks(null)}
                data-testid="btn-close-share"
              >
                Fechar
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShareLinks(null);
                  setShowForm(false);
                }}
                data-testid="btn-import-another"
              >
                <Plus className="h-4 w-4 mr-2" />
                Importar Outro
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
