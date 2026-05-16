import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import {
  TrendingUp,
  TrendingDown,
  Users,
  Calendar,
  Target,
  Eye,
  Building2,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  Clock,
  Award,
  BarChart3,
  Activity,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
  ComposedChart,
} from "recharts";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface AnalyticsData {
  overview: {
    totalLeads: number;
    newLeads: number;
    convertedLeads: number;
    conversionRate: number;
    totalAppointments: number;
    completedAppointments: number;
    totalProperties: number;
    totalViews: number;
  };
  trends: {
    leadsChange: number;
    appointmentsChange: number;
    conversionChange: number;
    viewsChange: number;
  };
  performance: {
    avgConversionDays: number;
    avgResponseTime: number;
    leadQualityScore: number;
    appointmentCompletionRate: number;
  };
  leadsBySource: Array<{ source: string; count: number; percentage: number }>;
  leadsByStatus: Array<{ status: string; count: number; percentage: number }>;
  leadsOverTime: Array<{ date: string; count: number }>;
  leadsOverTimeByStatus: Array<{ date: string; new: number; contacted: number; qualified: number; converted: number; lost: number }>;
  appointmentsOverTime: Array<{ date: string; count: number }>;
  topProperties: Array<{
    id: string;
    title: string;
    views: number;
    leads: number;
    conversionRate: number;
  }>;
  conversionFunnel: Array<{
    stage: string;
    label: string;
    count: number;
    percentage: number;
    dropoff: number;
  }>;
  monthlyComparison: Array<{
    month: string;
    leads: number;
    appointments: number;
    conversions: number;
  }>;
}

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];
const STATUS_COLORS = {
  new: 'hsl(var(--chart-1))',
  contacted: 'hsl(var(--chart-2))',
  qualified: 'hsl(var(--chart-3))',
  converted: 'hsl(var(--chart-4))',
  lost: 'hsl(var(--chart-5))'
};

export default function Reports() {
  const [period, setPeriod] = useState("6months");
  const [activeTab, setActiveTab] = useState("overview");

  const getDateRange = (period: string) => {
    const now = new Date();
    const endDate = now.toISOString();
    let startDate: string;

    switch (period) {
      case "1month":
        const oneMonthAgo = new Date(now);
        oneMonthAgo.setMonth(now.getMonth() - 1);
        startDate = oneMonthAgo.toISOString();
        break;
      case "3months":
        const threeMonthsAgo = new Date(now);
        threeMonthsAgo.setMonth(now.getMonth() - 3);
        startDate = threeMonthsAgo.toISOString();
        break;
      case "6months":
        const sixMonthsAgo = new Date(now);
        sixMonthsAgo.setMonth(now.getMonth() - 6);
        startDate = sixMonthsAgo.toISOString();
        break;
      case "1year":
        const oneYearAgo = new Date(now);
        oneYearAgo.setFullYear(now.getFullYear() - 1);
        startDate = oneYearAgo.toISOString();
        break;
      default:
        const defaultStart = new Date(now);
        defaultStart.setMonth(now.getMonth() - 6);
        startDate = defaultStart.toISOString();
    }

    return { startDate, endDate };
  };

  const { startDate, endDate } = getDateRange(period);

  const { data: analytics, isLoading, error } = useQuery<AnalyticsData>({
    queryKey: ["/api/admin/analytics", period, startDate, endDate],
    queryFn: async () => {
      const params = new URLSearchParams({
        startDate,
        endDate
      });
      const res = await fetch(`/api/admin/analytics?${params}`);
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ message: 'Erro ao carregar analytics' }));
        throw new Error(errorData.message || 'Erro ao carregar analytics');
      }
      return res.json();
    }
  });

  if (error) {
    return (
      <div className="flex items-center justify-center h-96">
        <Card className="p-6 max-w-md">
          <div className="text-center space-y-2">
            <div className="text-destructive font-semibold">Erro ao carregar relatorios</div>
            <div className="text-sm text-muted-foreground">{(error as Error).message}</div>
          </div>
        </Card>
      </div>
    );
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return `${date.getDate()}/${date.getMonth() + 1}`;
  };

  const formatMonth = (monthStr: string) => {
    const [year, month] = monthStr.split('-');
    const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    return monthNames[parseInt(month) - 1] || month;
  };

  const handleExportJSON = () => {
    if (!analytics) return;
    
    const exportData = {
      generatedAt: new Date().toISOString(),
      period: {
        label: period,
        startDate,
        endDate
      },
      ...analytics
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    if (!analytics) return;
    
    const csvRows: string[] = [];
    
    csvRows.push('Relatorio de Performance - Imobit LeadFlow');
    csvRows.push(`Periodo: ${startDate.split('T')[0]} a ${endDate.split('T')[0]}`);
    csvRows.push('');
    
    csvRows.push('RESUMO GERAL');
    csvRows.push('Metrica,Valor');
    csvRows.push(`Total de Leads,${analytics.overview.totalLeads}`);
    csvRows.push(`Leads Novos,${analytics.overview.newLeads}`);
    csvRows.push(`Leads Convertidos,${analytics.overview.convertedLeads}`);
    csvRows.push(`Taxa de Conversao,${analytics.overview.conversionRate}%`);
    csvRows.push(`Total de Visitas,${analytics.overview.totalAppointments}`);
    csvRows.push(`Visitas Realizadas,${analytics.overview.completedAppointments}`);
    csvRows.push(`Total de Imoveis,${analytics.overview.totalProperties}`);
    csvRows.push(`Total de Visualizacoes,${analytics.overview.totalViews}`);
    csvRows.push('');
    
    csvRows.push('TENDENCIAS VS PERIODO ANTERIOR');
    csvRows.push('Metrica,Variacao (%)');
    csvRows.push(`Leads,${analytics.trends.leadsChange}%`);
    csvRows.push(`Visitas,${analytics.trends.appointmentsChange}%`);
    csvRows.push(`Conversao,${analytics.trends.conversionChange}%`);
    csvRows.push('');
    
    csvRows.push('PERFORMANCE');
    csvRows.push('Metrica,Valor');
    csvRows.push(`Qualidade dos Leads,${analytics.performance.leadQualityScore}%`);
    csvRows.push(`Taxa Conclusao Visitas,${analytics.performance.appointmentCompletionRate}%`);
    csvRows.push('');
    
    csvRows.push('LEADS POR ORIGEM');
    csvRows.push('Origem,Quantidade,Percentagem');
    analytics.leadsBySource.forEach(item => {
      csvRows.push(`${item.source},${item.count},${item.percentage}%`);
    });
    csvRows.push('');
    
    csvRows.push('LEADS POR STATUS');
    csvRows.push('Status,Quantidade,Percentagem');
    analytics.leadsByStatus.forEach(item => {
      csvRows.push(`${item.status},${item.count},${item.percentage}%`);
    });
    csvRows.push('');
    
    csvRows.push('FUNIL DE CONVERSAO');
    csvRows.push('Etapa,Quantidade,Percentagem,Perda');
    analytics.conversionFunnel.forEach(item => {
      csvRows.push(`${item.label},${item.count},${item.percentage}%,${item.dropoff}`);
    });
    csvRows.push('');
    
    csvRows.push('TOP IMOVEIS');
    csvRows.push('Titulo,Visualizacoes,Leads,Taxa Conversao');
    analytics.topProperties.forEach(item => {
      csvRows.push(`"${item.title}",${item.views},${item.leads},${item.conversionRate}%`);
    });
    csvRows.push('');
    
    csvRows.push('COMPARACAO MENSAL');
    csvRows.push('Mes,Leads,Visitas,Conversoes');
    analytics.monthlyComparison.forEach(item => {
      csvRows.push(`${item.month},${item.leads},${item.appointments},${item.conversions}`);
    });
    
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const TrendIndicator = ({ value, suffix = '%' }: { value: number; suffix?: string }) => {
    if (value === 0) return <span className="text-muted-foreground text-xs">sem alteracao</span>;
    const isPositive = value > 0;
    return (
      <span className={`flex items-center gap-0.5 text-xs font-medium ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
        {isPositive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
        {isPositive ? '+' : ''}{value}{suffix}
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Relatorios e Analytics</h1>
          <p className="text-muted-foreground">
            Analise detalhada de performance e funil de vendas
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-40" data-testid="select-period">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1month">Ultimo mes</SelectItem>
              <SelectItem value="3months">3 meses</SelectItem>
              <SelectItem value="6months">6 meses</SelectItem>
              <SelectItem value="1year">1 ano</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex gap-2">
            <Button onClick={handleExportCSV} variant="outline" size="default" data-testid="button-export-csv">
              <Download className="h-4 w-4 mr-2" />
              CSV
            </Button>
            <Button onClick={handleExportJSON} variant="outline" size="default" data-testid="button-export-json">
              <Download className="h-4 w-4 mr-2" />
              JSON
            </Button>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full max-w-lg grid-cols-3">
          <TabsTrigger value="overview" data-testid="tab-overview">Visao Geral</TabsTrigger>
          <TabsTrigger value="performance" data-testid="tab-performance">Performance</TabsTrigger>
          <TabsTrigger value="funnel" data-testid="tab-funnel">Funil</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* KPI Cards with Trends */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total de Leads</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <>
                    <div className="text-2xl font-bold" data-testid="stat-total-leads">
                      {analytics?.overview.totalLeads}
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <p className="text-xs text-muted-foreground">
                        {analytics?.overview.newLeads} novos
                      </p>
                      <TrendIndicator value={analytics?.trends.leadsChange || 0} />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Taxa de Conversao</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <>
                    <div className="text-2xl font-bold" data-testid="stat-conversion-rate">
                      {analytics?.overview.conversionRate}%
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <p className="text-xs text-muted-foreground">
                        {analytics?.overview.convertedLeads} convertidos
                      </p>
                      <TrendIndicator value={analytics?.trends.conversionChange || 0} suffix=" pts" />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Visitas Agendadas</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <>
                    <div className="text-2xl font-bold" data-testid="stat-total-appointments">
                      {analytics?.overview.totalAppointments}
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <p className="text-xs text-muted-foreground">
                        {analytics?.overview.completedAppointments} realizadas
                      </p>
                      <TrendIndicator value={analytics?.trends.appointmentsChange || 0} />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Visualizacoes</CardTitle>
                <Eye className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <>
                    <div className="text-2xl font-bold" data-testid="stat-total-views">
                      {analytics?.overview.totalViews}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Em {analytics?.overview.totalProperties} imoveis
                    </p>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Monthly Comparison Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Comparacao Mensal</CardTitle>
              <CardDescription>Evolucao de leads, visitas e conversoes por mes</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-80 w-full" />
              ) : (
                <ResponsiveContainer width="100%" height={350}>
                  <ComposedChart data={analytics?.monthlyComparison}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis 
                      dataKey="month" 
                      tickFormatter={formatMonth}
                      className="text-xs"
                    />
                    <YAxis className="text-xs" />
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px'
                      }}
                      formatter={(value, name) => {
                        const labels: Record<string, string> = {
                          leads: 'Leads',
                          appointments: 'Visitas',
                          conversions: 'Conversoes'
                        };
                        return [value, labels[name as string] || name];
                      }}
                    />
                    <Legend 
                      formatter={(value) => {
                        const labels: Record<string, string> = {
                          leads: 'Leads',
                          appointments: 'Visitas',
                          conversions: 'Conversoes'
                        };
                        return labels[value] || value;
                      }}
                    />
                    <Bar dataKey="leads" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="appointments" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
                    <Line type="monotone" dataKey="conversions" stroke="hsl(var(--chart-4))" strokeWidth={2} dot={{ fill: 'hsl(var(--chart-4))' }} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Charts Row */}
          <div className="grid gap-6 md:grid-cols-2">
            {/* Leads Over Time */}
            <Card>
              <CardHeader>
                <CardTitle>Evolucao de Leads</CardTitle>
                <CardDescription>Numero de leads captados ao longo do tempo</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-80 w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={analytics?.leadsOverTime}>
                      <defs>
                        <linearGradient id="colorLeads" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis 
                        dataKey="date" 
                        tickFormatter={formatDate}
                        className="text-xs"
                      />
                      <YAxis className="text-xs" />
                      <Tooltip 
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="count" 
                        stroke="hsl(var(--primary))" 
                        fillOpacity={1} 
                        fill="url(#colorLeads)" 
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Leads by Source */}
            <Card>
              <CardHeader>
                <CardTitle>Leads por Origem</CardTitle>
                <CardDescription>Distribuicao de leads por canal de captacao</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-80 w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={analytics?.leadsBySource}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ source, percentage }) => `${source}: ${percentage}%`}
                        outerRadius={100}
                        fill="hsl(var(--primary))"
                        dataKey="count"
                      >
                        {analytics?.leadsBySource.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="performance" className="space-y-6">
          {/* Performance Metrics Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Qualidade dos Leads</CardTitle>
                <Award className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <>
                    <div className="text-2xl font-bold" data-testid="stat-lead-quality">
                      {analytics?.performance.leadQualityScore}%
                    </div>
                    <Progress value={analytics?.performance.leadQualityScore || 0} className="mt-2" />
                    <p className="text-xs text-muted-foreground mt-1">
                      Leads qualificados ou convertidos
                    </p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Taxa de Conclusao</CardTitle>
                <Target className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <>
                    <div className="text-2xl font-bold" data-testid="stat-completion-rate">
                      {analytics?.performance.appointmentCompletionRate}%
                    </div>
                    <Progress value={analytics?.performance.appointmentCompletionRate || 0} className="mt-2" />
                    <p className="text-xs text-muted-foreground mt-1">
                      Visitas realizadas vs agendadas
                    </p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Taxa Agendamento</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <>
                    <div className="text-2xl font-bold" data-testid="stat-scheduling-rate">
                      {analytics?.overview.totalLeads && analytics.overview.totalLeads > 0
                        ? Math.round((analytics.overview.totalAppointments / analytics.overview.totalLeads) * 100)
                        : 0}%
                    </div>
                    <Progress 
                      value={analytics?.overview.totalLeads && analytics.overview.totalLeads > 0
                        ? Math.round((analytics.overview.totalAppointments / analytics.overview.totalLeads) * 100)
                        : 0} 
                      className="mt-2" 
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Leads que agendaram visita
                    </p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Media Views/Imovel</CardTitle>
                <Eye className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <>
                    <div className="text-2xl font-bold" data-testid="stat-avg-views">
                      {analytics?.overview.totalProperties && analytics.overview.totalProperties > 0
                        ? Math.round(analytics.overview.totalViews / analytics.overview.totalProperties)
                        : 0}
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Visualizacoes por imovel
                    </p>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Leads by Status Over Time (Stacked) */}
          <Card>
            <CardHeader>
              <CardTitle>Leads por Status ao Longo do Tempo</CardTitle>
              <CardDescription>Distribuicao de status dos leads por periodo</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-80 w-full" />
              ) : (
                <ResponsiveContainer width="100%" height={350}>
                  <AreaChart data={analytics?.leadsOverTimeByStatus}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={formatDate}
                      className="text-xs"
                    />
                    <YAxis className="text-xs" />
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px'
                      }}
                      formatter={(value, name) => {
                        const labels: Record<string, string> = {
                          new: 'Novo',
                          contacted: 'Contactado',
                          qualified: 'Qualificado',
                          converted: 'Convertido',
                          lost: 'Perdido'
                        };
                        return [value, labels[name as string] || name];
                      }}
                    />
                    <Legend 
                      formatter={(value) => {
                        const labels: Record<string, string> = {
                          new: 'Novo',
                          contacted: 'Contactado',
                          qualified: 'Qualificado',
                          converted: 'Convertido',
                          lost: 'Perdido'
                        };
                        return labels[value] || value;
                      }}
                    />
                    <Area type="monotone" dataKey="new" stackId="1" stroke={STATUS_COLORS.new} fill={STATUS_COLORS.new} fillOpacity={0.6} />
                    <Area type="monotone" dataKey="contacted" stackId="1" stroke={STATUS_COLORS.contacted} fill={STATUS_COLORS.contacted} fillOpacity={0.6} />
                    <Area type="monotone" dataKey="qualified" stackId="1" stroke={STATUS_COLORS.qualified} fill={STATUS_COLORS.qualified} fillOpacity={0.6} />
                    <Area type="monotone" dataKey="converted" stackId="1" stroke={STATUS_COLORS.converted} fill={STATUS_COLORS.converted} fillOpacity={0.6} />
                    <Area type="monotone" dataKey="lost" stackId="1" stroke={STATUS_COLORS.lost} fill={STATUS_COLORS.lost} fillOpacity={0.6} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Top Properties with Conversion Rate */}
          <Card>
            <CardHeader>
              <CardTitle>Imoveis com Melhor Performance</CardTitle>
              <CardDescription>Top 10 imoveis por visualizacoes, leads e taxa de conversao</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {analytics?.topProperties.map((property, index) => (
                    <div
                      key={property.id}
                      className="flex items-center justify-between p-3 rounded-md bg-muted/50 hover-elevate"
                      data-testid={`property-${property.id}`}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center font-semibold text-primary shrink-0">
                          {index + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-sm line-clamp-1">
                            {property.title}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {property.leads} leads gerados
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <div className="flex items-center gap-1 text-muted-foreground">
                            <Eye className="h-3 w-3" />
                            <span className="text-sm font-medium">{property.views}</span>
                          </div>
                          <div className="text-xs text-muted-foreground">views</div>
                        </div>
                        <Badge variant={property.conversionRate > 50 ? "default" : property.conversionRate > 20 ? "secondary" : "outline"}>
                          {property.conversionRate}% conv.
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="funnel" className="space-y-6">
          {/* Conversion Funnel Visualization */}
          <Card>
            <CardHeader>
              <CardTitle>Funil de Conversao</CardTitle>
              <CardDescription>Jornada completa dos leads ate a conversao</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-80 w-full" />
              ) : (
                <div className="space-y-8">
                  {analytics?.conversionFunnel.map((stage, index) => {
                    const widthPercentage = analytics?.conversionFunnel[0].count > 0
                      ? (stage.count / analytics.conversionFunnel[0].count) * 100
                      : 0;
                    
                    return (
                      <div key={stage.stage} className="space-y-3" data-testid={`funnel-${stage.stage}`}>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">
                              {index + 1}
                            </div>
                            <div>
                              <div className="font-semibold">{stage.label}</div>
                              <div className="text-xs text-muted-foreground">
                                {stage.count} leads ({stage.percentage}% do total)
                              </div>
                            </div>
                          </div>
                          {stage.dropoff > 0 && (
                            <Badge variant="destructive" className="flex items-center gap-1">
                              <ArrowDownRight className="h-3 w-3" />
                              -{stage.dropoff} perdidos
                            </Badge>
                          )}
                        </div>
                        <div className="relative h-12 bg-muted rounded-lg overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-primary to-primary/70 flex items-center justify-center text-sm font-semibold text-primary-foreground transition-all duration-700"
                            style={{ width: `${Math.max(widthPercentage, 5)}%` }}
                          >
                            {widthPercentage > 15 && `${Math.round(widthPercentage)}%`}
                          </div>
                        </div>
                        {index < analytics.conversionFunnel.length - 1 && (
                          <div className="flex justify-center">
                            <div className="h-6 w-0.5 bg-muted-foreground/30" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Funnel Efficiency Metrics */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Novo para Contactado</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <>
                    <div className="text-2xl font-bold" data-testid="stat-new-to-contacted">
                      {analytics?.conversionFunnel && analytics.conversionFunnel[0]?.count > 0
                        ? Math.round((analytics.conversionFunnel[1]?.count / analytics.conversionFunnel[0].count) * 100)
                        : 0}%
                    </div>
                    <Progress 
                      value={analytics?.conversionFunnel && analytics.conversionFunnel[0]?.count > 0
                        ? Math.round((analytics.conversionFunnel[1]?.count / analytics.conversionFunnel[0].count) * 100)
                        : 0} 
                      className="mt-2" 
                    />
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Contactado para Qualificado</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <>
                    <div className="text-2xl font-bold" data-testid="stat-contacted-to-qualified">
                      {analytics?.conversionFunnel && analytics.conversionFunnel[1]?.count > 0
                        ? Math.round((analytics.conversionFunnel[2]?.count / analytics.conversionFunnel[1].count) * 100)
                        : 0}%
                    </div>
                    <Progress 
                      value={analytics?.conversionFunnel && analytics.conversionFunnel[1]?.count > 0
                        ? Math.round((analytics.conversionFunnel[2]?.count / analytics.conversionFunnel[1].count) * 100)
                        : 0} 
                      className="mt-2" 
                    />
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Qualificado para Convertido</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <>
                    <div className="text-2xl font-bold" data-testid="stat-qualified-to-converted">
                      {analytics?.conversionFunnel && analytics.conversionFunnel[2]?.count > 0
                        ? Math.round((analytics.conversionFunnel[3]?.count / analytics.conversionFunnel[2].count) * 100)
                        : 0}%
                    </div>
                    <Progress 
                      value={analytics?.conversionFunnel && analytics.conversionFunnel[2]?.count > 0
                        ? Math.round((analytics.conversionFunnel[3]?.count / analytics.conversionFunnel[2].count) * 100)
                        : 0} 
                      className="mt-2" 
                    />
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Leads by Status Distribution */}
          <Card>
            <CardHeader>
              <CardTitle>Distribuicao por Status</CardTitle>
              <CardDescription>Estado atual de todos os leads no periodo</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-80 w-full" />
              ) : (
                <div className="grid md:grid-cols-2 gap-6">
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie
                        data={analytics?.leadsByStatus}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        fill="hsl(var(--primary))"
                        dataKey="count"
                        label={({ status, percentage }) => `${percentage}%`}
                      >
                        {analytics?.leadsByStatus.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex flex-col justify-center space-y-3">
                    {analytics?.leadsByStatus.map((status, index) => {
                      const statusLabels: Record<string, string> = {
                        new: 'Novo',
                        contacted: 'Contactado',
                        qualified: 'Qualificado',
                        converted: 'Convertido',
                        lost: 'Perdido'
                      };
                      return (
                        <div key={status.status} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div 
                              className="h-3 w-3 rounded-full" 
                              style={{ backgroundColor: COLORS[index % COLORS.length] }}
                            />
                            <span className="text-sm">{statusLabels[status.status] || status.status}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{status.count}</span>
                            <span className="text-muted-foreground text-sm">({status.percentage}%)</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
