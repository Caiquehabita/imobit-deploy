import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Send, Loader2, MessageCircle, Bot } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import type { AiChat } from "@shared/schema";

interface Message {
  id: string;
  type: "user" | "ai";
  content: string;
  timestamp: Date;
}

export default function AIChat() {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      type: "ai",
      content:
        "Olá! Sou o assistente técnico da Imobit LeadFlow. Posso ajudá-lo com dicas de otimização, sugestões de funcionalidades e análise técnica. Como posso ajudar?",
      timestamp: new Date(),
    },
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("seo");

  const { data: chatHistory } = useQuery<AiChat[]>({
    queryKey: ["/api/ai/chats"],
  });

  const sendMessage = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/ai/chat", {
        message: inputMessage,
        topic: selectedTopic,
      });
      return response.response;
    },
    onSuccess: (aiResponse) => {
      const userMsg: Message = {
        id: Date.now().toString(),
        type: "user",
        content: inputMessage,
        timestamp: new Date(),
      };
      const botMsg: Message = {
        id: (Date.now() + 1).toString(),
        type: "ai",
        content: aiResponse,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMsg, botMsg]);
      setInputMessage("");
      queryClient.invalidateQueries({ queryKey: ["/api/ai/chats"] });
    },
    onError: () => {
      toast({
        title: "Erro ao enviar",
        description: "Não foi possível processar sua mensagem.",
        variant: "destructive",
      });
    },
  });

  const topics = [
    { value: "seo", label: "SEO e Google" },
    { value: "social-media", label: "Redes Sociais" },
    { value: "conversao", label: "Otimização de Conversão" },
    { value: "feature-request", label: "Sugestões de Funcionalidades" },
    { value: "analytics", label: "Analytics e Dados" },
    { value: "outro", label: "Outro" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold" data-testid="heading-ai-chat">
          Chat Técnico com IA
        </h1>
        <p className="text-muted-foreground">
          Obtenha dicas técnicas e sugestões de otimização em tempo real
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Conversa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ScrollArea className="h-[400px] border rounded-lg p-4 space-y-3">
              {messages.map((msg) => (
                <div key={msg.id} className="flex gap-3 mb-4" data-testid={`message-${msg.type}`}>
                  <div
                    className={`flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center ${
                      msg.type === "user"
                        ? "bg-primary/10 text-primary"
                        : "bg-green-500/10 text-green-600 dark:text-green-400"
                    }`}
                  >
                    {msg.type === "user" ? (
                      <MessageCircle className="h-4 w-4" />
                    ) : (
                      <Bot className="h-4 w-4" />
                    )}
                  </div>
                  <div
                    className={`flex-1 rounded-lg p-3 ${
                      msg.type === "user"
                        ? "bg-primary/10 text-primary dark:bg-primary/20"
                        : "bg-green-500/10 text-green-900 dark:bg-green-500/20 dark:text-green-200"
                    }`}
                  >
                    <p className="text-sm">{msg.content}</p>
                    <p className="text-xs opacity-60 mt-2">
                      {msg.timestamp.toLocaleTimeString("pt-PT")}
                    </p>
                  </div>
                </div>
              ))}
            </ScrollArea>

            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium mb-2 block">Tópico</label>
                <Select value={selectedTopic} onValueChange={setSelectedTopic} data-testid="select-topic">
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {topics.map((topic) => (
                      <SelectItem key={topic.value} value={topic.value}>
                        {topic.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Textarea
                placeholder="Escreva sua pergunta ou dúvida técnica..."
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                className="resize-none"
                rows={3}
                data-testid="textarea-message"
              />

              <Button
                onClick={() => sendMessage.mutate()}
                disabled={!inputMessage.trim() || sendMessage.isPending}
                className="w-full"
                data-testid="button-send-message"
              >
                {sendMessage.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Enviar Mensagem
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tópicos Populares</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="space-y-2">
              <Button
                variant="ghost"
                className="w-full justify-start text-left h-auto p-2 hover-elevate"
                onClick={() => {
                  setSelectedTopic("seo");
                  setInputMessage("Como melhorar o SEO do meu site?");
                }}
                data-testid="button-topic-seo"
              >
                <span className="text-sm">Como melhorar o SEO do meu site?</span>
              </Button>
              <Button
                variant="ghost"
                className="w-full justify-start text-left h-auto p-2 hover-elevate"
                onClick={() => {
                  setSelectedTopic("social-media");
                  setInputMessage("Melhor hora para postar no Instagram?");
                }}
                data-testid="button-topic-instagram"
              >
                <span className="text-sm">Melhor hora para postar?</span>
              </Button>
              <Button
                variant="ghost"
                className="w-full justify-start text-left h-auto p-2 hover-elevate"
                onClick={() => {
                  setSelectedTopic("conversao");
                  setInputMessage("Como aumentar conversão de leads?");
                }}
                data-testid="button-topic-conversion"
              >
                <span className="text-sm">Aumentar conversão de leads</span>
              </Button>
              <Button
                variant="ghost"
                className="w-full justify-start text-left h-auto p-2 hover-elevate"
                onClick={() => {
                  setSelectedTopic("feature-request");
                  setInputMessage("Que features devo adicionar?");
                }}
                data-testid="button-topic-features"
              >
                <span className="text-sm">Sugestões de features</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
