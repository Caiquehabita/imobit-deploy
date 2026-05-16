import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
  Eye,
  Plus,
  Link,
  MapPin,
  Euro,
  Calendar,
  BedDouble,
  Bath,
  Square,
  ImagePlus,
  X,
  ListPlus,
  Search,
  Play,
  Pause,
  Clock,
  Globe,
  FileText,
} from "lucide-react";

interface AuctionFormData {
  title: string;
  description: string;
  location: string;
  city: string;
  district: string;
  basePrice: string;
  currentPrice: string;
  propertyType: string;
  bedrooms: string;
  bathrooms: string;
  area: string;
  auctionEndDate: string;
  sourceUrl: string;
  images: string[];
}

const PROPERTY_TYPES = [
  { value: "apartment", label: "Apartamento", icon: Building2 },
  { value: "house", label: "Moradia", icon: Home },
  { value: "land", label: "Terreno", icon: Trees },
  { value: "commercial", label: "Comercial", icon: Store },
  { value: "warehouse", label: "Armazem", icon: Warehouse },
  { value: "other", label: "Outro", icon: HelpCircle },
];

const INITIAL_FORM_DATA: AuctionFormData = {
  title: "",
  description: "",
  location: "",
  city: "",
  district: "",
  basePrice: "",
  currentPrice: "",
  propertyType: "apartment",
  bedrooms: "",
  bathrooms: "",
  area: "",
  auctionEndDate: "",
  sourceUrl: "",
  images: [],
};

const REGIONS = [
  { value: "setubal", label: "Setubal" },
  { value: "palmela", label: "Palmela" },
  { value: "almada", label: "Almada" },
  { value: "seixal", label: "Seixal" },
  { value: "barreiro", label: "Barreiro" },
  { value: "moita", label: "Moita" },
  { value: "montijo", label: "Montijo" },
  { value: "sesimbra", label: "Sesimbra" },
];

type ImportMode = "url" | "bulk" | "auto";

export default function AdminAuctionForm() {
  const { isAuthenticated, isLoading: authLoading } = useAdminAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [importMode, setImportMode] = useState<ImportMode>("url");
  const [importUrl, setImportUrl] = useState("");
  const [formData, setFormData] = useState<AuctionFormData>(INITIAL_FORM_DATA);
  const [importStatus, setImportStatus] = useState<"idle" | "success" | "error">("idle");
  const [importMessage, setImportMessage] = useState("");
  const [showManualForm, setShowManualForm] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState("");

  const [bulkUrls, setBulkUrls] = useState("");
  const [bulkAutoPublish, setBulkAutoPublish] = useState(true);
  const [bulkResults, setBulkResults] = useState<any>(null);

  const [selectedRegions, setSelectedRegions] = useState<string[]>(["setubal", "palmela"]);
  const [autoPublish, setAutoPublish] = useState(true);
  const [scanInterval, setScanInterval] = useState("60");

  const { data: scannerStatus } = useQuery({
    queryKey: ["/api/admin/auction-scanner/status"],
    enabled: isAuthenticated && importMode === "auto",
    refetchInterval: 10000,
  });

  const importMutation = useMutation({
    mutationFn: async (url: string) => {
      const response = await apiRequest("POST", "/api/admin/auction-import", { url });
      return response;
    },
    onSuccess: (result: any) => {
      if (result.success && result.data) {
        setFormData({
          title: result.data.title || "",
          description: result.data.description || "",
          location: result.data.location || "",
          city: result.data.city || "",
          district: result.data.district || "",
          basePrice: result.data.basePrice?.toString() || "",
          currentPrice: result.data.currentPrice?.toString() || "",
          propertyType: result.data.propertyType || "apartment",
          bedrooms: result.data.bedrooms?.toString() || "",
          bathrooms: result.data.bathrooms?.toString() || "",
          area: result.data.area?.toString() || "",
          auctionEndDate: result.data.auctionEndDate || "",
          sourceUrl: result.data.sourceUrl || importUrl,
          images: result.data.images || [],
        });
        setImportStatus("success");
        setImportMessage("Dados importados com sucesso! Revise e edite se necessario.");
        setShowManualForm(true);
        toast({ title: "Importacao concluida", description: "Os dados foram preenchidos automaticamente." });
      } else {
        setImportStatus("error");
        setImportMessage(result.error || "Nao foi possivel extrair os dados automaticamente.");
        setShowManualForm(true);
        setFormData({ ...INITIAL_FORM_DATA, sourceUrl: importUrl, currentPrice: "" });
        toast({ title: "Importacao parcial", description: "Preencha os dados manualmente.", variant: "destructive" });
      }
    },
    onError: (error: any) => {
      setImportStatus("error");
      setImportMessage(error.message || "Erro ao conectar com o site. Use o formulario manual.");
      setShowManualForm(true);
      setFormData({ ...INITIAL_FORM_DATA, sourceUrl: importUrl, currentPrice: "" });
      toast({ title: "Erro na importacao", description: "Use o formulario manual.", variant: "destructive" });
    },
  });

  const bulkImportMutation = useMutation({
    mutationFn: async () => {
      const urls = bulkUrls.split("\n").map(u => u.trim()).filter(Boolean);
      return await apiRequest("POST", "/api/admin/auction-import/bulk", { urls, autoPublish: bulkAutoPublish });
    },
    onSuccess: (result: any) => {
      setBulkResults(result);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/properties"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auctions"] });
      toast({
        title: "Importacao em massa concluida",
        description: `${result.success || 0} importados, ${result.failed || 0} falharam`,
      });
    },
    onError: (error: any) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    },
  });

  const scanMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/admin/auction-scanner/scan", {
        config: { regions: selectedRegions, autoPublish, scanInterval: parseInt(scanInterval) },
      });
    },
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/properties"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auctions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/auction-scanner/status"] });
      toast({
        title: "Pesquisa automatica concluida",
        description: `Encontrados: ${result.totalFound || 0}, Importados: ${result.imported || 0}`,
      });
    },
    onError: (error: any) => {
      toast({ title: "Erro na pesquisa", description: error.message, variant: "destructive" });
    },
  });

  const startAutoScanMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/admin/auction-scanner/start", {
        config: { regions: selectedRegions, autoPublish, scanInterval: parseInt(scanInterval) },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/auction-scanner/status"] });
      toast({ title: "Auto-scan iniciado", description: `A verificar a cada ${scanInterval} minutos` });
    },
  });

  const stopAutoScanMutation = useMutation({
    mutationFn: async () => await apiRequest("POST", "/api/admin/auction-scanner/stop"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/auction-scanner/status"] });
      toast({ title: "Auto-scan parado" });
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: formData.title,
        description: formData.description,
        location: formData.location || formData.city,
        city: formData.city,
        district: formData.district,
        basePrice: parseInt(formData.basePrice) || 0,
        currentPrice: formData.currentPrice ? parseInt(formData.currentPrice) : undefined,
        propertyType: formData.propertyType,
        bedrooms: formData.bedrooms ? parseInt(formData.bedrooms) : undefined,
        bathrooms: formData.bathrooms ? parseInt(formData.bathrooms) : undefined,
        area: formData.area ? parseInt(formData.area) : undefined,
        auctionEndDate: formData.auctionEndDate || undefined,
        sourceUrl: formData.sourceUrl,
        sourceId: formData.sourceUrl ? extractSourceId(formData.sourceUrl) : `manual-${Date.now()}`,
        images: formData.images,
        status: "active" as const,
      };
      return await apiRequest("POST", "/api/admin/auction-import/create", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/properties"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auctions"] });
      toast({ title: "Leilao criado", description: "O imovel foi adicionado aos leiloes com sucesso." });
      setTimeout(() => setLocation("/admin/auctions"), 1000);
    },
    onError: (error: any) => {
      toast({ title: "Erro ao criar leilao", description: error.message, variant: "destructive" });
    },
  });

  const handleImport = () => {
    if (!importUrl.trim()) {
      toast({ title: "URL obrigatoria", description: "Cole a URL do leilao.", variant: "destructive" });
      return;
    }
    setImportStatus("idle");
    setImportMessage("");
    importMutation.mutate(importUrl.trim());
  };

  const handleCreate = () => {
    if (!formData.title.trim()) {
      toast({ title: "Titulo obrigatorio", description: "Preencha o titulo do imovel.", variant: "destructive" });
      return;
    }
    if (!formData.basePrice || parseInt(formData.basePrice) <= 0) {
      toast({ title: "Preco obrigatorio", description: "Informe o preco base do leilao.", variant: "destructive" });
      return;
    }
    createMutation.mutate();
  };

  const handleAddImageUrl = () => {
    if (!newImageUrl.trim()) return;
    if (!newImageUrl.match(/^https?:\/\/.+\.(jpg|jpeg|png|webp|gif)/i)) {
      toast({ title: "URL invalida", description: "Informe uma URL de imagem valida.", variant: "destructive" });
      return;
    }
    setFormData({ ...formData, images: [...formData.images, newImageUrl.trim()] });
    setNewImageUrl("");
  };

  const handleRemoveImage = (index: number) => {
    setFormData({ ...formData, images: formData.images.filter((_, i) => i !== index) });
  };

  const toggleRegion = (region: string) => {
    setSelectedRegions(prev =>
      prev.includes(region) ? prev.filter(r => r !== region) : [...prev, region]
    );
  };

  if (!isAuthenticated && !authLoading) return null;

  const isFormValid = formData.title.trim() && parseInt(formData.basePrice) > 0;
  const bulkUrlCount = bulkUrls.split("\n").filter(u => u.trim()).length;

  return (
    <div className="space-y-6 pb-8">
      <header className="bg-background border-b">
        <div className="max-w-7xl mx-auto px-4 py-6 flex flex-wrap items-center gap-4">
          <Button variant="outline" size="sm" onClick={() => setLocation("/admin/auctions")} data-testid="button-back">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">Importar Leiloes</h1>
            <p className="text-muted-foreground text-sm">Importe do e-leiloes.pt ou adicione manualmente</p>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4">
        <div className="flex flex-wrap gap-2 mb-6">
          <Button
            variant={importMode === "url" ? "default" : "outline"}
            onClick={() => setImportMode("url")}
            data-testid="button-mode-url"
          >
            <Link className="h-4 w-4 mr-2" />
            Importar por URL
          </Button>
          <Button
            variant={importMode === "bulk" ? "default" : "outline"}
            onClick={() => setImportMode("bulk")}
            data-testid="button-mode-bulk"
          >
            <ListPlus className="h-4 w-4 mr-2" />
            Importacao em Massa
          </Button>
          <Button
            variant={importMode === "auto" ? "default" : "outline"}
            onClick={() => setImportMode("auto")}
            data-testid="button-mode-auto"
          >
            <Search className="h-4 w-4 mr-2" />
            Pesquisa Automatica
          </Button>
        </div>

        {importMode === "url" && (
          <div className="grid lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Download className="h-5 w-5" />
                    Importar por URL
                  </CardTitle>
                  <CardDescription>Cole a URL de um leilao do e-leiloes.pt para importar os dados</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="import-url">URL do Leilao</Label>
                    <div className="flex gap-2 mt-2">
                      <Input
                        id="import-url"
                        placeholder="https://e-leiloes.pt/evento/LO1421882025"
                        value={importUrl}
                        onChange={(e) => setImportUrl(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleImport()}
                        disabled={importMutation.isPending}
                        data-testid="input-import-url"
                      />
                      <Button onClick={handleImport} disabled={importMutation.isPending || !importUrl.trim()} data-testid="button-import">
                        {importMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                        <span className="ml-2 hidden sm:inline">Importar</span>
                      </Button>
                    </div>
                  </div>

                  {importStatus === "success" && (
                    <div className="flex items-start gap-3 p-3 rounded-md bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                      <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400 shrink-0 mt-0.5" />
                      <p className="text-sm text-green-800 dark:text-green-200">{importMessage}</p>
                    </div>
                  )}

                  {importStatus === "error" && (
                    <div className="flex items-start gap-3 p-3 rounded-md bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800">
                      <AlertCircle className="h-5 w-5 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-orange-800 dark:text-orange-200">{importMessage}</p>
                        <p className="text-xs text-orange-600 dark:text-orange-400 mt-2">
                          O formulario manual foi aberto abaixo com a URL preenchida. Visite o link do leilao, copie os dados e preencha o formulario.
                        </p>
                      </div>
                    </div>
                  )}

                  {!showManualForm && (
                    <div className="pt-2 border-t">
                      <Button variant="outline" onClick={() => { setShowManualForm(true); setImportStatus("idle"); }} className="w-full" data-testid="button-manual-mode">
                        <Plus className="h-4 w-4 mr-2" />
                        Ou adicione manualmente
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {showManualForm && renderManualForm()}
            </div>

            <div className="lg:col-span-2">
              <div className="sticky top-24 space-y-4">
                {renderPreview()}
                {renderTips()}
              </div>
            </div>
          </div>
        )}

        {importMode === "bulk" && (
          <div className="grid lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ListPlus className="h-5 w-5" />
                    Importacao em Massa
                  </CardTitle>
                  <CardDescription>Cole varias URLs do e-leiloes.pt (uma por linha) para importar todos de uma vez</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label>URLs dos Leiloes (uma por linha)</Label>
                    <Textarea
                      placeholder={"https://e-leiloes.pt/evento/LO1421882025\nhttps://e-leiloes.pt/evento/NP1117952025\nhttps://e-leiloes.pt/evento/LO9876542025"}
                      value={bulkUrls}
                      onChange={(e) => setBulkUrls(e.target.value)}
                      className="mt-2 min-h-[200px] font-mono text-sm"
                      data-testid="textarea-bulk-urls"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      {bulkUrlCount} URL{bulkUrlCount !== 1 ? "s" : ""} detectada{bulkUrlCount !== 1 ? "s" : ""} (max. 20)
                    </p>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-md bg-muted">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-muted-foreground" />
                      <Label htmlFor="bulk-auto-publish" className="text-sm cursor-pointer">Publicar automaticamente</Label>
                    </div>
                    <Switch id="bulk-auto-publish" checked={bulkAutoPublish} onCheckedChange={setBulkAutoPublish} data-testid="switch-bulk-auto-publish" />
                  </div>

                  <Button
                    onClick={() => bulkImportMutation.mutate()}
                    disabled={bulkImportMutation.isPending || bulkUrlCount === 0 || bulkUrlCount > 20}
                    className="w-full"
                    data-testid="button-bulk-import"
                  >
                    {bulkImportMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        A importar {bulkUrlCount} leiloes...
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4 mr-2" />
                        Importar {bulkUrlCount} Leiloes
                      </>
                    )}
                  </Button>

                  {bulkResults && (
                    <div className="space-y-3 pt-4 border-t">
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="default">{bulkResults.success || 0} importados</Badge>
                        {(bulkResults.failed || 0) > 0 && <Badge variant="destructive">{bulkResults.failed} falharam</Badge>}
                      </div>
                      
                      {bulkResults.results && (
                        <div className="space-y-1 max-h-[300px] overflow-y-auto">
                          {bulkResults.results.map((r: any, i: number) => (
                            <div key={i} className="flex items-center gap-2 text-sm p-2 rounded bg-muted/50">
                              {r.status === "success" ? (
                                <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                              ) : r.status === "duplicate" ? (
                                <FileText className="h-4 w-4 text-yellow-500 shrink-0" />
                              ) : (
                                <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                              )}
                              <span className="truncate flex-1">{r.title || r.url}</span>
                              <Badge variant={r.status === "success" ? "default" : r.status === "duplicate" ? "secondary" : "destructive"} className="shrink-0 text-xs">
                                {r.status === "success" ? "OK" : r.status === "duplicate" ? "Duplicado" : "Falhou"}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-2">
              <div className="sticky top-24 space-y-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Como funciona</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground space-y-2">
                    <p><strong>1.</strong> Cole as URLs do e-leiloes.pt, uma por linha</p>
                    <p><strong>2.</strong> Ative "Publicar automaticamente" para criar os leiloes diretamente</p>
                    <p><strong>3.</strong> Clique em "Importar" e aguarde o processamento</p>
                    <p><strong>4.</strong> Cada URL sera processada individualmente com intervalo de 2 segundos</p>
                    <p className="pt-2 text-xs border-t">Usa a API do e-leiloes.pt directamente para extrair os dados completos.</p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        )}

        {importMode === "auto" && (
          <div className="grid lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Search className="h-5 w-5" />
                    Pesquisa Automatica
                  </CardTitle>
                  <CardDescription>Pesquise automaticamente novos leiloes no e-leiloes.pt por regiao</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <Label className="mb-3 block">Regioes a pesquisar</Label>
                    <div className="flex flex-wrap gap-2">
                      {REGIONS.map((region) => (
                        <Badge
                          key={region.value}
                          variant={selectedRegions.includes(region.value) ? "default" : "outline"}
                          className={`cursor-pointer toggle-elevate ${selectedRegions.includes(region.value) ? "toggle-elevated" : ""}`}
                          onClick={() => toggleRegion(region.value)}
                          data-testid={`badge-region-${region.value}`}
                        >
                          <MapPin className="h-3 w-3 mr-1" />
                          {region.label}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="flex items-center justify-between p-3 rounded-md bg-muted">
                      <div className="flex items-center gap-2">
                        <Globe className="h-4 w-4 text-muted-foreground" />
                        <Label htmlFor="auto-publish" className="text-sm cursor-pointer">Publicar automaticamente</Label>
                      </div>
                      <Switch id="auto-publish" checked={autoPublish} onCheckedChange={setAutoPublish} data-testid="switch-auto-publish" />
                    </div>
                    <div>
                      <Label className="flex items-center gap-1 mb-2">
                        <Clock className="h-3 w-3" /> Intervalo (minutos)
                      </Label>
                      <Select value={scanInterval} onValueChange={setScanInterval}>
                        <SelectTrigger data-testid="select-scan-interval">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="30">30 minutos</SelectItem>
                          <SelectItem value="60">1 hora</SelectItem>
                          <SelectItem value="120">2 horas</SelectItem>
                          <SelectItem value="360">6 horas</SelectItem>
                          <SelectItem value="720">12 horas</SelectItem>
                          <SelectItem value="1440">24 horas</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button
                      onClick={() => scanMutation.mutate()}
                      disabled={scanMutation.isPending || selectedRegions.length === 0}
                      data-testid="button-scan-now"
                    >
                      {scanMutation.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          A pesquisar...
                        </>
                      ) : (
                        <>
                          <Search className="h-4 w-4 mr-2" />
                          Pesquisar Agora
                        </>
                      )}
                    </Button>

                    {scannerStatus?.isScheduled ? (
                      <Button variant="outline" onClick={() => stopAutoScanMutation.mutate()} disabled={stopAutoScanMutation.isPending} data-testid="button-stop-auto">
                        <Pause className="h-4 w-4 mr-2" />
                        Parar Auto-Scan
                      </Button>
                    ) : (
                      <Button variant="outline" onClick={() => startAutoScanMutation.mutate()} disabled={startAutoScanMutation.isPending || selectedRegions.length === 0} data-testid="button-start-auto">
                        <Play className="h-4 w-4 mr-2" />
                        Iniciar Auto-Scan
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              {scannerStatus && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Clock className="h-4 w-4" />
                      Estado do Scanner
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={scannerStatus.isScanning ? "default" : "secondary"}>
                        {scannerStatus.isScanning ? "A pesquisar..." : "Parado"}
                      </Badge>
                      <Badge variant={scannerStatus.isScheduled ? "default" : "outline"}>
                        {scannerStatus.isScheduled ? "Agendado" : "Nao agendado"}
                      </Badge>
                    </div>

                    {scannerStatus.lastScanTime && (
                      <p className="text-sm text-muted-foreground">
                        Ultima pesquisa: {new Date(scannerStatus.lastScanTime).toLocaleString("pt-PT")}
                      </p>
                    )}

                    {scannerStatus.lastScanResult && (
                      <div className="grid grid-cols-4 gap-2 text-center">
                        <div className="p-2 rounded bg-muted">
                          <p className="text-lg font-bold">{scannerStatus.lastScanResult.totalFound}</p>
                          <p className="text-xs text-muted-foreground">Encontrados</p>
                        </div>
                        <div className="p-2 rounded bg-muted">
                          <p className="text-lg font-bold text-green-600">{scannerStatus.lastScanResult.imported}</p>
                          <p className="text-xs text-muted-foreground">Importados</p>
                        </div>
                        <div className="p-2 rounded bg-muted">
                          <p className="text-lg font-bold">{scannerStatus.lastScanResult.skipped}</p>
                          <p className="text-xs text-muted-foreground">Duplicados</p>
                        </div>
                        <div className="p-2 rounded bg-muted">
                          <p className="text-lg font-bold text-red-600">{scannerStatus.lastScanResult.failed}</p>
                          <p className="text-xs text-muted-foreground">Falharam</p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>

            <div className="lg:col-span-2">
              <div className="sticky top-24 space-y-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Como funciona</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground space-y-3">
                    <div className="p-3 rounded bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                      <p className="font-medium text-green-800 dark:text-green-200 mb-1">API do e-leiloes.pt integrada</p>
                      <p className="text-xs text-green-700 dark:text-green-300">
                        A pesquisa automatica usa directamente a API do e-leiloes.pt para encontrar leiloes activos na regiao seleccionada.
                      </p>
                    </div>
                    <p><strong>Funcionalidades:</strong></p>
                    <ol className="list-decimal list-inside space-y-1 text-xs">
                      <li>Pesquisa por regiao (Setubal, Palmela, Almada, etc.)</li>
                      <li>Extrai titulo, fotos, localizacao, tipo, area e preco</li>
                      <li>Publicacao automatica dos imoveis encontrados</li>
                      <li>Agendamento para pesquisa periodica automatica</li>
                    </ol>
                    <p className="text-xs border-t pt-2">
                      <strong>Nota:</strong> Apenas leiloes activos sao encontrados na pesquisa. Leiloes terminados podem ser importados manualmente por URL.
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );

  function renderManualForm() {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Dados do Imovel
          </CardTitle>
          <CardDescription>
            {importStatus === "success" ? "Revise e edite os dados importados" : "Preencha os dados do imovel em leilao"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4">
            <div>
              <Label htmlFor="title" className="flex items-center gap-1">Titulo <span className="text-red-500">*</span></Label>
              <Input id="title" placeholder="Ex: Apartamento T2 em Setubal" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="mt-2" data-testid="input-title" />
            </div>
            <div>
              <Label htmlFor="description">Descricao</Label>
              <Textarea id="description" placeholder="Descricao detalhada do imovel..." value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="mt-2" rows={4} data-testid="input-description" />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="location" className="flex items-center gap-1"><MapPin className="h-3 w-3" /> Localizacao</Label>
              <Input id="location" placeholder="Bairro/Zona" value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} className="mt-2" data-testid="input-location" />
            </div>
            <div>
              <Label htmlFor="city">Cidade</Label>
              <Input id="city" placeholder="Ex: Setubal" value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} className="mt-2" data-testid="input-city" />
            </div>
            <div>
              <Label htmlFor="district">Distrito</Label>
              <Input id="district" placeholder="Ex: Setubal" value={formData.district} onChange={(e) => setFormData({ ...formData, district: e.target.value })} className="mt-2" data-testid="input-district" />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="basePrice" className="flex items-center gap-1"><Euro className="h-3 w-3" /> Preco Base <span className="text-red-500">*</span></Label>
              <Input id="basePrice" type="number" placeholder="50000" value={formData.basePrice} onChange={(e) => setFormData({ ...formData, basePrice: e.target.value })} className="mt-2" min="0" data-testid="input-base-price" />
            </div>
            <div>
              <Label htmlFor="currentPrice" className="flex items-center gap-1"><Euro className="h-3 w-3" /> Lance Actual</Label>
              <Input id="currentPrice" type="number" placeholder="55000" value={formData.currentPrice} onChange={(e) => setFormData({ ...formData, currentPrice: e.target.value })} className="mt-2" min="0" data-testid="input-current-price" />
            </div>
            <div>
              <Label htmlFor="propertyType">Tipo de Imovel</Label>
              <Select value={formData.propertyType} onValueChange={(value) => setFormData({ ...formData, propertyType: value })}>
                <SelectTrigger className="mt-2" data-testid="select-property-type"><SelectValue placeholder="Selecione o tipo" /></SelectTrigger>
                <SelectContent>
                  {PROPERTY_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      <span className="flex items-center gap-2"><type.icon className="h-4 w-4" />{type.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="bedrooms" className="flex items-center gap-1"><BedDouble className="h-3 w-3" /> Quartos</Label>
              <Input id="bedrooms" type="number" placeholder="2" value={formData.bedrooms} onChange={(e) => setFormData({ ...formData, bedrooms: e.target.value })} className="mt-2" min="0" data-testid="input-bedrooms" />
            </div>
            <div>
              <Label htmlFor="bathrooms" className="flex items-center gap-1"><Bath className="h-3 w-3" /> WC</Label>
              <Input id="bathrooms" type="number" placeholder="1" value={formData.bathrooms} onChange={(e) => setFormData({ ...formData, bathrooms: e.target.value })} className="mt-2" min="0" data-testid="input-bathrooms" />
            </div>
            <div>
              <Label htmlFor="area" className="flex items-center gap-1"><Square className="h-3 w-3" /> Area (m2)</Label>
              <Input id="area" type="number" placeholder="85" value={formData.area} onChange={(e) => setFormData({ ...formData, area: e.target.value })} className="mt-2" min="0" data-testid="input-area" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="auctionEndDate" className="flex items-center gap-1"><Calendar className="h-3 w-3" /> Data de Fim do Leilao</Label>
              <Input id="auctionEndDate" type="datetime-local" value={formData.auctionEndDate} onChange={(e) => setFormData({ ...formData, auctionEndDate: e.target.value })} className="mt-2" data-testid="input-auction-end-date" />
            </div>
            <div>
              <Label htmlFor="sourceUrl" className="flex items-center gap-1"><Link className="h-3 w-3" /> URL de Origem</Label>
              <Input id="sourceUrl" placeholder="https://e-leiloes.pt/evento/..." value={formData.sourceUrl} onChange={(e) => setFormData({ ...formData, sourceUrl: e.target.value })} className="mt-2" data-testid="input-source-url" />
            </div>
          </div>

          <div className="space-y-3">
            <Label className="flex items-center gap-1"><ImagePlus className="h-3 w-3" /> Imagens</Label>
            <div className="flex gap-2">
              <Input placeholder="Cole a URL da imagem (jpg, png, webp)" value={newImageUrl} onChange={(e) => setNewImageUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddImageUrl())} data-testid="input-new-image-url" />
              <Button type="button" variant="outline" size="icon" onClick={handleAddImageUrl} data-testid="button-add-image"><Plus className="h-4 w-4" /></Button>
            </div>
            {formData.images.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {formData.images.map((img, index) => (
                  <div key={index} className="relative group aspect-square rounded-md overflow-hidden border bg-muted">
                    <img src={img} alt={`Imagem ${index + 1}`} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400"; }} />
                    <button type="button" onClick={() => handleRemoveImage(index)} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity" data-testid={`button-remove-image-${index}`}>
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3 pt-4 border-t">
            <Button onClick={handleCreate} disabled={createMutation.isPending || !isFormValid} className="flex-1 sm:flex-none bg-green-600 hover:bg-green-700" data-testid="button-create-auction">
              {createMutation.isPending ? (<><Loader2 className="h-4 w-4 mr-2 animate-spin" />A criar...</>) : (<><CheckCircle2 className="h-4 w-4 mr-2" />Criar Leilao</>)}
            </Button>
            <Button variant="outline" onClick={() => { setFormData(INITIAL_FORM_DATA); setImportUrl(""); setImportStatus("idle"); setShowManualForm(false); }} disabled={createMutation.isPending} data-testid="button-clear-form">
              Limpar Tudo
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  function renderPreview() {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base"><Eye className="h-4 w-4" /> Preview</CardTitle>
        </CardHeader>
        <CardContent>
          {formData.title || formData.basePrice ? (
            <div className="space-y-4">
              {formData.images.length > 0 ? (
                <div className="aspect-video rounded-md overflow-hidden bg-muted">
                  <img src={formData.images[0]} alt={formData.title || "Preview"} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400"; }} />
                </div>
              ) : (
                <div className="aspect-video rounded-md bg-muted flex items-center justify-center"><ImagePlus className="h-12 w-12 text-muted-foreground/50" /></div>
              )}
              <div className="space-y-2">
                <h3 className="font-semibold text-lg leading-tight">{formData.title || "Titulo do imovel"}</h3>
                {(formData.city || formData.district || formData.location) && (
                  <p className="text-sm text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{[formData.location, formData.city, formData.district].filter(Boolean).join(", ")}</p>
                )}
                {formData.currentPrice && parseInt(formData.currentPrice) > 0 ? (
                  <div>
                    <p className="text-2xl font-bold text-green-600 dark:text-green-400">{parseInt(formData.currentPrice).toLocaleString("pt-PT")} EUR <span className="text-sm font-normal text-muted-foreground">(lance actual)</span></p>
                    {formData.basePrice && <p className="text-sm text-muted-foreground line-through">{parseInt(formData.basePrice).toLocaleString("pt-PT")} EUR (base)</p>}
                  </div>
                ) : formData.basePrice ? (
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">{parseInt(formData.basePrice).toLocaleString("pt-PT")} EUR</p>
                ) : null}
                <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
                  {formData.propertyType && <span className="flex items-center gap-1 bg-muted px-2 py-1 rounded">{PROPERTY_TYPES.find((t) => t.value === formData.propertyType)?.label}</span>}
                  {formData.bedrooms && <span className="flex items-center gap-1 bg-muted px-2 py-1 rounded"><BedDouble className="h-3 w-3" />{formData.bedrooms} quartos</span>}
                  {formData.bathrooms && <span className="flex items-center gap-1 bg-muted px-2 py-1 rounded"><Bath className="h-3 w-3" />{formData.bathrooms} WC</span>}
                  {formData.area && <span className="flex items-center gap-1 bg-muted px-2 py-1 rounded"><Square className="h-3 w-3" />{formData.area} m2</span>}
                </div>
                {formData.sourceUrl && (
                  <a href={formData.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline flex items-center gap-1">
                    <Link className="h-3 w-3" /> Ver leilao original
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-muted-foreground"><Eye className="h-12 w-12 mx-auto mb-3 opacity-30" /><p>Preencha os dados para visualizar o preview</p></div>
          )}
        </CardContent>
      </Card>
    );
  }

  function renderTips() {
    return (
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Dicas</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p><strong>Importacao automatica:</strong> Cole a URL completa do leilao no e-leiloes.pt.</p>
          <p><strong>Se a importacao falhar:</strong> O site pode ter protecao anti-bot. Use o formulario manual.</p>
          <p><strong>Imagens:</strong> Adicione URLs de imagens publicas do imovel para melhor apresentacao.</p>
        </CardContent>
      </Card>
    );
  }
}

function extractSourceId(url: string): string {
  const patterns = [
    /e-leiloes\.pt\/evento\/([A-Z0-9]+)/i,
    /e-leiloes\.pt\/[^\/]+\/([A-Z0-9]+)/i,
    /([A-Z]{2}\d+)/i,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return `url-${Date.now()}`;
}
