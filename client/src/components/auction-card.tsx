import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Property } from "@shared/schema";
import { Gavel, MapPin, Bed, Bath, Maximize2, AlertCircle } from "lucide-react";

interface AuctionCardProps {
  property: Property;
  compact?: boolean;
}

const Countdown = ({ endDate }: { endDate?: Date }) => {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: false });

  useEffect(() => {
    if (!endDate) return;

    const updateCountdown = () => {
      const now = new Date().getTime();
      const end = new Date(endDate).getTime();
      const difference = end - now;

      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: true });
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setTimeLeft({ days, hours, minutes, seconds, expired: false });
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [endDate]);

  if (timeLeft.expired) {
    return (
      <div className="text-center">
        <p className="text-sm font-semibold text-red-600">Leilão Encerrado</p>
      </div>
    );
  }

  return (
    <div className="text-center">
      <p className="text-xs text-gray-600 mb-2">Tempo Restante</p>
      <div className="bg-gradient-to-r from-red-600 to-red-700 text-white rounded-lg p-4 font-mono font-bold">
        <div className="text-2xl md:text-3xl">
          {String(timeLeft.days).padStart(2, "0")}:{String(timeLeft.hours).padStart(2, "0")}:{String(timeLeft.minutes).padStart(2, "0")}:{String(timeLeft.seconds).padStart(2, "0")}
        </div>
        <div className="text-xs mt-1 opacity-90">dias:horas:minutos:segundos</div>
      </div>
    </div>
  );
};

export default function AuctionCard({ property, compact = false }: AuctionCardProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [bidAmount, setBidAmount] = useState("");

  const images = typeof property.images === "string"
    ? JSON.parse(property.images as any)
    : Array.isArray(property.images)
      ? property.images
      : [];
  const imageUrl = images[0] || "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";

  const bidMutation = useMutation({
    mutationFn: async () => {
      if (!phone.trim() || !bidAmount) {
        throw new Error("Preencha telefone e valor da licitação");
      }
      const amount = parseInt(bidAmount);
      if (amount < (property.auctionStartPrice || property.price)) {
        throw new Error(`Licitação mínima: €${property.auctionStartPrice || property.price}`);
      }
      return await apiRequest("POST", "/api/bids", {
        propertyId: property.id,
        phone: phone.trim(),
        bidAmount: amount,
        name: "",
      });
    },
    onSuccess: () => {
      toast({
        title: "Licitação Registrada!",
        description: "Sua licitação foi enviada com sucesso. Entraremos em contato.",
      });
      setPhone("");
      setBidAmount("");
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["/api/bids", property.id] });
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Não foi possível registrar a licitação",
        variant: "destructive",
      });
    },
  });

  if (compact) {
    return (
      <Card className="overflow-hidden hover-elevate transition-all bg-white dark:bg-neutral-900">
        <div className="relative h-56 bg-muted overflow-hidden">
          <img
            src={imageUrl}
            alt={property.title}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />
          <div className="absolute top-3 left-3">
            <Badge className="bg-red-600 hover:bg-red-700 text-white text-xs">
              <Gavel className="h-3 w-3 mr-1" />
              LEILÃO
            </Badge>
          </div>
        </div>

        <CardContent className="p-4 space-y-3">
          <div>
            <h3 className="font-bold text-sm line-clamp-2 text-gray-900 dark:text-white mb-1">
              {property.title}
            </h3>
            <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
              <MapPin className="h-3 w-3 flex-shrink-0" />
              <span>{property.city}, {property.address?.split(",")[0]}</span>
            </div>
          </div>

          <div className="flex gap-3 text-xs bg-gray-100 dark:bg-neutral-800 p-2 rounded">
            {property.bedrooms > 0 && (
              <div className="flex items-center gap-1 text-gray-700 dark:text-gray-300">
                <Bed className="h-3 w-3" />
                <span>{property.bedrooms}Q</span>
              </div>
            )}
            {property.bathrooms > 0 && (
              <div className="flex items-center gap-1 text-gray-700 dark:text-gray-300">
                <Bath className="h-3 w-3" />
                <span>{property.bathrooms}WC</span>
              </div>
            )}
            {property.area > 0 && (
              <div className="flex items-center gap-1 text-gray-700 dark:text-gray-300">
                <Maximize2 className="h-3 w-3" />
                <span>{property.area}m²</span>
              </div>
            )}
          </div>

          <Countdown endDate={property.auctionEndDate ? new Date(property.auctionEndDate) : undefined} />

          <div className="bg-red-50 dark:bg-red-900/20 p-3 rounded">
            <p className="text-xs text-gray-700 dark:text-gray-300 mb-1">Preço Base</p>
            <p className="text-2xl font-bold text-red-600">
              €{property.auctionStartPrice?.toLocaleString() || property.price?.toLocaleString()}
            </p>
          </div>

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button
                className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-semibold"
                size="sm"
                data-testid="button-bid"
              >
                <Gavel className="h-4 w-4 mr-2" />
                LICITAR AGORA
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md" data-testid="dialog-bid">
              <DialogHeader>
                <DialogTitle className="text-xl">Fazer Licitação</DialogTitle>
                <DialogDescription className="text-sm">
                  {property.title}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded border border-blue-200 dark:border-blue-800">
                  <div className="flex gap-2">
                    <AlertCircle className="h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-blue-900 dark:text-blue-100">
                      Sem registo necessário! Só precisa do seu telefone.
                    </p>
                  </div>
                </div>

                <div>
                  <Label htmlFor="phone" className="font-semibold">
                    Seu Telefone *
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="+351 912 345 678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1"
                    data-testid="input-phone"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-baseline mb-2">
                    <Label htmlFor="bid" className="font-semibold">
                      Valor da Licitação (€) *
                    </Label>
                    <span className="text-xs text-gray-600">
                      Mín: €{property.auctionStartPrice?.toLocaleString() || property.price?.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      id="bid"
                      type="number"
                      placeholder="0"
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      min={property.auctionStartPrice || property.price}
                      className="flex-1"
                      data-testid="input-bid"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setBidAmount(String((property.auctionStartPrice || property.price || 0) + 1000))
                      }
                    >
                      +€1K
                    </Button>
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    onClick={() => bidMutation.mutate()}
                    disabled={bidMutation.isPending || !phone.trim() || !bidAmount}
                    className="flex-1 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-semibold"
                    data-testid="button-submit-bid"
                  >
                    {bidMutation.isPending ? "Enviando..." : "Confirmar Licitação"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setOpen(false)}
                    data-testid="button-cancel"
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>
    );
  }

  // Full card for detailed view
  return (
    <Card className="overflow-hidden bg-white dark:bg-neutral-900">
      <div className="relative h-96 bg-muted overflow-hidden">
        <img
          src={imageUrl}
          alt={property.title}
          className="w-full h-full object-cover"
          onError={(e) => {
            e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
        <div className="absolute top-4 left-4">
          <Badge className="bg-red-600 hover:bg-red-700 text-white text-sm px-3 py-1">
            <Gavel className="h-4 w-4 mr-2" />
            LEILÃO
          </Badge>
        </div>
      </div>

      <CardContent className="p-8 space-y-6">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            {property.title}
          </h2>
          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
            <MapPin className="h-5 w-5" />
            <span className="text-lg">{property.address}, {property.city}</span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {property.bedrooms > 0 && (
            <div className="bg-gray-100 dark:bg-neutral-800 p-4 rounded-lg text-center">
              <Bed className="h-6 w-6 mx-auto mb-2 text-gray-600" />
              <p className="text-2xl font-bold">{property.bedrooms}</p>
              <p className="text-xs text-gray-600 dark:text-gray-400">Quartos</p>
            </div>
          )}
          {property.bathrooms > 0 && (
            <div className="bg-gray-100 dark:bg-neutral-800 p-4 rounded-lg text-center">
              <Bath className="h-6 w-6 mx-auto mb-2 text-gray-600" />
              <p className="text-2xl font-bold">{property.bathrooms}</p>
              <p className="text-xs text-gray-600 dark:text-gray-400">WC</p>
            </div>
          )}
          {property.area > 0 && (
            <div className="bg-gray-100 dark:bg-neutral-800 p-4 rounded-lg text-center">
              <Maximize2 className="h-6 w-6 mx-auto mb-2 text-gray-600" />
              <p className="text-2xl font-bold">{property.area}</p>
              <p className="text-xs text-gray-600 dark:text-gray-400">m²</p>
            </div>
          )}
        </div>

        <div className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-900/30 dark:to-red-900/20 p-6 rounded-lg border border-red-200 dark:border-red-800">
          <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">PREÇO BASE DE LICITAÇÃO</p>
          <p className="text-5xl font-bold text-red-600">
            €{property.auctionStartPrice?.toLocaleString() || property.price?.toLocaleString()}
          </p>
        </div>

        <div className="bg-gray-50 dark:bg-neutral-800 p-6 rounded-lg">
          <h3 className="font-semibold mb-2">Descrição</h3>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            {property.description}
          </p>
        </div>

        <div className="bg-blue-50 dark:bg-blue-900/20 p-6 rounded-lg border border-blue-200 dark:border-blue-800">
          <Countdown endDate={property.auctionEndDate ? new Date(property.auctionEndDate) : undefined} />
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              size="lg"
              className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-bold text-lg py-6"
              data-testid="button-bid-main"
            >
              <Gavel className="h-6 w-6 mr-3" />
              FAZER LICITAÇÃO AGORA
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md" data-testid="dialog-bid-main">
            <DialogHeader>
              <DialogTitle className="text-2xl">Fazer Licitação</DialogTitle>
              <DialogDescription>
                {property.title}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded border border-blue-200 dark:border-blue-800">
                <div className="flex gap-3">
                  <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-blue-900 dark:text-blue-100 mb-1">
                      Sem registo necessário!
                    </p>
                    <p className="text-sm text-blue-900 dark:text-blue-100">
                      Apenas o seu telefone. Entraremos em contato para confirmar e dar os próximos passos.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="phone-main" className="font-semibold">
                  Seu Telefone *
                </Label>
                <Input
                  id="phone-main"
                  type="tel"
                  placeholder="+351 912 345 678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-2"
                />
              </div>

              <div>
                <div className="flex justify-between items-baseline mb-2">
                  <Label htmlFor="bid-main" className="font-semibold">
                    Valor da Licitação (€) *
                  </Label>
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    Mín: €{property.auctionStartPrice?.toLocaleString() || property.price?.toLocaleString()}
                  </span>
                </div>
                <div className="flex gap-2">
                  <Input
                    id="bid-main"
                    type="number"
                    placeholder="0"
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    min={property.auctionStartPrice || property.price}
                    className="flex-1"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setBidAmount(String((property.auctionStartPrice || property.price || 0) + 1000))
                    }
                  >
                    +€1K
                  </Button>
                </div>
              </div>

              <div className="flex gap-2 pt-3">
                <Button
                  onClick={() => bidMutation.mutate()}
                  disabled={bidMutation.isPending || !phone.trim() || !bidAmount}
                  className="flex-1 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-semibold py-5"
                >
                  {bidMutation.isPending ? "Enviando..." : "CONFIRMAR LICITAÇÃO"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
