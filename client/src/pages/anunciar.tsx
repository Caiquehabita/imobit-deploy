import { useState, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { trackWhatsAppClick } from "@/lib/gtag";
import { Link } from "wouter";
import logoImage from "@assets/logo_optimized.png";
import {
  Building2,
  Send,
  Calculator,
  MessageCircle,
  Sparkles,
  Share2,
  Image,
  Bed,
  Bath,
  Maximize,
  MapPin,
  Euro,
  CheckCircle2,
  Copy,
  Check,
  ArrowRight,
  Home,
  FileText,
  TrendingUp,
  ClipboardList,
  Phone,
  Upload,
  X,
  Eye,
  Zap,
  Download,
  Camera,
  ExternalLink,
} from "lucide-react";
import type { Property } from "@shared/schema";
import { SiWhatsapp, SiInstagram, SiFacebook } from "react-icons/si";

const formatPrice = (val: number) =>
  val.toLocaleString("pt-PT", { minimumFractionDigits: 0 });

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      data-testid="button-copy-template"
    >
      {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
    </Button>
  );
}

const propertyTemplates = [
  { label: "T1 Setúbal", propertyType: "apartment", title: "T1 em Setúbal", bedrooms: "1", bathrooms: "1", area: "55", city: "Setúbal", price: "95000" },
  { label: "T2 Almada", propertyType: "apartment", title: "T2 em Almada", bedrooms: "2", bathrooms: "1", area: "80", city: "Almada", price: "150000" },
  { label: "T3 Seixal", propertyType: "apartment", title: "T3 no Seixal", bedrooms: "3", bathrooms: "2", area: "110", city: "Seixal", price: "195000" },
  { label: "Moradia Palmela", propertyType: "house", title: "Moradia em Palmela", bedrooms: "4", bathrooms: "3", area: "200", city: "Palmela", price: "320000" },
  { label: "Terreno Sesimbra", propertyType: "land", title: "Terreno em Sesimbra", bedrooms: "0", bathrooms: "0", area: "500", city: "Sesimbra", price: "85000" },
  { label: "Loja Barreiro", propertyType: "commercial", title: "Loja no Barreiro", bedrooms: "0", bathrooms: "1", area: "60", city: "Barreiro", price: "120000" },
];

const propertyTypeLabels: Record<string, string> = {
  apartment: "Apartamento",
  house: "Moradia",
  condo: "Condomínio",
  land: "Terreno",
  commercial: "Comercial",
};

function PropertyForm() {
  const { toast } = useToast();
  const [submitted, setSubmitted] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [photos, setPhotos] = useState<{ file: File; preview: string }[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const cleanupPhotos = (photoList: { file: File; preview: string }[]) => {
    photoList.forEach((p) => URL.revokeObjectURL(p.preview));
  };

  const [form, setForm] = useState({
    name: "",
    phone: "",
    title: "",
    location: "",
    city: "Setúbal",
    price: "",
    bedrooms: "0",
    bathrooms: "1",
    area: "",
    propertyType: "apartment",
    type: "sale",
    description: "",
  });

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const newPhotos = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, 10 - photos.length)
      .map((file) => ({ file, preview: URL.createObjectURL(file) }));
    if (newPhotos.length === 0) return;
    setPhotos((prev) => [...prev, ...newPhotos]);
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/community-listings", {
        type: "vendo",
        name: form.name,
        phone: form.phone,
        location: form.location || form.city,
        propertyType: form.propertyType,
        budget: form.price,
        message: `${form.title} | ${form.bedrooms}Q ${form.bathrooms}WC ${form.area}m² | ${form.description}`,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/community-listings"] });
      setSubmitted(true);
      toast({ title: "Anuncio publicado!", description: "O seu imovel foi adicionado a Central de Procura e Venda." });
    },
    onError: () => {
      toast({ title: "Erro", description: "Nao foi possivel publicar. Tente novamente.", variant: "destructive" });
    },
  });

  const applyTemplate = (tpl: typeof propertyTemplates[0]) => {
    setForm((prev) => ({
      ...prev,
      title: tpl.title,
      propertyType: tpl.propertyType,
      bedrooms: tpl.bedrooms,
      bathrooms: tpl.bathrooms,
      area: tpl.area,
      city: tpl.city,
      price: tpl.price,
    }));
    toast({ title: "Template aplicado!", description: `Campos preenchidos com "${tpl.label}". Ajuste conforme necessario.` });
  };

  if (submitted) {
    const shareText = `${form.title} - ${Number(form.price).toLocaleString("pt-PT")} EUR | ${form.bedrooms}Q ${form.area}m² em ${form.location || form.city}. Veja mais na Central de Imoveis!`;
    const shareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-4 text-center">
        <div className="h-16 w-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
        </div>
        <h3 className="font-semibold text-lg">Anuncio Publicado com Sucesso!</h3>
        <p className="text-sm text-muted-foreground max-w-sm">
          O seu imovel ja esta visivel na Central de Procura e Venda. Potenciais compradores podem contacta-lo diretamente.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => window.open(shareUrl, "_blank")}
            data-testid="button-share-whatsapp-success"
          >
            <SiWhatsapp className="h-4 w-4 text-green-600" />
            Partilhar no WhatsApp
          </Button>
          <Button variant="outline" onClick={() => { setSubmitted(false); cleanupPhotos(photos); setPhotos([]); }} data-testid="button-new-listing">
            Publicar Outro
          </Button>
          <Link href="/">
            <Button data-testid="button-go-home">Ver na Pagina Inicial</Button>
          </Link>
        </div>
      </div>
    );
  }

  const update = (key: string, val: string) => setForm((prev) => ({ ...prev, [key]: val }));

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">Preencher rapido com template:</p>
        <div className="flex flex-wrap gap-2">
          {propertyTemplates.map((tpl) => (
            <Button
              key={tpl.label}
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => applyTemplate(tpl)}
              data-testid={`button-template-${tpl.label.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <Zap className="h-3 w-3" />
              {tpl.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="anunciar-name">Nome Completo *</Label>
          <Input id="anunciar-name" placeholder="O seu nome" value={form.name} onChange={(e) => update("name", e.target.value)} data-testid="input-anunciar-name" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="anunciar-phone">Telefone / WhatsApp *</Label>
          <Input id="anunciar-phone" placeholder="912 345 678" value={form.phone} onChange={(e) => update("phone", e.target.value)} data-testid="input-anunciar-phone" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="anunciar-title">Titulo do Imovel *</Label>
        <Input id="anunciar-title" placeholder="ex: T3 Renovado com Vista Mar" value={form.title} onChange={(e) => update("title", e.target.value)} data-testid="input-anunciar-title" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="anunciar-location">Localizacao</Label>
          <Input id="anunciar-location" placeholder="Bairro / Zona" value={form.location} onChange={(e) => update("location", e.target.value)} data-testid="input-anunciar-location" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="anunciar-city">Cidade</Label>
          <Input id="anunciar-city" value={form.city} onChange={(e) => update("city", e.target.value)} data-testid="input-anunciar-city" />
        </div>
        <div className="space-y-1.5">
          <Label>Tipo de Negocio</Label>
          <Select value={form.type} onValueChange={(v) => update("type", v)}>
            <SelectTrigger data-testid="select-anunciar-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sale">Venda</SelectItem>
              <SelectItem value="rent">Arrendamento</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <Label>Tipo de Imovel</Label>
          <Select value={form.propertyType} onValueChange={(v) => update("propertyType", v)}>
            <SelectTrigger data-testid="select-anunciar-property-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="apartment">Apartamento</SelectItem>
              <SelectItem value="house">Moradia</SelectItem>
              <SelectItem value="condo">Condominio</SelectItem>
              <SelectItem value="land">Terreno</SelectItem>
              <SelectItem value="commercial">Comercial</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="anunciar-price">Preco (EUR)</Label>
          <Input id="anunciar-price" type="number" placeholder="150000" value={form.price} onChange={(e) => update("price", e.target.value)} data-testid="input-anunciar-price" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="anunciar-beds">Quartos</Label>
          <Input id="anunciar-beds" type="number" value={form.bedrooms} onChange={(e) => update("bedrooms", e.target.value)} data-testid="input-anunciar-beds" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="anunciar-area">Area (m2)</Label>
          <Input id="anunciar-area" type="number" placeholder="100" value={form.area} onChange={(e) => update("area", e.target.value)} data-testid="input-anunciar-area" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Fotos do Imovel</Label>
        <div
          className={`border-2 border-dashed rounded-md p-6 text-center transition-colors cursor-pointer ${
            isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-muted-foreground/50"
          }`}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFiles(e.dataTransfer.files); }}
          onClick={() => document.getElementById("photo-input")?.click()}
          data-testid="dropzone-photos"
        >
          <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">
            Arraste fotos aqui ou clique para selecionar
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Ate 10 fotos (JPG, PNG)
          </p>
          <input
            id="photo-input"
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
            data-testid="input-photo-upload"
          />
        </div>
        {photos.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {photos.map((photo, i) => (
              <div key={i} className="relative group">
                <img
                  src={photo.preview}
                  alt={`Foto ${i + 1}`}
                  className="h-20 w-20 object-cover rounded-md border"
                  data-testid={`img-photo-preview-${i}`}
                />
                <button
                  onClick={(e) => { e.stopPropagation(); removePhoto(i); }}
                  className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center text-xs"
                  data-testid={`button-remove-photo-${i}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="anunciar-desc">Descricao</Label>
        <Textarea id="anunciar-desc" placeholder="Descreva o imovel: estado, caracteristicas especiais, motivo de venda..." value={form.description} onChange={(e) => update("description", e.target.value)} className="min-h-[100px] resize-none" data-testid="textarea-anunciar-desc" />
      </div>

      {form.title && (
        <div className="space-y-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => setShowPreview(!showPreview)}
            data-testid="button-toggle-preview"
          >
            <Eye className="h-4 w-4" />
            {showPreview ? "Ocultar pre-visualizacao" : "Ver pre-visualizacao do anuncio"}
          </Button>

          {showPreview && (
            <Card className="overflow-hidden">
              <div className="relative">
                {photos.length > 0 ? (
                  <img src={photos[0].preview} alt="Preview" className="w-full h-48 object-cover" />
                ) : (
                  <div className="w-full h-48 bg-gradient-to-br from-blue-100 to-blue-50 dark:from-blue-950 dark:to-blue-900 flex items-center justify-center">
                    <Building2 className="h-12 w-12 text-blue-300 dark:text-blue-700" />
                  </div>
                )}
                <Badge className="absolute top-3 left-3 bg-green-600 text-white">
                  {form.type === "sale" ? "Venda" : "Arrendamento"}
                </Badge>
              </div>
              <CardContent className="pt-4 space-y-2">
                <h3 className="font-semibold text-lg">{form.title}</h3>
                <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {form.location || form.city}
                  </span>
                  {Number(form.bedrooms) > 0 && (
                    <span className="flex items-center gap-1">
                      <Bed className="h-3.5 w-3.5" />
                      {form.bedrooms} quartos
                    </span>
                  )}
                  {form.area && (
                    <span className="flex items-center gap-1">
                      <Maximize className="h-3.5 w-3.5" />
                      {form.area} m2
                    </span>
                  )}
                </div>
                {form.price && (
                  <p className="text-xl font-bold text-primary">
                    {Number(form.price).toLocaleString("pt-PT")} EUR
                  </p>
                )}
                {form.description && (
                  <p className="text-sm text-muted-foreground line-clamp-3">{form.description}</p>
                )}
                <div className="flex items-center gap-2 pt-2 border-t text-sm text-muted-foreground">
                  <Badge variant="secondary">{propertyTypeLabels[form.propertyType] || form.propertyType}</Badge>
                  <span className="ml-auto">{form.name || "Consultor"}</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Button
        className="w-full"
        size="lg"
        onClick={() => submitMutation.mutate()}
        disabled={!form.name || !form.phone || !form.title || submitMutation.isPending}
        data-testid="button-submit-anuncio"
      >
        {submitMutation.isPending ? (
          "A publicar..."
        ) : (
          <>
            <Send className="h-4 w-4 mr-2" />
            Publicar Anuncio Gratuitamente
          </>
        )}
      </Button>
    </div>
  );
}

function CommissionCalculator() {
  const [price, setPrice] = useState("");
  const [rate, setRate] = useState("5");
  const [split, setSplit] = useState("50");

  const salePrice = Number(price) || 0;
  const commissionRate = Number(rate) || 5;
  const agentSplit = Number(split) || 50;
  const totalCommission = salePrice * (commissionRate / 100);
  const agentCommission = totalCommission * (agentSplit / 100);
  const agencyCommission = totalCommission - agentCommission;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="calc-price">Preço de Venda (€)</Label>
          <Input id="calc-price" type="number" placeholder="200000" value={price} onChange={(e) => setPrice(e.target.value)} data-testid="input-calc-price" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="calc-rate">Taxa de Comissão (%)</Label>
          <Input id="calc-rate" type="number" step="0.5" value={rate} onChange={(e) => setRate(e.target.value)} data-testid="input-calc-rate" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="calc-split">Sua Parte (%)</Label>
          <Input id="calc-split" type="number" value={split} onChange={(e) => setSplit(e.target.value)} data-testid="input-calc-split" />
        </div>
      </div>

      {salePrice > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="pt-4 text-center">
              <p className="text-xs text-muted-foreground">Comissão Total</p>
              <p className="text-lg font-bold text-primary">{formatPrice(totalCommission)} €</p>
              <p className="text-[10px] text-muted-foreground">{commissionRate}% de {formatPrice(salePrice)} €</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 text-center">
              <p className="text-xs text-muted-foreground">Sua Comissão</p>
              <p className="text-lg font-bold text-green-600 dark:text-green-400">{formatPrice(agentCommission)} €</p>
              <p className="text-[10px] text-muted-foreground">{agentSplit}% da comissão</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 text-center">
              <p className="text-xs text-muted-foreground">Agência</p>
              <p className="text-lg font-bold text-muted-foreground">{formatPrice(agencyCommission)} €</p>
              <p className="text-[10px] text-muted-foreground">{100 - agentSplit}% da comissão</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function WhatsAppTemplates() {
  const templates = [
    {
      title: "Resposta a Contacto",
      icon: MessageCircle,
      text: `Olá [NOME]! 👋\n\nObrigado pelo seu interesse no imóvel *[TITULO]*.\n\nEste imóvel está localizado em *[LOCALIZAÇÃO]* e tem as seguintes características:\n• [X] quartos\n• [X] m² de área\n• Preço: [PREÇO] €\n\nGostaria de agendar uma visita? Estou disponível para o ajudar!\n\n📍 Central de Imóveis\n📞 Consultor: [SEU NOME]`,
    },
    {
      title: "Agendamento de Visita",
      icon: Home,
      text: `Olá [NOME]! 🏠\n\nConfirmo a sua visita ao imóvel:\n\n*[TITULO]*\n📍 [ENDEREÇO]\n📅 [DATA] às [HORA]\n\nPor favor, confirme a sua presença respondendo a esta mensagem.\n\nDicas para a visita:\n• Verifique a orientação solar\n• Teste torneiras e interruptores\n• Observe o estado do prédio\n\nAté já! 😊`,
    },
    {
      title: "Follow-up Pós-Visita",
      icon: ClipboardList,
      text: `Olá [NOME]! 😊\n\nEspero que tenha gostado da visita ao imóvel *[TITULO]*.\n\nO que achou? Gostaria de partilhar a sua opinião:\n\n✅ Gostei - quero avançar\n🤔 Preciso pensar mais\n❌ Não é o que procuro\n\nSe tiver dúvidas ou quiser ver outros imóveis semelhantes, estou à disposição!\n\n📍 Central de Imóveis`,
    },
    {
      title: "Proposta de Negociação",
      icon: Euro,
      text: `Olá [NOME]! 📋\n\nRelativamente ao imóvel *[TITULO]*, informo que:\n\n💰 Preço atual: [PREÇO] €\n📊 Valor de mercado na zona: [VALOR_MERCADO] €\n\nO proprietário está aberto a propostas. Gostaria de fazer uma oferta?\n\nPosso ajudá-lo a preparar uma proposta competitiva.\n\n📍 Central de Imóveis`,
    },
    {
      title: "Novo Imóvel Disponível",
      icon: Sparkles,
      text: `🏠 *Novo Imóvel!*\n\n*[TITULO]*\n📍 [LOCALIZAÇÃO]\n💰 [PREÇO] €\n\n🛏️ [X] Quartos\n🚿 [X] Casas de banho\n📐 [X] m²\n\n✨ Destaques:\n• [CARACTERISTICA 1]\n• [CARACTERISTICA 2]\n• [CARACTERISTICA 3]\n\n👉 Mais informações: [LINK]\n\nInteressado? Responda a esta mensagem!\n\n📍 Central de Imóveis`,
    },
    {
      title: "Publicação Rede Social",
      icon: Share2,
      text: `🏡 *À Venda | [LOCALIZAÇÃO]*\n\n[TITULO]\n\n💰 [PREÇO] €\n📐 [AREA] m² | 🛏️ [X]Q | 🚿 [X]WC\n\n✨ [DESCRIÇÃO CURTA]\n\n📱 Contacte-nos: [TELEFONE]\n🌐 [LINK]\n\n#imóveis #portugal #[CIDADE] #casaàvenda #imobiliária #centraldeimóveis`,
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {templates.map((t, i) => (
        <Card key={i} className="overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <CardTitle className="text-sm flex items-center gap-2">
                <t.icon className="h-4 w-4 text-green-600" />
                {t.title}
              </CardTitle>
              <div className="flex gap-1">
                <CopyBtn text={t.text} />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    trackWhatsAppClick("template_whatsapp");
                    window.open(`https://wa.me/?text=${encodeURIComponent(t.text)}`, "_blank");
                  }}
                  data-testid={`button-send-template-${i}`}
                >
                  <SiWhatsapp className="h-4 w-4 text-green-600" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-sans leading-relaxed bg-muted/50 rounded-md p-3 max-h-36 overflow-y-auto">
              {t.text}
            </pre>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function DailyPostGenerator() {
  const { toast } = useToast();
  const [post, setPost] = useState<{
    headline: string;
    body: string;
    hashtags: string;
    imageUrl: string;
    siteLink: string;
  } | null>(null);
  const [cooldown, setCooldown] = useState(false);

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/ai/generate-daily-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível gerar o post.");
      }
      return data;
    },
    onSuccess: (data) => {
      setPost(data);
      setCooldown(true);
      setTimeout(() => setCooldown(false), 15000);
    },
    onError: (err: Error) => {
      toast({ title: "Erro", description: err.message || "Não foi possível gerar o post. Tente novamente.", variant: "destructive" });
    },
  });

  const fullPostText = post
    ? `${post.headline}\n\n${post.body}\n\n${post.hashtags}\n\n${post.siteLink}`
    : "";

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 p-3 rounded-md bg-gradient-to-r from-red-50 to-orange-50 dark:from-red-950/20 dark:to-orange-950/20 border border-red-200 dark:border-red-800/30">
        <TrendingUp className="h-4 w-4 text-red-500 flex-shrink-0" />
        <p className="text-sm text-muted-foreground">
          A IA pesquisa as noticias mais quentes do mercado imobiliario e gera um post viral com imagem pronta a publicar.
        </p>
      </div>

      <Button
        size="lg"
        className="w-full bg-gradient-to-r from-red-600 to-orange-500 text-white"
        onClick={() => generateMutation.mutate()}
        disabled={generateMutation.isPending || cooldown}
        data-testid="button-generate-daily-post"
      >
        {generateMutation.isPending ? (
          <>
            <Sparkles className="h-4 w-4 mr-2 animate-spin" />
            A pesquisar noticias e gerar post...
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4 mr-2" />
            Gerar Post Viral do Dia
          </>
        )}
      </Button>

      {post && (
        <div className="space-y-4">
          <div className="rounded-xl overflow-hidden border shadow-lg">
            <div className="relative aspect-video bg-muted">
              <img
                src={post.imageUrl}
                alt="Post cover"
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&q=80";
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5">
                <p className="text-white font-bold text-xl sm:text-2xl leading-tight drop-shadow-lg">
                  {post.headline}
                </p>
              </div>
            </div>

            <div className="p-5 space-y-3 bg-card">
              <div className="whitespace-pre-wrap text-sm leading-relaxed">
                {post.body}
              </div>
              <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                {post.hashtags}
              </p>
              <div className="flex items-center gap-2 pt-2 border-t">
                <Building2 className="h-4 w-4 text-primary" />
                <a
                  href={post.siteLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-semibold text-primary hover:underline"
                  data-testid="link-site-post"
                >
                  {post.siteLink}
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <CopyBtn text={fullPostText} />
            <Button
              variant="outline"
              size="sm"
              className="text-green-600 border-green-200 gap-1.5"
              onClick={() => {
                trackWhatsAppClick("daily_post_whatsapp");
                window.open(`https://wa.me/?text=${encodeURIComponent(fullPostText)}`, "_blank");
              }}
              data-testid="button-daily-post-whatsapp"
            >
              <SiWhatsapp className="h-3.5 w-3.5" />
              WhatsApp
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-blue-600 border-blue-200 gap-1.5"
              onClick={() => {
                window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(post.siteLink)}&quote=${encodeURIComponent(post.headline + "\n\n" + post.body)}`, "_blank");
              }}
              data-testid="button-daily-post-facebook"
            >
              <SiFacebook className="h-3.5 w-3.5" />
              Facebook
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => generateMutation.mutate()}
              disabled={generateMutation.isPending || cooldown}
              data-testid="button-regenerate-post"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Gerar Outro
            </Button>
          </div>

          <Textarea
            value={fullPostText}
            onChange={() => {}}
            className="min-h-[160px] resize-none text-sm font-mono"
            readOnly
            data-testid="textarea-daily-post-full"
          />
        </div>
      )}
    </div>
  );
}

function AIDescriptionGenerator() {
  const { toast } = useToast();
  const [input, setInput] = useState({
    propertyType: "apartment",
    location: "",
    bedrooms: "2",
    area: "",
    price: "",
    features: "",
  });
  const [result, setResult] = useState("");

  const generateMutation = useMutation({
    mutationFn: async () => {
      const data = await apiRequest("POST", "/api/ai/generate-description", input);
      return data;
    },
    onSuccess: (data) => {
      setResult(data.description || data.content || "");
    },
    onError: () => {
      toast({ title: "Erro", description: "Nao foi possivel gerar a descricao.", variant: "destructive" });
    },
  });

  const types: Record<string, string> = {
    apartment: "Apartamento",
    house: "Moradia",
    condo: "Condomínio",
    land: "Terreno",
    commercial: "Comercial",
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label>Tipo de Imóvel</Label>
          <Select value={input.propertyType} onValueChange={(v) => setInput((p) => ({ ...p, propertyType: v }))}>
            <SelectTrigger data-testid="select-ai-property-type"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(types).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ai-location">Localização</Label>
          <Input id="ai-location" placeholder="Setúbal" value={input.location} onChange={(e) => setInput((p) => ({ ...p, location: e.target.value }))} data-testid="input-ai-location" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ai-beds">Quartos</Label>
          <Input id="ai-beds" type="number" value={input.bedrooms} onChange={(e) => setInput((p) => ({ ...p, bedrooms: e.target.value }))} data-testid="input-ai-beds" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ai-area">Área (m²)</Label>
          <Input id="ai-area" type="number" placeholder="100" value={input.area} onChange={(e) => setInput((p) => ({ ...p, area: e.target.value }))} data-testid="input-ai-area" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ai-price">Preço (€)</Label>
          <Input id="ai-price" type="number" placeholder="200000" value={input.price} onChange={(e) => setInput((p) => ({ ...p, price: e.target.value }))} data-testid="input-ai-price" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ai-features">Destaques</Label>
          <Input id="ai-features" placeholder="vista mar, garagem, renovado" value={input.features} onChange={(e) => setInput((p) => ({ ...p, features: e.target.value }))} data-testid="input-ai-features" />
        </div>
      </div>

      <Button
        onClick={() => generateMutation.mutate()}
        disabled={generateMutation.isPending || !input.location}
        data-testid="button-generate-description"
      >
        {generateMutation.isPending ? "A gerar..." : (
          <>
            <Sparkles className="h-4 w-4 mr-2" />
            Gerar Descrição com IA
          </>
        )}
      </Button>

      {result && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-sm font-medium">Descrição Gerada</p>
            <CopyBtn text={result} />
          </div>
          <Textarea value={result} onChange={(e) => setResult(e.target.value)} className="min-h-[180px] resize-none text-sm" data-testid="textarea-ai-result" />
        </div>
      )}
    </div>
  );
}

function PropertyPhotoDownloader() {
  const { toast } = useToast();
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [downloading, setDownloading] = useState<Record<number, boolean>>({});
  const [downloadingAll, setDownloadingAll] = useState(false);

  const { data: properties = [], isLoading } = useQuery<Property[]>({
    queryKey: ["/api/properties"],
  });

  const safeImages = (prop: Property): string[] => {
    try {
      const imgs = typeof prop.images === "string" ? JSON.parse(prop.images) : prop.images;
      return Array.isArray(imgs) ? imgs.filter(Boolean) : [];
    } catch { return []; }
  };

  const downloadImage = async (url: string, filename: string, idx: number) => {
    setDownloading((prev) => ({ ...prev, [idx]: true }));
    try {
      const proxyUrl = `/api/photo-proxy?url=${encodeURIComponent(url)}`;
      const res = await fetch(proxyUrl);
      if (!res.ok) throw new Error("Erro ao baixar");
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.download = filename;
      a.click();
    } finally {
      setDownloading((prev) => ({ ...prev, [idx]: false }));
    }
  };

  const downloadAll = async () => {
    if (!selectedProperty) return;
    const imgs = safeImages(selectedProperty);
    if (imgs.length === 0) return;
    setDownloadingAll(true);
    const slug = selectedProperty.title.toLowerCase().replace(/\s+/g, "-").slice(0, 30);
    for (let i = 0; i < imgs.length; i++) {
      await downloadImage(imgs[i], `${slug}-foto-${i + 1}.jpg`, -1);
      await new Promise((r) => setTimeout(r, 600));
    }
    setDownloadingAll(false);
    toast({ title: `${imgs.length} fotos transferidas!` });
  };

  return (
    <div className="space-y-5">
      <div className="p-3 rounded-md bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/30">
        <p className="text-sm text-muted-foreground flex items-start gap-2">
          <Camera className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
          Selecione um imovel do catalogo para fazer download das fotos. Use as fotos para repartilhar nas redes sociais ou enviar a clientes.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label>Selecionar Imovel</Label>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">A carregar imoveis...</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
            {properties.map((prop) => {
              const imgs = safeImages(prop);
              const thumb = imgs[0];
              const isSelected = selectedProperty?.id === prop.id;
              return (
                <button
                  key={prop.id}
                  onClick={() => setSelectedProperty(isSelected ? null : prop)}
                  className={`flex items-center gap-3 p-2 rounded-md border text-left transition-colors ${isSelected ? "border-primary bg-primary/5" : "border-border hover-elevate"}`}
                  data-testid={`button-select-property-${prop.id}`}
                >
                  {thumb ? (
                    <img src={thumb} alt={prop.title} className="w-14 h-12 rounded object-cover shrink-0" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                  ) : (
                    <div className="w-14 h-12 rounded bg-muted flex items-center justify-center shrink-0">
                      <Camera className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium line-clamp-1">{prop.title}</p>
                    <p className="text-xs text-muted-foreground">{prop.location || prop.city}</p>
                    <Badge variant="secondary" className="text-[10px] mt-0.5 no-default-hover-elevate">
                      {imgs.length} {imgs.length === 1 ? "foto" : "fotos"}
                    </Badge>
                  </div>
                  {isSelected && <Check className="h-4 w-4 text-primary shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedProperty && (() => {
        const imgs = safeImages(selectedProperty);
        const slug = selectedProperty.title.toLowerCase().replace(/\s+/g, "-").slice(0, 30);
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <p className="font-semibold">{selectedProperty.title}</p>
                <p className="text-sm text-muted-foreground">{imgs.length} fotos disponiveis</p>
              </div>
              <Button
                onClick={downloadAll}
                disabled={downloadingAll || imgs.length === 0}
                data-testid="button-download-all-photos"
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                {downloadingAll ? "A transferir..." : `Baixar Todas (${imgs.length})`}
              </Button>
            </div>

            {imgs.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground border-2 border-dashed rounded-md">
                <Camera className="h-8 w-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">Este imovel nao tem fotos no catalogo</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {imgs.map((url, i) => (
                  <div key={i} className="relative group rounded-md overflow-hidden border" data-testid={`card-photo-${i}`}>
                    <img
                      src={url}
                      alt={`Foto ${i + 1}`}
                      className="w-full h-32 object-cover"
                      onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400"; }}
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <Button
                        size="icon"
                        variant="secondary"
                        className="h-8 w-8"
                        onClick={() => downloadImage(url, `${slug}-foto-${i + 1}.jpg`, i)}
                        disabled={downloading[i]}
                        data-testid={`button-download-photo-${i}`}
                      >
                        {downloading[i] ? <Sparkles className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                      </Button>
                      <Button
                        size="icon"
                        variant="secondary"
                        className="h-8 w-8"
                        onClick={() => window.open(url, "_blank")}
                        data-testid={`button-open-photo-${i}`}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="absolute bottom-1 left-1">
                      <Badge variant="secondary" className="text-[10px] no-default-hover-elevate">Foto {i + 1}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}

export default function Anunciar() {
  const [activeTab, setActiveTab] = useState("anunciar");
  const tabsRef = useRef<HTMLDivElement>(null);

  const tools = [
    {
      icon: Building2,
      title: "Publicar Anuncio",
      desc: "Publique gratuitamente o seu imovel na Central de Procura e Venda",
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-950/30",
      tab: "anunciar",
    },
    {
      icon: TrendingUp,
      title: "Post Viral do Dia",
      desc: "Gere posts sensacionalistas com noticias reais para as redes sociais",
      color: "text-red-600 dark:text-red-400",
      bg: "bg-red-50 dark:bg-red-950/30",
      tab: "daily",
    },
    {
      icon: Calculator,
      title: "Calculadora de Comissoes",
      desc: "Calcule rapidamente a sua comissao em qualquer negocio",
      color: "text-green-600 dark:text-green-400",
      bg: "bg-green-50 dark:bg-green-950/30",
      tab: "calculator",
    },
    {
      icon: MessageCircle,
      title: "Templates WhatsApp",
      desc: "Mensagens prontas para cada situacao do dia-a-dia",
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-50 dark:bg-emerald-950/30",
      tab: "templates",
    },
    {
      icon: Sparkles,
      title: "Descricoes IA",
      desc: "Crie descricoes profissionais com inteligencia artificial",
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-50 dark:bg-amber-950/30",
      tab: "ai",
    },
    {
      icon: Camera,
      title: "Download de Fotos",
      desc: "Baixe as fotos dos imoveis para repartilhar nas redes sociais",
      color: "text-cyan-600 dark:text-cyan-400",
      bg: "bg-cyan-50 dark:bg-cyan-950/30",
      tab: "fotos",
    },
    {
      icon: Share2,
      title: "Kit de Partilha Social",
      desc: "Gere conteudo otimizado para Instagram, Facebook e WhatsApp",
      color: "text-purple-600 dark:text-purple-400",
      bg: "bg-purple-50 dark:bg-purple-950/30",
      link: "/social-kit",
    },
    {
      icon: FileText,
      title: "Fichas PDF",
      desc: "Exporte fichas profissionais dos imoveis em PDF",
      color: "text-rose-600 dark:text-rose-400",
      bg: "bg-rose-50 dark:bg-rose-950/30",
      link: "/catalog",
    },
  ];

  const handleToolClick = (tool: typeof tools[0]) => {
    if (tool.link) {
      window.location.href = tool.link;
    } else if (tool.tab) {
      setActiveTab(tool.tab);
      setTimeout(() => {
        tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-purple-500 rounded-full blur-3xl" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-center justify-between mb-8">
            <Link href="/">
              <div className="flex items-center gap-3 hover:opacity-80 transition-opacity cursor-pointer">
                <img src={logoImage} alt="Central de Imóveis" className="h-10 w-10 rounded-full" />
                <span className="font-semibold text-lg hidden sm:inline">Central de Imóveis</span>
              </div>
            </Link>
            <div className="flex items-center gap-3">
              <Link href="/catalog">
                <Button variant="ghost" className="text-white/80 hover:text-white" data-testid="button-anunciar-catalog">
                  Catalogo
                </Button>
              </Link>
            </div>
          </div>

          <div className="text-center max-w-3xl mx-auto py-8 sm:py-12">
            <Badge variant="secondary" className="mb-4 bg-white/10 text-white/90 border-white/10">
              Ferramentas para Consultores
            </Badge>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-4">
              Tudo o que precisa para{" "}
              <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                vender mais
              </span>
            </h1>
            <p className="text-lg text-white/70 max-w-xl mx-auto">
              Publique imóveis, gere conteúdo para redes sociais com IA, e tenha todas as ferramentas de um consultor moderno num só lugar.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 pb-6">
            {tools.map((t, i) => (
              <button
                key={i}
                onClick={() => handleToolClick(t)}
                className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-lg p-3 text-center hover:bg-white/10 transition-colors cursor-pointer"
                data-testid={`button-tool-icon-${i}`}
              >
                <div className={`inline-flex p-2 rounded-lg ${t.bg} mb-2`}>
                  <t.icon className={`h-5 w-5 ${t.color}`} />
                </div>
                <p className="text-xs font-medium text-white/90 leading-tight">{t.title}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6" ref={tabsRef}>
          <TabsList className="w-full grid grid-cols-3 sm:grid-cols-6 h-auto gap-1 p-1">
            <TabsTrigger value="anunciar" className="gap-1.5 py-2" data-testid="tab-anunciar">
              <Building2 className="h-4 w-4" />
              <span className="hidden sm:inline">Publicar</span>
            </TabsTrigger>
            <TabsTrigger value="daily" className="gap-1.5 py-2" data-testid="tab-daily-post">
              <TrendingUp className="h-4 w-4" />
              <span className="hidden sm:inline">Post Viral</span>
            </TabsTrigger>
            <TabsTrigger value="calculator" className="gap-1.5 py-2" data-testid="tab-calculator">
              <Calculator className="h-4 w-4" />
              <span className="hidden sm:inline">Comissoes</span>
            </TabsTrigger>
            <TabsTrigger value="templates" className="gap-1.5 py-2" data-testid="tab-templates">
              <MessageCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Templates</span>
            </TabsTrigger>
            <TabsTrigger value="ai" className="gap-1.5 py-2" data-testid="tab-ai-desc">
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">IA</span>
            </TabsTrigger>
            <TabsTrigger value="fotos" className="gap-1.5 py-2" data-testid="tab-fotos">
              <Camera className="h-4 w-4" />
              <span className="hidden sm:inline">Fotos</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="anunciar">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-blue-600" />
                  Publicar Imóvel
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Preencha os dados do imóvel para publicar gratuitamente na Central de Procura e Venda. O anúncio ficará visível para todos os visitantes.
                </p>
              </CardHeader>
              <CardContent>
                <PropertyForm />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="daily">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-red-500" />
                  Post Viral do Dia
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Gere um post sensacionalista com as noticias mais quentes do mercado imobiliario. Inclui imagem poderosa e link do site para gerar clicks nas redes sociais.
                </p>
              </CardHeader>
              <CardContent>
                <DailyPostGenerator />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="calculator">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="h-5 w-5 text-green-600" />
                  Calculadora de Comissões
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Calcule a sua comissão com base no preço de venda, taxa e percentagem de partilha com a agência.
                </p>
              </CardHeader>
              <CardContent>
                <CommissionCalculator />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="templates">
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <SiWhatsapp className="h-5 w-5 text-green-600" />
                  Templates de WhatsApp
                </h2>
                <p className="text-sm text-muted-foreground">
                  Mensagens prontas para copiar e personalizar. Substitua os campos entre [COLCHETES] pela informação real.
                </p>
              </div>
              <WhatsAppTemplates />
            </div>
          </TabsContent>

          <TabsContent value="ai">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-amber-500" />
                  Gerador de Descricoes com IA
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Preencha as caracteristicas do imovel e a inteligencia artificial cria uma descricao profissional pronta a usar.
                </p>
              </CardHeader>
              <CardContent>
                <AIDescriptionGenerator />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="fotos">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Camera className="h-5 w-5 text-cyan-500" />
                  Download de Fotos dos Imoveis
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Selecione um imovel e faca download das fotos para repartilhar nas redes sociais ou enviar a clientes.
                </p>
              </CardHeader>
              <CardContent>
                <PropertyPhotoDownloader />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="hover-elevate">
            <CardContent className="pt-6 flex flex-col items-center text-center gap-3">
              <div className="p-3 rounded-full bg-purple-50 dark:bg-purple-950/30">
                <Share2 className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
              <h3 className="font-semibold">Kit de Partilha Social</h3>
              <p className="text-sm text-muted-foreground">
                Social cards, textos IA para Instagram/Facebook, download de fotos e partilha direta.
              </p>
              <Link href="/social-kit">
                <Button variant="outline" className="gap-2 mt-1" data-testid="button-go-social-kit">
                  Aceder <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="hover-elevate">
            <CardContent className="pt-6 flex flex-col items-center text-center gap-3">
              <div className="p-3 rounded-full bg-green-50 dark:bg-green-950/30">
                <Phone className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
              <h3 className="font-semibold">Falar com a Equipa</h3>
              <p className="text-sm text-muted-foreground">
                Tem dúvidas? Contacte-nos diretamente pelo WhatsApp para apoio personalizado.
              </p>
              <Button
                variant="outline"
                className="gap-2 mt-1"
                onClick={() => {
                  trackWhatsAppClick("anunciar_contact");
                  window.open("https://wa.me/351910603386?text=Ol%C3%A1!%20Sou%20consultor%20e%20gostaria%20de%20saber%20mais%20sobre%20a%20Central%20de%20Im%C3%B3veis.", "_blank");
                }}
                data-testid="button-contact-whatsapp"
              >
                <SiWhatsapp className="h-4 w-4" /> WhatsApp
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 text-center text-sm text-muted-foreground border-t pt-6">
          <p>Central de Imóveis — Ferramentas gratuitas para consultores imobiliários em Portugal</p>
        </div>
      </div>
    </div>
  );
}
