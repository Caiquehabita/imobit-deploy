import {
  Home,
  Users,
  Calendar,
  CalendarDays,
  BarChart3,
  Settings,
  LogOut,
  Building2,
  Briefcase,
  Lightbulb,
  MessageSquare,
  Shield,
  LayoutGrid,
  Target,
  Share2,
  Send,
  Bot,
  Globe,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Link, useLocation } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import logoImage from "@assets/logo_optimized.png";

export function AppSidebar() {
  const [location] = useLocation();
  const { user } = useAuth();

  const consultorItems = [
    {
      title: "CRM",
      url: "/crm",
      icon: Briefcase,
    },
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: Home,
    },
    {
      title: "Catálogo",
      url: "/catalog",
      icon: LayoutGrid,
    },
    {
      title: "Leads",
      url: "/leads",
      icon: Users,
    },
    {
      title: "Imóveis",
      url: "/properties",
      icon: Building2,
    },
    {
      title: "Agendamentos",
      url: "/appointments",
      icon: Calendar,
    },
    {
      title: "Relatórios",
      url: "/reports",
      icon: BarChart3,
    },
    {
      title: "Match Imobiliário",
      url: "/buyers",
      icon: Target,
    },
    {
      title: "IA - Dicas",
      url: "/ai/tips",
      icon: Lightbulb,
    },
    {
      title: "IA - Chat",
      url: "/ai/chat",
      icon: MessageSquare,
    },
    {
      title: "IA - Posts",
      url: "/ai/social-posts",
      icon: Briefcase,
    },
    {
      title: "Kit de Partilha",
      url: "/social-kit",
      icon: Share2,
    },
    {
      title: "Auto-Post Social",
      url: "/social-autopost",
      icon: Send,
    },
    {
      title: "Calendario Editorial",
      url: "/editorial",
      icon: CalendarDays,
    },
    {
      title: "Caique IA",
      url: "/caique",
      icon: Bot,
    },
    {
      title: "Configurações",
      url: "/settings",
      icon: Settings,
    },
  ];

  const adminItems = [
    {
      title: "Imóveis Admin",
      url: "/admin/properties",
      icon: Building2,
    },
    {
      title: "Agendamentos Admin",
      url: "/admin/appointments",
      icon: Calendar,
    },
    {
      title: "IA & Crescimento",
      url: "/admin/ai-tools",
      icon: Lightbulb,
    },
    {
      title: "Rede de Franquias",
      url: "/admin/franquias",
      icon: Globe,
    },
  ];

  const getUserInitials = () => {
    if (!user) return "U";
    const firstName = user.firstName || "";
    const lastName = user.lastName || "";
    return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "U";
  };

  return (
    <Sidebar>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-base font-semibold px-4 py-6">
            <div className="flex items-center gap-3">
              <img 
                src={logoImage} 
                alt="Imobit" 
                className="h-10 w-10 rounded-full"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=100";
                }}
              />
              <span>Imobit LeadFlow</span>
            </div>
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {consultorItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    data-testid={`nav-${item.title.toLowerCase()}`}
                  >
                    <Link href={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            <span>Admin</span>
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {adminItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    data-testid={`nav-${item.title.toLowerCase()}`}
                  >
                    <Link href={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <div className="flex items-center gap-3 px-2 py-3">
              <Avatar className="h-9 w-9">
                <AvatarImage src={user?.profileImageUrl || undefined} />
                <AvatarFallback className="bg-primary/10 text-primary">
                  {getUserInitials()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">
                  {user?.firstName && user?.lastName
                    ? `${user.firstName} ${user.lastName}`
                    : user?.email || "Usuário"}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {user?.email}
                </div>
              </div>
            </div>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild data-testid="button-logout">
              <a href="/api/logout">
                <LogOut className="h-4 w-4" />
                <span>Sair</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
