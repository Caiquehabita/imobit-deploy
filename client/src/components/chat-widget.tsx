import { useState, useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, Send, Sparkles, Home, MapPin, Search, Banknote, Key } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AnimatedLogo } from "./animated-logo";
import { SiWhatsapp } from "react-icons/si";

interface Message {
  id: string;
  content: string;
  sender: "user" | "bot";
  timestamp: Date;
}

const quickPhrases = [
  { text: "Procuro T2 em Setubal", icon: Search },
  { text: "Moradias disponiveis", icon: Home },
  { text: "Imoveis ate 150.000 EUR", icon: Banknote },
  { text: "Quero agendar visita", icon: Key },
  { text: "Imoveis em Almada", icon: MapPin },
  { text: "Apartamentos com garagem", icon: Home },
];

const DEFAULT_GREETING =
  "Ola! Sou o Caique, o seu consultor virtual da Imobit. Como posso ajuda-lo hoje?";

export function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      content: DEFAULT_GREETING,
      sender: "bot",
      timestamp: new Date(),
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const [showQuickPhrases, setShowQuickPhrases] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [proactivePulse, setProactivePulse] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { message?: string } | undefined;
      if (isOpen) return;
      if (detail?.message) {
        setMessages([
          { id: "1", content: DEFAULT_GREETING, sender: "bot", timestamp: new Date() },
          { id: "proactive", content: detail.message, sender: "bot", timestamp: new Date() },
        ]);
      }
      setProactivePulse(true);
      setTimeout(() => {
        setIsOpen(true);
        setProactivePulse(false);
      }, 800);
    };
    window.addEventListener("caique:open", handler);
    return () => window.removeEventListener("caique:open", handler);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && !wsRef.current) {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        console.log("WebSocket connected");
      };

      socket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === "message") {
          const botMessage: Message = {
            id: Date.now().toString(),
            content: data.content,
            sender: "bot",
            timestamp: new Date(data.timestamp),
          };
          setMessages((prev) => [...prev, botMessage]);
        }
      };

      socket.onerror = (error) => {
        console.error("WebSocket error:", error);
      };

      socket.onclose = () => {
        console.log("WebSocket disconnected");
        wsRef.current = null;
      };

      wsRef.current = socket;
    }

    if (!isOpen && wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [isOpen]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = (text: string) => {
    if (!text.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      content: text,
      sender: "user",
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setShowQuickPhrases(false);

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "message",
          content: text,
          timestamp: new Date().toISOString(),
        })
      );
    } else {
      setTimeout(() => {
        const botResponse: Message = {
          id: (Date.now() + 1).toString(),
          content:
            "Obrigado pela sua mensagem! Um dos nossos consultores vai responder em breve. Pode tambem contactar-nos diretamente pelo WhatsApp.",
          sender: "bot",
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, botResponse]);
      }, 1000);
    }

    setInputValue("");
  };

  const handleSend = () => {
    sendMessage(inputValue);
  };

  const handleQuickPhrase = (phrase: string) => {
    sendMessage(phrase);
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 group"
        data-testid="button-open-chat"
      >
        <div className="relative">
          {proactivePulse && (
            <div className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-75" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-full blur-md opacity-50 group-hover:opacity-75 transition-opacity" />
          <div className="relative h-14 w-14 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 group-active:scale-95">
            <AnimatedLogo size={28} />
          </div>
          <div className="absolute -top-1 -right-1 h-4 w-4 bg-emerald-400 rounded-full border-2 border-background animate-pulse" />
        </div>
      </button>
    );
  }

  return (
    <Card className="fixed bottom-6 right-6 w-[380px] h-[540px] flex flex-col shadow-2xl z-50 overflow-hidden border-0">
      <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border-b border-white/10">
        <div className="flex items-center gap-3">
          <AnimatedLogo size={32} />
          <div>
            <div className="font-semibold text-white text-sm">Caique IA</div>
            <div className="flex items-center gap-1.5 text-xs text-emerald-400">
              <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Online agora
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <a
            href="https://wa.me/351910603386?text=Ola%20Caique!%20Gostaria%20de%20saber%20mais%20sobre%20imoveis."
            target="_blank"
            rel="noopener noreferrer"
            className="h-8 w-8 rounded-full flex items-center justify-center text-emerald-400 hover:bg-white/10 transition-colors"
            data-testid="button-chat-whatsapp"
          >
            <SiWhatsapp className="h-4 w-4" />
          </a>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsOpen(false)}
            className="h-8 w-8 text-slate-400 hover:text-white hover:bg-white/10"
            data-testid="button-close-chat"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1 bg-gradient-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-950">
        <div className="p-4 space-y-3">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${
                message.sender === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {message.sender === "bot" && (
                <div className="shrink-0 mr-2 mt-1">
                  <div className="h-6 w-6 rounded-full bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center">
                    <Sparkles className="h-3 w-3 text-white" />
                  </div>
                </div>
              )}
              <div
                className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                  message.sender === "user"
                    ? "bg-gradient-to-r from-emerald-600 to-emerald-500 text-white rounded-br-md"
                    : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-bl-md"
                }`}
                data-testid={`message-${message.sender}`}
              >
                <p className="text-sm leading-relaxed">{message.content}</p>
                <div
                  className={`text-[10px] mt-1 ${
                    message.sender === "user"
                      ? "text-white/60"
                      : "text-muted-foreground"
                  }`}
                >
                  {message.timestamp.toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
            </div>
          ))}

          {showQuickPhrases && messages.length <= 2 && (
            <div className="pt-2">
              <p className="text-xs text-muted-foreground mb-2.5 font-medium">Perguntas frequentes:</p>
              <div className="grid grid-cols-2 gap-1.5">
                {quickPhrases.map((phrase) => (
                  <button
                    key={phrase.text}
                    onClick={() => handleQuickPhrase(phrase.text)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left text-xs text-foreground hover:border-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 transition-all"
                    data-testid={`button-quick-phrase-${phrase.text.slice(0, 10).replace(/\s/g, "-")}`}
                  >
                    <phrase.icon className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span className="line-clamp-2">{phrase.text}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      <div className="p-3 border-t bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Escreva a sua mensagem..."
            className="flex-1 rounded-full bg-slate-100 dark:bg-slate-800 border-0 px-4 text-sm focus-visible:ring-1 focus-visible:ring-emerald-500"
            data-testid="input-chat-message"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!inputValue.trim()}
            className="rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 text-white shrink-0"
            data-testid="button-send-message"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </Card>
  );
}
