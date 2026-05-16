import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { useAuth } from "@/hooks/useAuth";
import { lazy, Suspense, useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Moon, Sun, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

import NotFound from "@/pages/not-found";

const Landing = lazy(() => import("@/pages/landing"));

const CRM = lazy(() => import("@/pages/crm"));
const Dashboard = lazy(() => import("@/pages/dashboard"));
const Leads = lazy(() => import("@/pages/leads"));
const Appointments = lazy(() => import("@/pages/appointments"));
const Reports = lazy(() => import("@/pages/reports"));
const Settings = lazy(() => import("@/pages/settings"));
const Properties = lazy(() => import("@/pages/properties"));
const PropertiesCatalog = lazy(() => import("@/pages/properties-catalog"));
const Catalog = lazy(() => import("@/pages/catalog"));
const PropertyDetails = lazy(() => import("@/pages/property-details"));
const AdminLogin = lazy(() => import("@/pages/admin-login"));
const AdminProperties = lazy(() => import("@/pages/admin-properties"));
const AdminPropertyForm = lazy(() => import("@/pages/admin-property-form"));
const PropertyEditor = lazy(() => import("@/pages/property-editor"));
const AdminAppointments = lazy(() => import("@/pages/admin-appointments"));
const AdminAITools = lazy(() => import("@/pages/admin-ai-tools"));
const AdminAuctions = lazy(() => import("@/pages/admin-auctions"));
const AdminAuctionForm = lazy(() => import("@/pages/admin-auction-form"));
const AdminPropertyImport = lazy(() => import("@/pages/admin-property-import"));
const AdminIntegrations = lazy(() => import("@/pages/admin-integrations"));
const AITips = lazy(() => import("@/pages/ai-tips"));
const AIChat = lazy(() => import("@/pages/ai-chat"));
const AISocialPosts = lazy(() => import("@/pages/ai-social-posts"));
const EditorialCalendar = lazy(() => import("@/pages/editorial-calendar"));
const Buyers = lazy(() => import("@/pages/buyers"));
const BuyerDetail = lazy(() => import("@/pages/buyer-detail"));
const SocialKit = lazy(() => import("@/pages/social-kit"));
const SocialAutoPost = lazy(() => import("@/pages/social-autopost"));
const CaiqueAgent = lazy(() => import("@/pages/caique-agent"));
const Anunciar = lazy(() => import("@/pages/anunciar"));
const Blog = lazy(() => import("@/pages/blog"));
const BlogPostPage = lazy(() => import("@/pages/blog-post"));
const Rede = lazy(() => import("@/pages/rede"));
const AdminFranquias = lazy(() => import("@/pages/admin-franquias"));
const FranqueadoLogin = lazy(() => import("@/pages/franqueado-login"));
const FranqueadoDashboard = lazy(() => import("@/pages/franqueado-dashboard"));
const FranqueadoImovelForm = lazy(() => import("@/pages/franqueado-imovel-form"));
const FranquiaCheckout = lazy(() => import("@/pages/franquia-checkout"));
const FranquiaSucesso = lazy(() => import("@/pages/franquia-sucesso"));

function LazyFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("theme") as "light" | "dark") || "light";
    }
    return "light";
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      data-testid="button-theme-toggle"
    >
      {theme === "light" ? (
        <Moon className="h-5 w-5" />
      ) : (
        <Sun className="h-5 w-5" />
      )}
    </Button>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
  const [hasShownToast, setHasShownToast] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !hasShownToast) {
      setHasShownToast(true);
      toast({
        title: "Não autorizado",
        description: "Você precisa fazer login para acessar esta página.",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
    }
  }, [isAuthenticated, isLoading, toast, hasShownToast]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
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

  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  } as React.CSSProperties;

  return (
    <SidebarProvider style={sidebarStyle}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 overflow-hidden">
          <header className="flex items-center justify-between p-4 border-b bg-background">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <ThemeToggle />
          </header>
          <main className="flex-1 overflow-y-auto p-6">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function Router() {
  return (
    <Switch>
      {/* Test route */}
      <Route path="/test" component={() => <div className="p-10"><h1 className="text-2xl font-bold">Test Page Works!</h1></div>} />
      
      {/* Public landing page */}
      <Route path="/" component={Landing} />
      
      {/* Public properties catalog - Professional */}
      <Route path="/catalog" component={Catalog} />
      
      {/* Legacy properties catalog - Dashboard */}
      <Route path="/properties-catalog" component={PropertiesCatalog} />
      
      {/* Public blog */}
      <Route path="/blog" component={Blog} />
      <Route path="/blog/:id" component={BlogPostPage} />
      
      {/* Public Rede Imobit - marketplace internacional */}
      <Route path="/rede" component={Rede} />

      {/* Portal do Franqueado - login e dashboard */}
      <Route path="/franquia" component={FranquiaCheckout} />
      <Route path="/franquia/sucesso" component={FranquiaSucesso} />
      <Route path="/franqueado/login" component={FranqueadoLogin} />
      <Route path="/franqueado" component={FranqueadoDashboard} />
      <Route path="/franqueado/imoveis/novo" component={FranqueadoImovelForm} />
      <Route path="/franqueado/imoveis/:id/editar" component={FranqueadoImovelForm} />

      {/* Public anunciar page for consultants */}
      <Route path="/anunciar" component={Anunciar} />
      
      {/* Public property details */}
      <Route path="/properties/:id" component={PropertyDetails} />
      
      {/* Admin routes - no authentication required */}
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin/properties" component={AdminProperties} />
      <Route path="/admin/appointments" component={AdminAppointments} />
      <Route path="/admin/ai-tools" component={AdminAITools} />
      <Route path="/admin/auctions" component={AdminAuctions} />
      <Route path="/admin/auctions/new" component={AdminAuctionForm} />
      <Route path="/admin/importar" component={AdminPropertyImport} />
      <Route path="/admin/integrations" component={AdminIntegrations} />
      <Route path="/admin/franquias" component={AdminFranquias} />
      <Route path="/admin/properties/new">
        {() => <AdminPropertyForm />}
      </Route>
      <Route path="/admin/properties/:id/edit">
        {() => <PropertyEditor />}
      </Route>
      <Route path="/admin/buyers">
        {() => <ProtectedRoute><Buyers /></ProtectedRoute>}
      </Route>
      <Route path="/admin/buyers/:id">
        {() => <ProtectedRoute><BuyerDetail /></ProtectedRoute>}
      </Route>
      
      {/* Protected consultant routes */}
      <Route path="/crm">
        {() => <ProtectedRoute><CRM /></ProtectedRoute>}
      </Route>
      <Route path="/dashboard">
        {() => <ProtectedRoute><Dashboard /></ProtectedRoute>}
      </Route>
      <Route path="/leads">
        {() => <ProtectedRoute><Leads /></ProtectedRoute>}
      </Route>
      <Route path="/properties">
        {() => <ProtectedRoute><Properties /></ProtectedRoute>}
      </Route>
      <Route path="/appointments">
        {() => <ProtectedRoute><Appointments /></ProtectedRoute>}
      </Route>
      <Route path="/reports">
        {() => <ProtectedRoute><Reports /></ProtectedRoute>}
      </Route>
      <Route path="/settings">
        {() => <ProtectedRoute><Settings /></ProtectedRoute>}
      </Route>
      <Route path="/ai/tips">
        {() => <ProtectedRoute><AITips /></ProtectedRoute>}
      </Route>
      <Route path="/ai/chat">
        {() => <ProtectedRoute><AIChat /></ProtectedRoute>}
      </Route>
      <Route path="/ai/social-posts">
        {() => <ProtectedRoute><AISocialPosts /></ProtectedRoute>}
      </Route>
      <Route path="/buyers">
        {() => <ProtectedRoute><Buyers /></ProtectedRoute>}
      </Route>
      <Route path="/buyers/:id">
        {() => <ProtectedRoute><BuyerDetail /></ProtectedRoute>}
      </Route>
      <Route path="/social-kit">
        {() => <ProtectedRoute><SocialKit /></ProtectedRoute>}
      </Route>
      <Route path="/social-autopost">
        {() => <ProtectedRoute><SocialAutoPost /></ProtectedRoute>}
      </Route>
      <Route path="/caique">
        {() => <ProtectedRoute><CaiqueAgent /></ProtectedRoute>}
      </Route>
      <Route path="/editorial">
        {() => <ProtectedRoute><EditorialCalendar /></ProtectedRoute>}
      </Route>
      
      {/* 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}


export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Suspense fallback={<LazyFallback />}>
          <Router />
        </Suspense>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
