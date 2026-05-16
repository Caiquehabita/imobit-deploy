import { sql } from "drizzle-orm";
import {
  pgTable,
  varchar,
  text,
  timestamp,
  jsonb,
  index,
  integer,
  boolean,
  real,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role").notNull().default("consultant"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const adminUsers = pgTable("admin_users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique().notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ============================================================
// FRANCHISES (Rede Imobit - Franquias Digitais)
// ============================================================
export const franchises = pgTable("franchises", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: varchar("slug").notNull().unique(),
  country: varchar("country").notNull(),
  currency: varchar("currency").notNull().default("EUR"),
  currencySymbol: varchar("currency_symbol").notNull().default("€"),
  countryCode: varchar("country_code").notNull().default("PT"),
  phone: varchar("phone"),
  zones: jsonb("zones").default("[]"),
  taxLabel: varchar("tax_label").notNull().default("IMT"),
  taxRate: real("tax_rate").notNull().default(0.06),
  exchangeRateToEur: real("exchange_rate_to_eur").notNull().default(1.0),
  franchiseeEmail: varchar("franchisee_email"),
  monthlyFee: integer("monthly_fee").notNull().default(0),
  commissionRate: real("commission_rate").notNull().default(0.05),
  brandColor: varchar("brand_color").notNull().default("#16a34a"),
  active: boolean("active").notNull().default(true),
  isHeadquarters: boolean("is_headquarters").notNull().default(false),
  loginPasswordHash: varchar("login_password_hash"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertFranchiseSchema = createInsertSchema(franchises).omit({
  id: true,
  createdAt: true,
});
export type InsertFranchise = z.infer<typeof insertFranchiseSchema>;
export type Franchise = typeof franchises.$inferSelect;

// ============================================================
// PROPERTIES
// ============================================================
export const properties = pgTable("properties", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  price: integer("price").notNull(),
  rentalPrice: integer("rental_price"),
  rating: integer("rating").default(0),
  location: text("location").notNull(),
  address: text("address"),
  city: varchar("city").notNull(),
  state: varchar("state"),
  zipCode: varchar("zip_code"),
  bedrooms: integer("bedrooms").notNull().default(0),
  bathrooms: integer("bathrooms").notNull().default(0),
  area: integer("area").notNull(),
  type: varchar("type").notNull().default("sale"),
  propertyType: varchar("property_type").notNull().default("apartment"),
  status: varchar("status").notNull().default("available"),
  images: jsonb("images").notNull().default("[]"),
  videoUrl: text("video_url"),
  features: jsonb("features").default("[]"),
  views: integer("views").notNull().default(0),
  featured: boolean("featured").notNull().default(false),
  isAuction: boolean("is_auction").notNull().default(false),
  auctionStartPrice: integer("auction_start_price"),
  auctionBasePrice: integer("auction_base_price"),
  auctionMinimumPrice: integer("auction_minimum_price"),
  auctionCurrentBid: integer("auction_current_bid"),
  auctionEndDate: timestamp("auction_end_date"),
  // Source tracking for imported properties
  sourceUrl: text("source_url"),
  sourceName: varchar("source_name"), // e.g., "idealista", "imovirtual"
  originalImages: jsonb("original_images").default("[]"), // original source images
  franchiseId: varchar("franchise_id").references(() => franchises.id, { onDelete: "set null" }),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const bids = pgTable("bids", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  propertyId: varchar("property_id")
    .notNull()
    .references(() => properties.id, { onDelete: "cascade" }),
  phone: varchar("phone").notNull(),
  name: text("name"),
  bidAmount: integer("bid_amount").notNull(),
  status: varchar("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const leads = pgTable("leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: varchar("email"),
  phone: varchar("phone").notNull(),
  propertyInterest: text("property_interest"),
  interestedPropertyId: varchar("interested_property_id").references(() => properties.id),
  source: varchar("source").notNull().default("website"),
  status: varchar("status").notNull().default("new"),
  assignedTo: varchar("assigned_to").references(() => users.id),
  notes: text("notes"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const appointments = pgTable("appointments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leadId: varchar("lead_id")
    .notNull()
    .references(() => leads.id, { onDelete: "cascade" }),
  propertyId: varchar("property_id").references(() => properties.id),
  consultantId: varchar("consultant_id").references(() => users.id),
  scheduledAt: timestamp("scheduled_at").notNull(),
  duration: integer("duration").notNull().default(60),
  propertyAddress: text("property_address"),
  status: varchar("status").notNull().default("scheduled"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leadId: varchar("lead_id")
    .notNull()
    .references(() => leads.id, { onDelete: "cascade" }),
  senderId: varchar("sender_id"),
  senderType: varchar("sender_type").notNull(),
  content: text("content").notNull(),
  isRead: varchar("is_read").notNull().default("false"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  isRead: varchar("is_read").notNull().default("false"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const aiTips = pgTable("ai_tips", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: varchar("category").notNull(),
  priority: integer("priority").notNull().default(1),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const aiChats = pgTable("ai_chats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  userMessage: text("user_message").notNull(),
  aiResponse: text("ai_response").notNull(),
  topic: varchar("topic").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// ============================================================
// MATCH IMOBILIÁRIO - Buyers (Compradores)
// ============================================================
export const buyers = pgTable("buyers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: varchar("email"),
  phone: varchar("phone").notNull(),
  propertyType: varchar("property_type"), // apartment, house, condo, land, commercial
  location: text("location"), // preferred location/city
  priceMin: integer("price_min"),
  priceMax: integer("price_max"),
  bedroomsMin: integer("bedrooms_min"),
  bathroomsMin: integer("bathrooms_min"),
  areaMin: integer("area_min"),
  features: jsonb("features").default("[]"), // desired features array
  notes: text("notes"),
  status: varchar("status").notNull().default("active"), // active, inactive, converted
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ============================================================
// MATCH IMOBILIÁRIO - Matches (Correspondências)
// ============================================================
export const matches = pgTable("matches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  buyerId: varchar("buyer_id")
    .notNull()
    .references(() => buyers.id, { onDelete: "cascade" }),
  propertyId: varchar("property_id")
    .notNull()
    .references(() => properties.id, { onDelete: "cascade" }),
  score: integer("score").notNull().default(0), // match score 0-100
  status: varchar("status").notNull().default("new"), // new, sent, viewed, interested, rejected
  sentVia: varchar("sent_via"), // whatsapp, email, both
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

export const insertPropertySchema = createInsertSchema(properties).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  views: true,
});

export type InsertProperty = z.infer<typeof insertPropertySchema>;
export type Property = typeof properties.$inferSelect;

export const insertBidSchema = createInsertSchema(bids).omit({
  id: true,
  createdAt: true,
});

export type InsertBid = z.infer<typeof insertBidSchema>;
export type Bid = typeof bids.$inferSelect;

export const insertLeadSchema = createInsertSchema(leads).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertLead = z.infer<typeof insertLeadSchema>;
export type Lead = typeof leads.$inferSelect;

export const insertAppointmentSchema = createInsertSchema(appointments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type Appointment = typeof appointments.$inferSelect;

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

export const insertAdminUserSchema = createInsertSchema(adminUsers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAdminUser = z.infer<typeof insertAdminUserSchema>;
export type AdminUser = typeof adminUsers.$inferSelect;

export type AiTip = typeof aiTips.$inferSelect;
export type AiChat = typeof aiChats.$inferSelect;

export const insertAiTipSchema = createInsertSchema(aiTips).omit({
  id: true,
  createdAt: true,
});

export const insertAiChatSchema = createInsertSchema(aiChats).omit({
  id: true,
  createdAt: true,
});

export type InsertAiTip = z.infer<typeof insertAiTipSchema>;
export type InsertAiChat = z.infer<typeof insertAiChatSchema>;

// ============================================================
// COMMUNITY LISTINGS (Central de Procura e Venda)
// ============================================================
export const communityListings = pgTable("community_listings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: varchar("type").notNull().default("procuro"),
  name: text("name").notNull(),
  phone: varchar("phone").notNull(),
  location: text("location"),
  propertyType: varchar("property_type"),
  budget: varchar("budget"),
  message: text("message"),
  status: varchar("status").notNull().default("active"),
  matchedPropertyIds: jsonb("matched_property_ids").default("[]"),
  isAutoPost: boolean("is_auto_post").notNull().default(false),
  sourcePropertyId: varchar("source_property_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCommunityListingSchema = createInsertSchema(communityListings).omit({
  id: true,
  createdAt: true,
});

export type InsertCommunityListing = z.infer<typeof insertCommunityListingSchema>;
export type CommunityListing = typeof communityListings.$inferSelect;

// ============================================================
// BLOG POSTS (Pulso Imobiliário & Radar do Mercado)
// ============================================================
export const blogPosts = pgTable("blog_posts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  content: text("content").notNull(),
  category: varchar("category").notNull().default("pulso"),
  imageUrl: text("image_url"),
  tags: jsonb("tags").default("[]"),
  published: boolean("published").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBlogPostSchema = createInsertSchema(blogPosts).omit({
  id: true,
  createdAt: true,
});

export type InsertBlogPost = z.infer<typeof insertBlogPostSchema>;
export type BlogPost = typeof blogPosts.$inferSelect;

// ============================================================
// MATCH IMOBILIÁRIO - Types and Schemas
// ============================================================
export const insertBuyerSchema = createInsertSchema(buyers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertBuyer = z.infer<typeof insertBuyerSchema>;
export type Buyer = typeof buyers.$inferSelect;

export const insertMatchSchema = createInsertSchema(matches).omit({
  id: true,
  createdAt: true,
});

export type InsertMatch = z.infer<typeof insertMatchSchema>;
export type Match = typeof matches.$inferSelect;

// ============================================================
// CAIQUE CONVERSATIONS (Persistent WhatsApp chat history)
// ============================================================
export const caiqueConversations = pgTable("caique_conversations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  phone: varchar("phone").notNull().unique(),
  senderName: text("sender_name"),
  leadId: varchar("lead_id"),
  messagesCount: integer("messages_count").notNull().default(0),
  lastActivity: timestamp("last_activity").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const caiqueMessages = pgTable("caique_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: varchar("conversation_id").notNull().references(() => caiqueConversations.id, { onDelete: "cascade" }),
  role: varchar("role").notNull(),
  content: text("content").notNull(),
  intent: varchar("intent"),
  timestamp: timestamp("timestamp").defaultNow(),
});

export const insertCaiqueConversationSchema = createInsertSchema(caiqueConversations).omit({
  id: true,
  createdAt: true,
});
export type InsertCaiqueConversation = z.infer<typeof insertCaiqueConversationSchema>;
export type CaiqueConversation = typeof caiqueConversations.$inferSelect;

export const insertCaiqueMessageSchema = createInsertSchema(caiqueMessages).omit({
  id: true,
  timestamp: true,
});
export type InsertCaiqueMessage = z.infer<typeof insertCaiqueMessageSchema>;
export type CaiqueMessage = typeof caiqueMessages.$inferSelect;

// ============================================================
// PROPERTY NOTIFICATIONS (Auto-notify leads of new properties)
// ============================================================
export const propertyNotifications = pgTable("property_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  propertyId: varchar("property_id").references(() => properties.id, { onDelete: "cascade" }),
  buyerId: varchar("buyer_id").references(() => buyers.id, { onDelete: "set null" }),
  leadId: varchar("lead_id").references(() => leads.id, { onDelete: "set null" }),
  phone: varchar("phone").notNull(),
  name: text("name"),
  message: text("message").notNull(),
  waLink: text("wa_link").notNull(),
  matchScore: integer("match_score"),
  status: varchar("status").notNull().default("pending"),
  sentAt: timestamp("sent_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPropertyNotificationSchema = createInsertSchema(propertyNotifications).omit({
  id: true,
  createdAt: true,
});
export type InsertPropertyNotification = z.infer<typeof insertPropertyNotificationSchema>;
export type PropertyNotification = typeof propertyNotifications.$inferSelect;

// ============================================================
// EDITORIAL CALENDAR (Calendario Editorial - 30 dias)
// ============================================================
export const editorialPosts = pgTable("editorial_posts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dayNumber: integer("day_number").notNull(),
  postDate: varchar("post_date").notNull(),
  dayOfWeek: varchar("day_of_week"),
  pilar: varchar("pilar"),
  format: varchar("format"),
  title: text("title").notNull(),
  copyText: text("copy_text").notNull(),
  hashtags: text("hashtags"),
  visualNotes: text("visual_notes"),
  postingTime: varchar("posting_time"),
  status: varchar("status").notNull().default("pending"),
  facebookPostId: varchar("facebook_post_id"),
  imageUrl: text("image_url"),
  postedAt: timestamp("posted_at"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEditorialPostSchema = createInsertSchema(editorialPosts).omit({
  id: true,
  createdAt: true,
});
export type InsertEditorialPost = z.infer<typeof insertEditorialPostSchema>;
export type EditorialPost = typeof editorialPosts.$inferSelect;

// ============================================================
// SAVED SEARCHES (Pesquisas Guardadas com Alertas)
// ============================================================
export const savedSearches = pgTable("saved_searches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name"),
  phone: varchar("phone").notNull(),
  email: varchar("email"),
  zone: varchar("zone"),
  propertyType: varchar("property_type"),
  typology: varchar("typology"),
  priceMin: integer("price_min"),
  priceMax: integer("price_max"),
  areaMin: integer("area_min"),
  active: boolean("active").notNull().default(true),
  lastNotified: timestamp("last_notified"),
  matchCount: integer("match_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSavedSearchSchema = createInsertSchema(savedSearches).omit({
  id: true,
  createdAt: true,
  matchCount: true,
  lastNotified: true,
});
export type InsertSavedSearch = z.infer<typeof insertSavedSearchSchema>;
export type SavedSearch = typeof savedSearches.$inferSelect;

// ============================================================
// CONVERSION EVENTS (Funil de Conversão)
// ============================================================
export const conversionEvents = pgTable("conversion_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  eventType: varchar("event_type").notNull(),
  propertyId: varchar("property_id").references(() => properties.id, { onDelete: "set null" }),
  leadId: varchar("lead_id").references(() => leads.id, { onDelete: "set null" }),
  sessionId: varchar("session_id"),
  phone: varchar("phone"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertConversionEventSchema = createInsertSchema(conversionEvents).omit({
  id: true,
  createdAt: true,
});
export type InsertConversionEvent = z.infer<typeof insertConversionEventSchema>;
export type ConversionEvent = typeof conversionEvents.$inferSelect;

// ============================================================
// FOLLOW-UP ACTIONS (Follow-up Automático)
// ============================================================
export const followUpActions = pgTable("follow_up_actions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  leadId: varchar("lead_id").notNull().references(() => leads.id, { onDelete: "cascade" }),
  type: varchar("type").notNull(),
  message: text("message").notNull(),
  waLink: text("wa_link"),
  status: varchar("status").notNull().default("pending"),
  scheduledFor: timestamp("scheduled_for"),
  executedAt: timestamp("executed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertFollowUpActionSchema = createInsertSchema(followUpActions).omit({
  id: true,
  createdAt: true,
  executedAt: true,
});
export type InsertFollowUpAction = z.infer<typeof insertFollowUpActionSchema>;
export type FollowUpAction = typeof followUpActions.$inferSelect;

// ============================================================
// CHATFUEL LEADS (Integração Chatfuel Bot)
// ============================================================
export const chatfuelLeads = pgTable("chatfuel_leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  phone: varchar("phone"),
  email: varchar("email"),
  city: varchar("city"),
  propertyType: varchar("property_type"),
  bedrooms: integer("bedrooms"),
  minPrice: integer("min_price"),
  maxPrice: integer("max_price"),
  purpose: varchar("purpose").default("comprar"),
  messengerUserId: varchar("messenger_user_id"),
  lastSentAt: timestamp("last_sent_at"),
  sentPropertyIds: jsonb("sent_property_ids").default("[]"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertChatfuelLeadSchema = createInsertSchema(chatfuelLeads).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertChatfuelLead = z.infer<typeof insertChatfuelLeadSchema>;
export type ChatfuelLead = typeof chatfuelLeads.$inferSelect;
