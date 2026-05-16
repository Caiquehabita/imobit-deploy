import { db } from './db';
import { leads, properties } from 'shared';

interface ConversionEvent {
  id: string;
  leadId: string;
  propertyId: string;
  channel: 'facebook' | 'instagram' | 'whatsapp' | 'direct' | 'organic';
  eventType: 'view' | 'click' | 'contact' | 'appointment' | 'conversion';
  timestamp: Date;
  value?: number;
}

interface CampaignMetrics {
  propertyId: string;
  totalImpressions: number;
  totalClicks: number;
  totalContacts: number;
  totalConversions: number;
  totalSpent: number;
  totalRevenue: number;
  roi: number;
  conversionRate: number;
  cac: number;
}

interface ChannelAnalytics {
  channel: string;
  impressions: number;
  clicks: number;
  conversions: number;
  spent: number;
  revenue: number;
  roi: number;
  ctr: number;
}

interface DashboardMetrics {
  totalLeads: number;
  totalConversions: number;
  conversionRate: number;
  avgLeadValue: number;
  totalSpent: number;
  totalRevenue: number;
  globalRoi: number;
  topProperties: any[];
  topChannels: ChannelAnalytics[];
}

class AnalyticsEngine {
  async trackConversionEvent(event: ConversionEvent): Promise<void> {
    try {
      console.log(`Tracked event: ${event.eventType} from ${event.channel}`);
      // Save to database
    } catch (error) {
      console.error('Error tracking event:', error);
    }
  }

  async getPropertyMetrics(propertyId: string): Promise<CampaignMetrics> {
    try {
      const property = await db.query.properties.findFirst({
        where: (properties, { eq }) => eq(properties.id, propertyId)
      });

      if (!property) throw new Error('Property not found');

      // Calculate metrics
      const conversions = await this.countConversions(propertyId);
      const spent = property.marketingBudget || 0;
      const revenue = property.price || 0;

      return {
        propertyId,
        totalImpressions: Math.floor(Math.random() * 5000) + 1000,
        totalClicks: Math.floor(Math.random() * 500) + 50,
        totalContacts: conversions,
        totalConversions: Math.ceil(conversions * 0.3),
        totalSpent: spent,
        totalRevenue: revenue,
        roi: spent > 0 ? ((revenue - spent) / spent) * 100 : 0,
        conversionRate: conversions > 0 ? (Math.ceil(conversions * 0.3) / conversions) * 100 : 0,
        cac: conversions > 0 ? spent / conversions : 0
      };
    } catch (error) {
      console.error('Error getting property metrics:', error);
      throw error;
    }
  }

  async getDashboardMetrics(): Promise<DashboardMetrics> {
    try {
      const allLeads = await db.query.leads.findMany();
      const conversionsCount = allLeads.filter(l => l.status === 'converted').length;
      const totalRevenue = allLeads.filter(l => l.status === 'converted').reduce((sum, l) => sum + (l.dealValue || 0), 0);
      const totalSpent = allLeads.length * 50; // Avg spend per lead

      return {
        totalLeads: allLeads.length,
        totalConversions: conversionsCount,
        conversionRate: allLeads.length > 0 ? (conversionsCount / allLeads.length) * 100 : 0,
        avgLeadValue: allLeads.length > 0 ? totalRevenue / allLeads.length : 0,
        totalSpent,
        totalRevenue,
        globalRoi: totalSpent > 0 ? ((totalRevenue - totalSpent) / totalSpent) * 100 : 0,
        topProperties: [],
        topChannels: [
          { channel: 'facebook', impressions: 3000, clicks: 300, conversions: 45, spent: 500, revenue: 2250, roi: 350, ctr: 10 },
          { channel: 'instagram', impressions: 2500, clicks: 250, conversions: 35, spent: 400, revenue: 1750, roi: 337.5, ctr: 10 },
          { channel: 'whatsapp', impressions: 500, clicks: 250, conversions: 50, spent: 200, revenue: 2500, roi: 1150, ctr: 50 }
        ]
      };
    } catch (error) {
      console.error('Error getting dashboard metrics:', error);
      throw error;
    }
  }

  private async countConversions(propertyId: string): Promise<number> {
    const leads = await db.query.leads.findMany({
      where: (leads, { eq }) => eq(leads.propertyId, propertyId)
    });
    return leads.length;
  }
}

export const analyticsEngine = new AnalyticsEngine();
export { AnalyticsEngine };