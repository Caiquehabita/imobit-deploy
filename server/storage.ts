import {
  users,
  leads,
  appointments,
  messages,
  notifications,
  properties,
  adminUsers,
  aiTips,
  aiChats,
  bids,
  buyers,
  matches,
  communityListings,
  type User,
  type UpsertUser,
  type Lead,
  type InsertLead,
  type Appointment,
  type InsertAppointment,
  type Message,
  type InsertMessage,
  type Notification,
  type InsertNotification,
  type Property,
  type InsertProperty,
  type AdminUser,
  type InsertAdminUser,
  type AiTip,
  type InsertAiTip,
  type AiChat,
  type InsertAiChat,
  type Bid,
  type InsertBid,
  type Buyer,
  type InsertBuyer,
  type Match,
  type InsertMatch,
  type CommunityListing,
  type InsertCommunityListing,
  blogPosts,
  type BlogPost,
  type InsertBlogPost,
  caiqueConversations,
  caiqueMessages,
  type CaiqueConversation,
  type InsertCaiqueConversation,
  type CaiqueMessage,
  type InsertCaiqueMessage,
  propertyNotifications,
  type PropertyNotification,
  type InsertPropertyNotification,
  franchises,
  type Franchise,
  type InsertFranchise,
  savedSearches,
  type SavedSearch,
  type InsertSavedSearch,
  conversionEvents,
  type ConversionEvent,
  type InsertConversionEvent,
  followUpActions,
  type FollowUpAction,
  type InsertFollowUpAction,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, gte, lte, lt, ilike, sql } from "drizzle-orm";
import fs from "fs";
import path from "path";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;

  getAllLeads(): Promise<Lead[]>;
  getLead(id: string): Promise<Lead | undefined>;
  createLead(lead: InsertLead): Promise<Lead>;
  updateLead(id: string, lead: Partial<Lead>): Promise<Lead>;

  getAllAppointments(): Promise<Appointment[]>;
  getAppointment(id: string): Promise<Appointment | undefined>;
  createAppointment(appointment: InsertAppointment): Promise<Appointment>;
  updateAppointment(
    id: string,
    appointment: Partial<Appointment>
  ): Promise<Appointment>;
  getAppointmentsWithDetails(): Promise<any[]>;

  getAllMessages(leadId: string): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;

  getUserNotifications(userId: string): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(id: string): Promise<void>;

  getAllProperties(filters?: PropertyFilters): Promise<Property[]>;
  getProperty(id: string): Promise<Property | undefined>;
  createProperty(property: InsertProperty): Promise<Property>;
  updateProperty(id: string, property: Partial<Property>): Promise<Property>;
  deleteProperty(id: string): Promise<void>;
  incrementPropertyViews(id: string): Promise<void>;
  getMostViewedProperties(limit?: number): Promise<Property[]>;
  getFeaturedProperties(): Promise<Property[]>;

  getAdminUserByEmail(email: string): Promise<AdminUser | undefined>;
  getAdminUserById(id: string): Promise<AdminUser | undefined>;
  createAdminUser(adminUser: InsertAdminUser): Promise<AdminUser>;

  getAnalytics(startDate?: Date, endDate?: Date): Promise<AnalyticsData>;

  createBid(bid: InsertBid): Promise<Bid>;
  getBidsByProperty(propertyId: string): Promise<Bid[]>;
  getAllBids?(): Promise<Bid[]>;
  getAuctions(): Promise<Property[]>;

  getAllAiTips(): Promise<AiTip[]>;
  createAiTip(tip: InsertAiTip): Promise<AiTip>;

  getAllAiChats(userId?: string): Promise<AiChat[]>;
  createAiChat(chat: InsertAiChat): Promise<AiChat>;

  // Buyers (Match Imobiliário)
  getAllBuyers(): Promise<Buyer[]>;
  getBuyer(id: string): Promise<Buyer | undefined>;
  createBuyer(buyer: InsertBuyer): Promise<Buyer>;
  updateBuyer(id: string, buyer: Partial<Buyer>): Promise<Buyer>;
  deleteBuyer(id: string): Promise<void>;

  // Matches (Match Imobiliário)
  getAllMatches(): Promise<Match[]>;
  getMatchesByBuyer(buyerId: string): Promise<Match[]>;
  getMatchesByProperty(propertyId: string): Promise<Match[]>;
  createMatch(match: InsertMatch): Promise<Match>;
  updateMatch(id: string, match: Partial<Match>): Promise<Match>;

  // Community Listings
  getCommunityListings(type?: string): Promise<CommunityListing[]>;
  createCommunityListing(listing: InsertCommunityListing): Promise<CommunityListing>;

  // Blog Posts
  getAllBlogPosts(category?: string): Promise<BlogPost[]>;
  getBlogPost(id: string): Promise<BlogPost | undefined>;
  createBlogPost(post: InsertBlogPost): Promise<BlogPost>;
  updateBlogPostImage(id: string, imageUrl: string): Promise<BlogPost | undefined>;
  getLatestBlogPostByCategory(category: string): Promise<BlogPost | undefined>;

  // Caique Conversations
  getCaiqueConversationByPhone(phone: string): Promise<CaiqueConversation | undefined>;
  getAllCaiqueConversations(): Promise<CaiqueConversation[]>;
  upsertCaiqueConversation(data: InsertCaiqueConversation): Promise<CaiqueConversation>;
  getCaiqueMessages(conversationId: string, limit?: number): Promise<CaiqueMessage[]>;
  getAllCaiqueMessages(): Promise<CaiqueMessage[]>;
  createCaiqueMessage(msg: InsertCaiqueMessage): Promise<CaiqueMessage>;

  // Property Notifications
  getPropertyNotifications(propertyId?: string): Promise<PropertyNotification[]>;
  getPendingNotifications(): Promise<PropertyNotification[]>;
  createPropertyNotification(notif: InsertPropertyNotification): Promise<PropertyNotification>;
  updatePropertyNotificationStatus(id: string, status: string): Promise<void>;

  // Franchises
  getAllFranchises(): Promise<Franchise[]>;
  getFranchise(id: string): Promise<Franchise | undefined>;
  getFranchiseBySlug(slug: string): Promise<Franchise | undefined>;
  createFranchise(franchise: InsertFranchise): Promise<Franchise>;
  updateFranchise(id: string, data: Partial<Franchise>): Promise<Franchise>;
  deleteFranchise(id: string): Promise<void>;
  getPropertiesByFranchise(franchiseId: string): Promise<Property[]>;

  // Saved Searches
  getSavedSearches(): Promise<SavedSearch[]>;
  getSavedSearch(id: string): Promise<SavedSearch | undefined>;
  createSavedSearch(search: InsertSavedSearch): Promise<SavedSearch>;
  deleteSavedSearch(id: string): Promise<void>;
  updateSavedSearch(id: string, data: Partial<SavedSearch>): Promise<SavedSearch>;

  // Conversion Events
  createConversionEvent(event: InsertConversionEvent): Promise<ConversionEvent>;
  getConversionEvents(startDate?: Date, endDate?: Date): Promise<ConversionEvent[]>;
  getConversionFunnel(days?: number): Promise<ConversionFunnelData>;

  // Follow-up Actions
  getFollowUpActions(status?: string): Promise<FollowUpAction[]>;
  createFollowUpAction(action: InsertFollowUpAction): Promise<FollowUpAction>;
  updateFollowUpAction(id: string, data: Partial<FollowUpAction>): Promise<FollowUpAction | undefined>;
  getColdLeads(hoursInactive: number): Promise<Lead[]>;
}

export interface AnalyticsData {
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

export interface ConversionFunnelData {
  steps: Array<{
    step: string;
    label: string;
    count: number;
    percentage: number;
    dropoff: number;
  }>;
  totalVisits: number;
  totalWhatsappClicks: number;
  totalLeads: number;
  totalAppointments: number;
  totalSales: number;
  conversionRate: number;
  dailyEvents: Array<{ date: string; visits: number; clicks: number; leads: number; appointments: number }>;
}

export interface PropertyFilters {
  city?: string;
  type?: string;
  propertyType?: string;
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
  minArea?: number;
  status?: string;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getAllLeads(): Promise<Lead[]> {
    return await db.select().from(leads).orderBy(desc(leads.createdAt));
  }

  async getLead(id: string): Promise<Lead | undefined> {
    const [lead] = await db.select().from(leads).where(eq(leads.id, id));
    return lead;
  }

  async createLead(leadData: InsertLead): Promise<Lead> {
    const [lead] = await db.insert(leads).values(leadData).returning();
    return lead;
  }

  async updateLead(id: string, leadData: Partial<Lead>): Promise<Lead> {
    const [lead] = await db
      .update(leads)
      .set({ ...leadData, updatedAt: new Date() })
      .where(eq(leads.id, id))
      .returning();
    return lead;
  }

  async getAllAppointments(): Promise<Appointment[]> {
    return await db
      .select()
      .from(appointments)
      .orderBy(desc(appointments.scheduledAt));
  }

  async getAppointment(id: string): Promise<Appointment | undefined> {
    const [appointment] = await db
      .select()
      .from(appointments)
      .where(eq(appointments.id, id));
    return appointment;
  }

  async createAppointment(
    appointmentData: InsertAppointment
  ): Promise<Appointment> {
    const [appointment] = await db
      .insert(appointments)
      .values(appointmentData)
      .returning();
    return appointment;
  }

  async updateAppointment(
    id: string,
    appointmentData: Partial<Appointment>
  ): Promise<Appointment> {
    const [appointment] = await db
      .update(appointments)
      .set({ ...appointmentData, updatedAt: new Date() })
      .where(eq(appointments.id, id))
      .returning();
    return appointment;
  }

  async getAppointmentsWithDetails(): Promise<any[]> {
    const result = await db
      .select({
        appointment: {
          id: appointments.id,
          leadId: appointments.leadId,
          propertyId: appointments.propertyId,
          consultantId: appointments.consultantId,
          scheduledAt: appointments.scheduledAt,
          status: appointments.status,
          notes: appointments.notes,
          propertyAddress: appointments.propertyAddress,
          createdAt: appointments.createdAt,
        },
        lead: {
          id: leads.id,
          name: leads.name,
          email: leads.email,
          phone: leads.phone,
          propertyInterest: leads.propertyInterest,
          source: leads.source,
          status: leads.status,
        },
        property: {
          id: properties.id,
          title: properties.title,
          location: properties.location,
          city: properties.city,
          price: properties.price,
          bedrooms: properties.bedrooms,
          bathrooms: properties.bathrooms,
          area: properties.area,
        },
      })
      .from(appointments)
      .leftJoin(leads, eq(appointments.leadId, leads.id))
      .leftJoin(properties, eq(appointments.propertyId, properties.id))
      .orderBy(desc(appointments.scheduledAt));
    
    return result;
  }

  async getAllMessages(leadId: string): Promise<Message[]> {
    return await db
      .select()
      .from(messages)
      .where(eq(messages.leadId, leadId))
      .orderBy(desc(messages.createdAt));
  }

  async createMessage(messageData: InsertMessage): Promise<Message> {
    const [message] = await db
      .insert(messages)
      .values(messageData)
      .returning();
    return message;
  }

  async getUserNotifications(userId: string): Promise<Notification[]> {
    return await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  }

  async createNotification(
    notificationData: InsertNotification
  ): Promise<Notification> {
    const [notification] = await db
      .insert(notifications)
      .values(notificationData)
      .returning();
    return notification;
  }

  async markNotificationAsRead(id: string): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: "true" })
      .where(eq(notifications.id, id));
  }

  async getAllProperties(filters?: PropertyFilters): Promise<Property[]> {
    const conditions = [];
    
    if (filters?.city) {
      conditions.push(ilike(properties.city, `%${filters.city}%`));
    }
    if (filters?.type) {
      conditions.push(eq(properties.type, filters.type));
    }
    if (filters?.propertyType) {
      conditions.push(eq(properties.propertyType, filters.propertyType));
    }
    if (filters?.minPrice !== undefined) {
      conditions.push(gte(properties.price, filters.minPrice));
    }
    if (filters?.maxPrice !== undefined) {
      conditions.push(lte(properties.price, filters.maxPrice));
    }
    if (filters?.minBedrooms !== undefined) {
      conditions.push(gte(properties.bedrooms, filters.minBedrooms));
    }
    if (filters?.minArea !== undefined) {
      conditions.push(gte(properties.area, filters.minArea));
    }
    if (filters?.status) {
      conditions.push(eq(properties.status, filters.status));
    }

    const query = db.select().from(properties);
    
    if (conditions.length > 0) {
      return await query.where(and(...conditions)).orderBy(desc(properties.createdAt));
    }
    
    return await query.orderBy(desc(properties.createdAt));
  }

  async getProperty(id: string): Promise<Property | undefined> {
    const [property] = await db
      .select()
      .from(properties)
      .where(eq(properties.id, id));
    return property;
  }

  async createProperty(propertyData: InsertProperty): Promise<Property> {
    const [property] = await db
      .insert(properties)
      .values(propertyData)
      .returning();
    return property;
  }

  async updateProperty(
    id: string,
    propertyData: Partial<Property>
  ): Promise<Property> {
    const [property] = await db
      .update(properties)
      .set({ ...propertyData, updatedAt: new Date() })
      .where(eq(properties.id, id))
      .returning();
    return property;
  }

  async deleteProperty(id: string): Promise<void> {
    const property = await this.getProperty(id);
    if (!property) {
      await db.delete(properties).where(eq(properties.id, id));
      return;
    }
    
    const deleteFilesSafely = async (fileUrls: string[], baseDir: string) => {
      const basePath = path.join(process.cwd(), 'attached_assets', baseDir);
      const deletePromises = fileUrls.map(async (fileUrl) => {
        try {
          if (!fileUrl.startsWith(`/attached_assets/${baseDir}/`)) {
            return;
          }
          
          const filename = path.basename(fileUrl);
          const filepath = path.join(basePath, filename);
          const normalizedPath = path.normalize(filepath);
          
          if (!normalizedPath.startsWith(basePath)) {
            console.error(`Path traversal attempt detected: ${fileUrl}`);
            return;
          }
          
          await fs.promises.unlink(normalizedPath);
        } catch (error: any) {
          if (error.code !== 'ENOENT') {
            console.error(`Failed to delete file: ${fileUrl}`, error);
          }
        }
      });
      
      return Promise.allSettled(deletePromises);
    };
    
    try {
      const deletionTasks = [];
      
      if (property.images && Array.isArray(property.images) && property.images.length > 0) {
        deletionTasks.push(deleteFilesSafely(property.images, 'property_images'));
      }
      
      if (property.videoUrl && property.videoUrl.startsWith('/attached_assets/property_videos/')) {
        deletionTasks.push(deleteFilesSafely([property.videoUrl], 'property_videos'));
      }
      
      await Promise.all(deletionTasks);
    } catch (error) {
      console.error(`Error deleting files for property ${id}:`, error);
    }
    
    await db.delete(properties).where(eq(properties.id, id));
  }

  async incrementPropertyViews(id: string): Promise<void> {
    await db
      .update(properties)
      .set({ views: sql`${properties.views} + 1` })
      .where(eq(properties.id, id));
  }

  async getMostViewedProperties(limit: number = 10): Promise<Property[]> {
    return await db
      .select()
      .from(properties)
      .orderBy(desc(properties.views))
      .limit(limit);
  }

  async getFeaturedProperties(): Promise<Property[]> {
    return await db
      .select()
      .from(properties)
      .where(eq(properties.featured, true))
      .orderBy(desc(properties.createdAt))
      .limit(9);
  }

  async getAdminUserByEmail(email: string): Promise<AdminUser | undefined> {
    const [adminUser] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, email));
    return adminUser;
  }

  async getAdminUserById(id: string): Promise<AdminUser | undefined> {
    const [adminUser] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.id, id));
    return adminUser;
  }

  async createAdminUser(adminUserData: InsertAdminUser): Promise<AdminUser> {
    const [adminUser] = await db
      .insert(adminUsers)
      .values(adminUserData)
      .returning();
    return adminUser;
  }

  async getAnalytics(startDate?: Date, endDate?: Date): Promise<AnalyticsData> {
    const now = new Date();
    const defaultStartDate = startDate || new Date(now.getFullYear(), now.getMonth() - 6, 1);
    const defaultEndDate = endDate || now;

    const filteredLeads = await db
      .select()
      .from(leads)
      .where(
        and(
          gte(leads.createdAt, defaultStartDate),
          lte(leads.createdAt, defaultEndDate)
        )
      );

    const filteredAppointments = await db
      .select()
      .from(appointments)
      .where(
        and(
          gte(appointments.createdAt, defaultStartDate),
          lte(appointments.createdAt, defaultEndDate)
        )
      );

    const allProperties = await db.select().from(properties);

    const totalLeads = filteredLeads.length;
    const newLeads = filteredLeads.filter(l => l.status === 'new').length;
    const convertedLeads = filteredLeads.filter(l => l.status === 'converted').length;
    const conversionRate = totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0;
    const totalAppointments = filteredAppointments.length;
    const completedAppointments = filteredAppointments.filter(a => a.status === 'completed').length;
    const totalProperties = allProperties.length;
    const totalViews = allProperties.reduce((sum, p) => sum + (p.views || 0), 0);

    const leadsBySourceMap: Record<string, number> = {};
    filteredLeads.forEach(lead => {
      leadsBySourceMap[lead.source] = (leadsBySourceMap[lead.source] || 0) + 1;
    });
    const leadsBySource = Object.entries(leadsBySourceMap).map(([source, count]) => ({
      source,
      count,
      percentage: totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0
    }));

    const leadsByStatusMap: Record<string, number> = {
      new: 0,
      contacted: 0,
      qualified: 0,
      converted: 0,
      lost: 0
    };
    filteredLeads.forEach(lead => {
      leadsByStatusMap[lead.status] = (leadsByStatusMap[lead.status] || 0) + 1;
    });
    const leadsByStatus = Object.entries(leadsByStatusMap).map(([status, count]) => ({
      status,
      count,
      percentage: totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0
    }));

    const leadsOverTimeMap: Record<string, number> = {};
    filteredLeads.forEach(lead => {
      const date = new Date(lead.createdAt!);
      const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      leadsOverTimeMap[dateKey] = (leadsOverTimeMap[dateKey] || 0) + 1;
    });
    const leadsOverTime = Object.entries(leadsOverTimeMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));

    const appointmentsOverTimeMap: Record<string, number> = {};
    filteredAppointments.forEach(appointment => {
      const date = new Date(appointment.createdAt!);
      const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      appointmentsOverTimeMap[dateKey] = (appointmentsOverTimeMap[dateKey] || 0) + 1;
    });
    const appointmentsOverTime = Object.entries(appointmentsOverTimeMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));

    const propertyLeadsMap: Record<string, number> = {};
    filteredLeads.forEach(lead => {
      if (lead.interestedPropertyId) {
        propertyLeadsMap[lead.interestedPropertyId] = (propertyLeadsMap[lead.interestedPropertyId] || 0) + 1;
      }
    });

    // Calculate property conversion rate
    const propertyConvertedLeads: Record<string, number> = {};
    filteredLeads.filter(l => l.status === 'converted').forEach(lead => {
      if (lead.interestedPropertyId) {
        propertyConvertedLeads[lead.interestedPropertyId] = (propertyConvertedLeads[lead.interestedPropertyId] || 0) + 1;
      }
    });

    const topProperties = allProperties
      .map(property => {
        const propLeads = propertyLeadsMap[property.id] || 0;
        const propConverted = propertyConvertedLeads[property.id] || 0;
        return {
          id: property.id,
          title: property.title,
          views: property.views || 0,
          leads: propLeads,
          conversionRate: propLeads > 0 ? Math.round((propConverted / propLeads) * 100) : 0
        };
      })
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);

    const funnelStages = [
      { stage: 'new', label: 'Novo', count: leadsByStatusMap.new },
      { stage: 'contacted', label: 'Contactado', count: leadsByStatusMap.contacted },
      { stage: 'qualified', label: 'Qualificado', count: leadsByStatusMap.qualified },
      { stage: 'converted', label: 'Convertido', count: leadsByStatusMap.converted }
    ];

    const conversionFunnel = funnelStages.map((stage, index) => {
      const percentage = totalLeads > 0 ? Math.round((stage.count / totalLeads) * 100) : 0;
      const dropoff = index > 0 
        ? funnelStages[index - 1].count - stage.count 
        : 0;
      return {
        ...stage,
        percentage,
        dropoff
      };
    });

    // Calculate leads over time by status (stacked chart data)
    const leadsOverTimeByStatusMap: Record<string, { new: number; contacted: number; qualified: number; converted: number; lost: number }> = {};
    filteredLeads.forEach(lead => {
      const date = new Date(lead.createdAt!);
      const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      if (!leadsOverTimeByStatusMap[dateKey]) {
        leadsOverTimeByStatusMap[dateKey] = { new: 0, contacted: 0, qualified: 0, converted: 0, lost: 0 };
      }
      const status = lead.status as keyof typeof leadsOverTimeByStatusMap[string];
      if (leadsOverTimeByStatusMap[dateKey][status] !== undefined) {
        leadsOverTimeByStatusMap[dateKey][status]++;
      }
    });
    const leadsOverTimeByStatus = Object.entries(leadsOverTimeByStatusMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, statuses]) => ({ date, ...statuses }));

    // Calculate trends (compare to previous period)
    const periodLength = defaultEndDate.getTime() - defaultStartDate.getTime();
    const previousStartDate = new Date(defaultStartDate.getTime() - periodLength);
    const previousEndDate = defaultStartDate;

    const previousLeads = await db
      .select()
      .from(leads)
      .where(
        and(
          gte(leads.createdAt, previousStartDate),
          lt(leads.createdAt, previousEndDate)
        )
      );
    
    const previousAppointments = await db
      .select()
      .from(appointments)
      .where(
        and(
          gte(appointments.createdAt, previousStartDate),
          lt(appointments.createdAt, previousEndDate)
        )
      );

    const prevTotalLeads = previousLeads.length;
    const prevConvertedLeads = previousLeads.filter(l => l.status === 'converted').length;
    const prevConversionRate = prevTotalLeads > 0 ? Math.round((prevConvertedLeads / prevTotalLeads) * 100) : 0;
    const prevTotalAppointments = previousAppointments.length;

    const leadsChange = prevTotalLeads > 0 
      ? Math.round(((totalLeads - prevTotalLeads) / prevTotalLeads) * 100) 
      : (totalLeads > 0 ? 100 : 0);
    const appointmentsChange = prevTotalAppointments > 0 
      ? Math.round(((totalAppointments - prevTotalAppointments) / prevTotalAppointments) * 100) 
      : (totalAppointments > 0 ? 100 : 0);
    const conversionChange = prevConversionRate > 0 
      ? conversionRate - prevConversionRate 
      : conversionRate;

    // Calculate monthly comparison
    const monthlyComparisonMap: Record<string, { leads: number; appointments: number; conversions: number }> = {};
    filteredLeads.forEach(lead => {
      const date = new Date(lead.createdAt!);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyComparisonMap[monthKey]) {
        monthlyComparisonMap[monthKey] = { leads: 0, appointments: 0, conversions: 0 };
      }
      monthlyComparisonMap[monthKey].leads++;
      if (lead.status === 'converted') {
        monthlyComparisonMap[monthKey].conversions++;
      }
    });
    filteredAppointments.forEach(appointment => {
      const date = new Date(appointment.createdAt!);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyComparisonMap[monthKey]) {
        monthlyComparisonMap[monthKey] = { leads: 0, appointments: 0, conversions: 0 };
      }
      monthlyComparisonMap[monthKey].appointments++;
    });
    const monthlyComparison = Object.entries(monthlyComparisonMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({ month, ...data }));

    // Performance metrics
    const appointmentCompletionRate = totalAppointments > 0 
      ? Math.round((completedAppointments / totalAppointments) * 100) 
      : 0;
    
    const qualifiedLeads = filteredLeads.filter(l => ['qualified', 'converted'].includes(l.status)).length;
    const leadQualityScore = totalLeads > 0 
      ? Math.round((qualifiedLeads / totalLeads) * 100) 
      : 0;

    return {
      overview: {
        totalLeads,
        newLeads,
        convertedLeads,
        conversionRate,
        totalAppointments,
        completedAppointments,
        totalProperties,
        totalViews
      },
      trends: {
        leadsChange,
        appointmentsChange,
        conversionChange,
        viewsChange: 0 // Would need historical view data
      },
      performance: {
        avgConversionDays: 7, // Placeholder - would need timestamp tracking
        avgResponseTime: 24, // Placeholder - would need response tracking
        leadQualityScore,
        appointmentCompletionRate
      },
      leadsBySource,
      leadsByStatus,
      leadsOverTime,
      leadsOverTimeByStatus,
      appointmentsOverTime,
      topProperties,
      conversionFunnel,
      monthlyComparison
    };
  }

  async getAllAiTips(): Promise<AiTip[]> {
    return await db.select().from(aiTips).orderBy(desc(aiTips.createdAt));
  }

  async createAiTip(tip: InsertAiTip): Promise<AiTip> {
    const [newTip] = await db.insert(aiTips).values(tip).returning();
    return newTip;
  }

  async getAllAiChats(userId?: string): Promise<AiChat[]> {
    if (userId) {
      return await db.select().from(aiChats).where(eq(aiChats.userId, userId)).orderBy(desc(aiChats.createdAt));
    }
    return await db.select().from(aiChats).orderBy(desc(aiChats.createdAt));
  }

  async createAiChat(chat: InsertAiChat): Promise<AiChat> {
    const [newChat] = await db.insert(aiChats).values(chat).returning();
    return newChat;
  }

  // 🏆 LEILÕES
  async createBid(bid: InsertBid): Promise<Bid> {
    const [newBid] = await db.insert(bids).values(bid).returning();
    return newBid;
  }

  async getAllBids(): Promise<Bid[]> {
    return await db.select().from(bids).orderBy(desc(bids.createdAt));
  }

  async getBidsByProperty(propertyId: string): Promise<Bid[]> {
    return await db
      .select()
      .from(bids)
      .where(eq(bids.propertyId, propertyId))
      .orderBy(desc(bids.bidAmount));
  }

  async getAuctions(): Promise<Property[]> {
    return await db
      .select()
      .from(properties)
      .where(eq(properties.isAuction, true))
      .orderBy(desc(properties.createdAt));
  }

  // ============================================================
  // MATCH IMOBILIÁRIO - Buyers CRUD
  // ============================================================

  async getAllBuyers(): Promise<Buyer[]> {
    return await db.select().from(buyers).orderBy(desc(buyers.createdAt));
  }

  async getBuyer(id: string): Promise<Buyer | undefined> {
    const [buyer] = await db.select().from(buyers).where(eq(buyers.id, id));
    return buyer;
  }

  async createBuyer(buyer: InsertBuyer): Promise<Buyer> {
    const [newBuyer] = await db.insert(buyers).values(buyer).returning();
    return newBuyer;
  }

  async updateBuyer(id: string, buyer: Partial<Buyer>): Promise<Buyer> {
    const [updated] = await db
      .update(buyers)
      .set({ ...buyer, updatedAt: new Date() })
      .where(eq(buyers.id, id))
      .returning();
    return updated;
  }

  async deleteBuyer(id: string): Promise<void> {
    await db.delete(buyers).where(eq(buyers.id, id));
  }

  // ============================================================
  // MATCH IMOBILIÁRIO - Matches CRUD
  // ============================================================

  async getAllMatches(): Promise<Match[]> {
    return await db.select().from(matches).orderBy(desc(matches.createdAt));
  }

  async getMatchesByBuyer(buyerId: string): Promise<Match[]> {
    return await db
      .select()
      .from(matches)
      .where(eq(matches.buyerId, buyerId))
      .orderBy(desc(matches.score));
  }

  async getMatchesByProperty(propertyId: string): Promise<Match[]> {
    return await db
      .select()
      .from(matches)
      .where(eq(matches.propertyId, propertyId))
      .orderBy(desc(matches.score));
  }

  async createMatch(match: InsertMatch): Promise<Match> {
    const [newMatch] = await db.insert(matches).values(match).returning();
    return newMatch;
  }

  async updateMatch(id: string, match: Partial<Match>): Promise<Match> {
    const [updated] = await db
      .update(matches)
      .set(match)
      .where(eq(matches.id, id))
      .returning();
    return updated;
  }

  async getCommunityListings(type?: string): Promise<CommunityListing[]> {
    if (type) {
      return await db
        .select()
        .from(communityListings)
        .where(and(eq(communityListings.type, type), eq(communityListings.status, "active")))
        .orderBy(desc(communityListings.createdAt));
    }
    return await db
      .select()
      .from(communityListings)
      .where(eq(communityListings.status, "active"))
      .orderBy(desc(communityListings.createdAt));
  }

  async createCommunityListing(listing: InsertCommunityListing): Promise<CommunityListing> {
    const [created] = await db.insert(communityListings).values(listing).returning();
    return created;
  }

  async getAllBlogPosts(category?: string): Promise<BlogPost[]> {
    if (category) {
      return await db
        .select()
        .from(blogPosts)
        .where(and(eq(blogPosts.category, category), eq(blogPosts.published, true)))
        .orderBy(desc(blogPosts.createdAt));
    }
    return await db
      .select()
      .from(blogPosts)
      .where(eq(blogPosts.published, true))
      .orderBy(desc(blogPosts.createdAt));
  }

  async getBlogPost(id: string): Promise<BlogPost | undefined> {
    const [post] = await db.select().from(blogPosts).where(eq(blogPosts.id, id));
    return post;
  }

  async createBlogPost(post: InsertBlogPost): Promise<BlogPost> {
    const [created] = await db.insert(blogPosts).values(post).returning();
    return created;
  }

  async updateBlogPostImage(id: string, imageUrl: string): Promise<BlogPost | undefined> {
    const [updated] = await db
      .update(blogPosts)
      .set({ imageUrl })
      .where(eq(blogPosts.id, id))
      .returning();
    return updated;
  }

  async getLatestBlogPostByCategory(category: string): Promise<BlogPost | undefined> {
    const [post] = await db
      .select()
      .from(blogPosts)
      .where(eq(blogPosts.category, category))
      .orderBy(desc(blogPosts.createdAt))
      .limit(1);
    return post;
  }

  async getCaiqueConversationByPhone(phone: string): Promise<CaiqueConversation | undefined> {
    const [conv] = await db.select().from(caiqueConversations).where(eq(caiqueConversations.phone, phone));
    return conv;
  }

  async getAllCaiqueConversations(): Promise<CaiqueConversation[]> {
    return db.select().from(caiqueConversations).orderBy(desc(caiqueConversations.lastActivity));
  }

  async upsertCaiqueConversation(data: InsertCaiqueConversation): Promise<CaiqueConversation> {
    const existing = await this.getCaiqueConversationByPhone(data.phone);
    if (existing) {
      const [updated] = await db
        .update(caiqueConversations)
        .set({
          senderName: data.senderName || existing.senderName,
          leadId: data.leadId || existing.leadId,
          messagesCount: (existing.messagesCount || 0) + 1,
          lastActivity: new Date(),
        })
        .where(eq(caiqueConversations.id, existing.id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(caiqueConversations).values({
      ...data,
      messagesCount: 1,
    }).returning();
    return created;
  }

  async getCaiqueMessages(conversationId: string, limit: number = 20): Promise<CaiqueMessage[]> {
    return db
      .select()
      .from(caiqueMessages)
      .where(eq(caiqueMessages.conversationId, conversationId))
      .orderBy(desc(caiqueMessages.timestamp))
      .limit(limit);
  }

  async getAllCaiqueMessages(): Promise<CaiqueMessage[]> {
    return db
      .select()
      .from(caiqueMessages)
      .orderBy(desc(caiqueMessages.timestamp));
  }

  async createCaiqueMessage(msg: InsertCaiqueMessage): Promise<CaiqueMessage> {
    const [created] = await db.insert(caiqueMessages).values(msg).returning();
    return created;
  }

  async getPropertyNotifications(propertyId?: string): Promise<PropertyNotification[]> {
    if (propertyId) {
      return db.select().from(propertyNotifications)
        .where(eq(propertyNotifications.propertyId, propertyId))
        .orderBy(desc(propertyNotifications.createdAt));
    }
    return db.select().from(propertyNotifications).orderBy(desc(propertyNotifications.createdAt));
  }

  async getPendingNotifications(): Promise<PropertyNotification[]> {
    return db.select().from(propertyNotifications)
      .where(eq(propertyNotifications.status, "pending"))
      .orderBy(desc(propertyNotifications.createdAt));
  }

  async createPropertyNotification(notif: InsertPropertyNotification): Promise<PropertyNotification> {
    const [created] = await db.insert(propertyNotifications).values(notif).returning();
    return created;
  }

  async updatePropertyNotificationStatus(id: string, status: string): Promise<void> {
    await db.update(propertyNotifications)
      .set({ status, sentAt: status === "sent" ? new Date() : undefined })
      .where(eq(propertyNotifications.id, id));
  }

  // ---- FRANCHISES ----
  async getAllFranchises(): Promise<Franchise[]> {
    return db.select().from(franchises).orderBy(desc(franchises.isHeadquarters), franchises.name);
  }

  async getFranchise(id: string): Promise<Franchise | undefined> {
    const [f] = await db.select().from(franchises).where(eq(franchises.id, id));
    return f;
  }

  async getFranchiseBySlug(slug: string): Promise<Franchise | undefined> {
    const [f] = await db.select().from(franchises).where(eq(franchises.slug, slug));
    return f;
  }

  async createFranchise(franchise: InsertFranchise): Promise<Franchise> {
    const [created] = await db.insert(franchises).values(franchise).returning();
    return created;
  }

  async updateFranchise(id: string, data: Partial<Franchise>): Promise<Franchise> {
    const [updated] = await db.update(franchises).set(data).where(eq(franchises.id, id)).returning();
    return updated;
  }

  async deleteFranchise(id: string): Promise<void> {
    await db.delete(franchises).where(eq(franchises.id, id));
  }

  async getPropertiesByFranchise(franchiseId: string): Promise<Property[]> {
    return db.select().from(properties)
      .where(eq(properties.franchiseId, franchiseId))
      .orderBy(desc(properties.createdAt));
  }

  // ---- SAVED SEARCHES ----
  async getSavedSearches(): Promise<SavedSearch[]> {
    return db.select().from(savedSearches).orderBy(desc(savedSearches.createdAt));
  }

  async getSavedSearch(id: string): Promise<SavedSearch | undefined> {
    const [s] = await db.select().from(savedSearches).where(eq(savedSearches.id, id));
    return s;
  }

  async createSavedSearch(search: InsertSavedSearch): Promise<SavedSearch> {
    const [created] = await db.insert(savedSearches).values(search).returning();
    return created;
  }

  async deleteSavedSearch(id: string): Promise<void> {
    await db.delete(savedSearches).where(eq(savedSearches.id, id));
  }

  async updateSavedSearch(id: string, data: Partial<SavedSearch>): Promise<SavedSearch> {
    const [updated] = await db.update(savedSearches).set(data).where(eq(savedSearches.id, id)).returning();
    return updated;
  }

  // ---- CONVERSION EVENTS ----
  async createConversionEvent(event: InsertConversionEvent): Promise<ConversionEvent> {
    const [created] = await db.insert(conversionEvents).values(event).returning();
    return created;
  }

  async getConversionEvents(startDate?: Date, endDate?: Date): Promise<ConversionEvent[]> {
    const conditions = [];
    if (startDate) conditions.push(gte(conversionEvents.createdAt, startDate));
    if (endDate) conditions.push(lte(conversionEvents.createdAt, endDate));
    return db.select().from(conversionEvents)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(conversionEvents.createdAt));
  }

  async getConversionFunnel(days: number = 30): Promise<ConversionFunnelData> {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const events = await db.select().from(conversionEvents)
      .where(gte(conversionEvents.createdAt, since));

    const visits = events.filter(e => e.eventType === "page_view").length;
    const propertyViews = events.filter(e => e.eventType === "property_view").length;
    const whatsappClicks = events.filter(e => e.eventType === "whatsapp_click").length;
    const leadCreated = events.filter(e => e.eventType === "lead_created").length;
    const appointmentBooked = events.filter(e => e.eventType === "appointment_booked").length;
    const saleCompleted = events.filter(e => e.eventType === "sale_completed").length;

    const total = Math.max(visits, 1);
    const steps = [
      { step: "page_view", label: "Visitas ao Site", count: visits, percentage: 100, dropoff: 0 },
      { step: "property_view", label: "Visualizou Imóvel", count: propertyViews, percentage: Math.round((propertyViews / total) * 100), dropoff: Math.round(((visits - propertyViews) / Math.max(visits, 1)) * 100) },
      { step: "whatsapp_click", label: "Clicou WhatsApp", count: whatsappClicks, percentage: Math.round((whatsappClicks / total) * 100), dropoff: Math.round(((propertyViews - whatsappClicks) / Math.max(propertyViews, 1)) * 100) },
      { step: "lead_created", label: "Lead Criado", count: leadCreated, percentage: Math.round((leadCreated / total) * 100), dropoff: Math.round(((whatsappClicks - leadCreated) / Math.max(whatsappClicks, 1)) * 100) },
      { step: "appointment_booked", label: "Visita Agendada", count: appointmentBooked, percentage: Math.round((appointmentBooked / total) * 100), dropoff: Math.round(((leadCreated - appointmentBooked) / Math.max(leadCreated, 1)) * 100) },
      { step: "sale_completed", label: "Venda Concluída", count: saleCompleted, percentage: Math.round((saleCompleted / total) * 100), dropoff: Math.round(((appointmentBooked - saleCompleted) / Math.max(appointmentBooked, 1)) * 100) },
    ];

    const dailyMap = new Map<string, { visits: number; clicks: number; leads: number; appointments: number }>();
    for (const e of events) {
      const d = e.createdAt ? new Date(e.createdAt).toISOString().split("T")[0] : "";
      if (!d) continue;
      if (!dailyMap.has(d)) dailyMap.set(d, { visits: 0, clicks: 0, leads: 0, appointments: 0 });
      const entry = dailyMap.get(d)!;
      if (e.eventType === "page_view" || e.eventType === "property_view") entry.visits++;
      if (e.eventType === "whatsapp_click") entry.clicks++;
      if (e.eventType === "lead_created") entry.leads++;
      if (e.eventType === "appointment_booked") entry.appointments++;
    }

    return {
      steps,
      totalVisits: visits,
      totalWhatsappClicks: whatsappClicks,
      totalLeads: leadCreated,
      totalAppointments: appointmentBooked,
      totalSales: saleCompleted,
      conversionRate: visits > 0 ? Math.round((saleCompleted / visits) * 10000) / 100 : 0,
      dailyEvents: Array.from(dailyMap.entries()).map(([date, d]) => ({ date, ...d })).sort((a, b) => a.date.localeCompare(b.date)),
    };
  }

  // ---- FOLLOW-UP ACTIONS ----
  async getFollowUpActions(status?: string): Promise<FollowUpAction[]> {
    if (status) {
      return db.select().from(followUpActions)
        .where(eq(followUpActions.status, status))
        .orderBy(desc(followUpActions.createdAt));
    }
    return db.select().from(followUpActions).orderBy(desc(followUpActions.createdAt));
  }

  async createFollowUpAction(action: InsertFollowUpAction): Promise<FollowUpAction> {
    const [created] = await db.insert(followUpActions).values(action).returning();
    return created;
  }

  async updateFollowUpAction(id: string, data: Partial<FollowUpAction>): Promise<FollowUpAction | undefined> {
    const [updated] = await db.update(followUpActions).set(data).where(eq(followUpActions.id, id)).returning();
    return updated;
  }

  async getColdLeads(hoursInactive: number): Promise<Lead[]> {
    const cutoff = new Date(Date.now() - hoursInactive * 60 * 60 * 1000);
    return db.select().from(leads)
      .where(and(
        eq(leads.status, "new"),
        lt(leads.createdAt, cutoff)
      ))
      .orderBy(leads.createdAt);
  }
}

export const storage = new DatabaseStorage();
