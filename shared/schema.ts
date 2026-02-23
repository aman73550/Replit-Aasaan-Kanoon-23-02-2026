import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, doublePrecision, index, uniqueIndex, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  displayName: text("display_name"),
  email: text("email"),
  phone: text("phone"),
  city: text("city"),
  role: text("role").notNull().default("customer"),
  lockedCredits: integer("locked_credits").notNull().default(20),
  withdrawableBalance: integer("withdrawable_balance").notNull().default(0),
  referralCode: text("referral_code"),
  referredBy: text("referred_by"),
  isAdvocate: boolean("is_advocate").notNull().default(false),
  isDeedWriter: boolean("is_deed_writer").notNull().default(false),
  deedWriterLicenseNumber: text("deed_writer_license_number"),
  deedWriterCertificateUrl: text("deed_writer_certificate_url"),
  deedWriterVerified: boolean("deed_writer_verified").notNull().default(false),
  barCouncilId: text("bar_council_id"),
  barCouncilAuditStatus: text("bar_council_audit_status").default("none"),
  barCouncilExtractedData: text("bar_council_extracted_data"),
  bciPhotoUrl: text("bci_photo_url"),
  profilePhotoUrl: text("profile_photo_url"),
  practiceLevel: text("practice_level"),
  practiceState: text("practice_state"),
  practiceDistrict: text("practice_district"),
  practiceTehsil: text("practice_tehsil"),
  practiceAreas: text("practice_areas"),
  ktsScore: integer("kts_score").notNull().default(0),
  ktsMonthlyScore: integer("kts_monthly_score").notNull().default(0),
  advocateId: text("advocate_id"),
  isSuperAdmin: boolean("is_super_admin").notNull().default(false),
  isBlacklisted: boolean("is_blacklisted").notNull().default(false),
  isShadowBanned: boolean("is_shadow_banned").notNull().default(false),
  consecutiveIgnores: integer("consecutive_ignores").notNull().default(0),
  isOnline: boolean("is_online").notNull().default(false),
  leadFreezeUntil: timestamp("lead_freeze_until"),
  lastActiveAt: timestamp("last_active_at"),
  accountValidUntil: timestamp("account_valid_until"),
  lastLoginAt: timestamp("last_login_at"),
  lastLoginKtsDate: text("last_login_kts_date"),
  firstName: text("first_name"),
  fatherName: text("father_name"),
  pincode: text("pincode"),
  village: text("village"),
  profileState: text("profile_state"),
  profileDistrict: text("profile_district"),
  profileTehsil: text("profile_tehsil"),
  profileCompleted: boolean("profile_completed").notNull().default(false),
  profileImageUrl: text("profile_image_url"),
  profileEditUnlockedUntil: timestamp("profile_edit_unlocked_until"),
  dailyAiUses: integer("daily_ai_uses").notNull().default(0),
  aiUsesResetDate: text("ai_uses_reset_date"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_users_email").on(table.email),
  index("idx_users_phone").on(table.phone),
  index("idx_users_role").on(table.role),
  index("idx_users_city").on(table.city),
  index("idx_users_is_advocate").on(table.isAdvocate),
  index("idx_users_is_deed_writer").on(table.isDeedWriter),
  index("idx_users_referral_code").on(table.referralCode),
  index("idx_users_created_at").on(table.createdAt),
  index("idx_users_is_blacklisted").on(table.isBlacklisted),
  index("idx_users_is_shadow_banned").on(table.isShadowBanned),
  index("idx_users_bar_council_id").on(table.barCouncilId),
  index("idx_users_advocate_id").on(table.advocateId),
  index("idx_users_display_name").on(table.displayName),
]);

export const guestSessions = pgTable("guest_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionToken: text("session_token").notNull().unique(),
  actionsCount: integer("actions_count").notNull().default(0),
  maxActions: integer("max_actions").notNull().default(10),
  createdAt: timestamp("created_at").defaultNow(),
});

export const transactions = pgTable("transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  txnId: varchar("txn_id").unique(),
  userId: varchar("user_id").references(() => users.id),
  type: text("type").notNull(),
  amount: integer("amount").notNull(),
  description: text("description"),
  walletType: text("wallet_type").default("locked"),
  status: text("status").default("success"),
  gatewayId: text("gateway_id"),
  adminNotes: text("admin_notes"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_transactions_user_id").on(table.userId),
  index("idx_transactions_type").on(table.type),
  index("idx_transactions_created_at").on(table.createdAt),
  index("idx_transactions_txn_id").on(table.txnId),
  index("idx_transactions_status").on(table.status),
]);

export const forumPosts = pgTable("forum_posts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  title: text("title"),
  content: text("content").notNull(),
  category: text("category").default("general"),
  isAnonymous: boolean("is_anonymous").notNull().default(true),
  upvotes: integer("upvotes").notNull().default(0),
  replyCount: integer("reply_count").notNull().default(0),
  isFlagged: boolean("is_flagged").notNull().default(false),
  flaggedWords: text("flagged_words"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_forum_posts_user_id").on(table.userId),
  index("idx_forum_posts_category").on(table.category),
  index("idx_forum_posts_is_flagged").on(table.isFlagged),
  index("idx_forum_posts_created_at").on(table.createdAt),
]);

export const forumReplies = pgTable("forum_replies", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  postId: varchar("post_id").references(() => forumPosts.id),
  userId: varchar("user_id").references(() => users.id),
  content: text("content").notNull(),
  isAdvocate: boolean("is_advocate").notNull().default(false),
  isDeedWriter: boolean("is_deed_writer").notNull().default(false),
  isFlagged: boolean("is_flagged").notNull().default(false),
  flaggedWords: text("flagged_words"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_forum_replies_post_id").on(table.postId),
  index("idx_forum_replies_user_id").on(table.userId),
  index("idx_forum_replies_created_at").on(table.createdAt),
]);

export const forumLikes = pgTable("forum_likes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  postId: varchar("post_id").references(() => forumPosts.id),
  replyId: varchar("reply_id").references(() => forumReplies.id),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  uniqueIndex("idx_forum_likes_user_post").on(table.userId, table.postId),
  uniqueIndex("idx_forum_likes_user_reply").on(table.userId, table.replyId),
  index("idx_forum_likes_post_id").on(table.postId),
  index("idx_forum_likes_reply_id").on(table.replyId),
]);

export const emergencyContacts = pgTable("emergency_contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  relation: text("relation"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_emergency_contacts_user_id").on(table.userId),
]);

export const evidenceFiles = pgTable("evidence_files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  type: text("type").notNull(),
  dataUrl: text("data_url").notNull(),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  isMarked: boolean("is_marked").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_evidence_files_user_id").on(table.userId),
]);

export const systemConfig = pgTable("system_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  label: text("label"),
  category: text("category").notNull().default("general"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const withdrawalRequests = pgTable("withdrawal_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  amount: integer("amount").notNull(),
  status: text("status").notNull().default("pending"),
  reason: text("reason"),
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_withdrawal_requests_user_id").on(table.userId),
  index("idx_withdrawal_requests_status").on(table.status),
  index("idx_withdrawal_requests_created_at").on(table.createdAt),
]);

export const reports = pgTable("reports", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  postId: varchar("post_id").references(() => forumPosts.id),
  reporterId: varchar("reporter_id").references(() => users.id),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("pending"),
  isFake: boolean("is_fake").notNull().default(false),
  moderatorNote: text("moderator_note"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_reports_post_id").on(table.postId),
  index("idx_reports_reporter_id").on(table.reporterId),
  index("idx_reports_status").on(table.status),
  index("idx_reports_created_at").on(table.createdAt),
]);

export const advocateBadgeRequests = pgTable("advocate_badge_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  badgeType: text("badge_type").notNull().default("official"),
  evidence: text("evidence"),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_advocate_badge_requests_user_id").on(table.userId),
  index("idx_advocate_badge_requests_status").on(table.status),
]);

export const ktsEvents = pgTable("kts_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  type: text("type").notNull(),
  points: integer("points").notNull(),
  description: text("description"),
  meta: text("meta"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_kts_events_user_id").on(table.userId),
  index("idx_kts_events_type").on(table.type),
  index("idx_kts_events_created_at").on(table.createdAt),
]);

export const walletLockedEntries = pgTable("wallet_locked_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  amount: integer("amount").notNull(),
  remainingAmount: integer("remaining_amount").notNull(),
  source: text("source").notNull().default("signup"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_wallet_locked_entries_user_id").on(table.userId),
  index("idx_wallet_locked_entries_expires_at").on(table.expiresAt),
]);

export const referrals = pgTable("referrals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  referrerId: varchar("referrer_id").references(() => users.id).notNull(),
  refereeId: varchar("referee_id").references(() => users.id).notNull(),
  referrerBonusGranted: boolean("referrer_bonus_granted").notNull().default(false),
  refereeBonusGranted: boolean("referee_bonus_granted").notNull().default(false),
  validityExtended: boolean("validity_extended").notNull().default(false),
  deviceId: text("device_id"),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_referrals_referrer_id").on(table.referrerId),
  index("idx_referrals_referee_id").on(table.refereeId),
  index("idx_referrals_device_id").on(table.deviceId),
  index("idx_referrals_ip_address").on(table.ipAddress),
  index("idx_referrals_created_at").on(table.createdAt),
]);

export const leadRequests = pgTable("lead_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  customerId: varchar("customer_id").references(() => users.id).notNull(),
  caseId: text("case_id").notNull().unique(),
  category: text("category").notNull(),
  customerQuery: text("customer_query"),
  summary: text("summary"),
  status: text("status").notNull().default("broadcasting"),
  winnerId: varchar("winner_id").references(() => users.id),
  broadcastedTo: text("broadcasted_to").array(),
  attemptedBy: text("attempted_by").array(),
  isManual: boolean("is_manual").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
  resolvedAt: timestamp("resolved_at"),
}, (table) => [
  index("idx_lead_requests_customer_id").on(table.customerId),
  index("idx_lead_requests_status").on(table.status),
  index("idx_lead_requests_category").on(table.category),
  index("idx_lead_requests_winner_id").on(table.winnerId),
  index("idx_lead_requests_created_at").on(table.createdAt),
]);

export const advocateLeads = pgTable("advocate_leads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  customerId: varchar("customer_id").references(() => users.id).notNull(),
  advocateId: varchar("advocate_id").references(() => users.id).notNull(),
  leadRequestId: varchar("lead_request_id").references(() => leadRequests.id),
  anonId: text("anon_id").notNull(),
  caseId: text("case_id"),
  category: text("category").notNull(),
  status: text("status").notNull().default("pending"),
  customerUnlocked: boolean("customer_unlocked").notNull().default(false),
  advocateUnlocked: boolean("advocate_unlocked").notNull().default(false),
  customerQuery: text("customer_query"),
  acceptedAt: timestamp("accepted_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_advocate_leads_customer_id").on(table.customerId),
  index("idx_advocate_leads_advocate_id").on(table.advocateId),
  index("idx_advocate_leads_lead_request_id").on(table.leadRequestId),
  index("idx_advocate_leads_status").on(table.status),
  index("idx_advocate_leads_case_id").on(table.caseId),
  index("idx_advocate_leads_created_at").on(table.createdAt),
]);

export const chatRooms = pgTable("chat_rooms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  caseId: text("case_id").notNull(),
  customerId: varchar("customer_id").references(() => users.id).notNull(),
  advocateId: varchar("advocate_id").references(() => users.id).notNull(),
  leadRequestId: varchar("lead_request_id").references(() => leadRequests.id),
  status: text("status").notNull().default("active"),
  callVerified: text("call_verified").default("pending"),
  callVerifiedAt: timestamp("call_verified_at"),
  dialerOpenedAt: timestamp("dialer_opened_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_chat_rooms_customer_id").on(table.customerId),
  index("idx_chat_rooms_advocate_id").on(table.advocateId),
  index("idx_chat_rooms_case_id").on(table.caseId),
  index("idx_chat_rooms_status").on(table.status),
]);

export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roomId: varchar("room_id").references(() => chatRooms.id).notNull(),
  senderId: varchar("sender_id").references(() => users.id).notNull(),
  content: text("content").notNull(),
  messageType: text("message_type").notNull().default("text"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_chat_messages_room_id").on(table.roomId),
  index("idx_chat_messages_sender_id").on(table.senderId),
  index("idx_chat_messages_created_at").on(table.createdAt),
]);

export const anonIds = pgTable("anon_ids", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  anonId: text("anon_id").notNull().unique(),
  masterId: text("master_id").notNull(),
  lastRotatedAt: timestamp("last_rotated_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_anon_ids_user_id").on(table.userId),
  index("idx_anon_ids_master_id").on(table.masterId),
]);

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  displayName: true,
  email: true,
  phone: true,
  city: true,
  role: true,
});

export const loginSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(4),
});

export const phoneCheckSchema = z.object({
  phone: z.string().regex(/^\d{10}$/, "Must be a 10-digit number"),
});

export const otpVerifySchema = z.object({
  phone: z.string().regex(/^\d{10}$/),
  otp: z.string().length(6),
});

export const profileCompleteSchema = z.object({
  phone: z.string().regex(/^\d{10}$/),
  displayName: z.string().min(2).optional(),
  city: z.string().min(2).optional(),
  role: z.enum(["customer", "advocate", "deed_writer", "both"]),
});

export const insertForumPostSchema = createInsertSchema(forumPosts).pick({
  title: true,
  content: true,
  category: true,
  isAnonymous: true,
});

export const insertForumReplySchema = createInsertSchema(forumReplies).pick({
  content: true,
});

export const insertEmergencyContactSchema = z.object({
  name: z.string().min(1),
  phone: z.string().regex(/^\d{10}$/),
  relation: z.string().optional(),
});

export const advocateRegistrationSchema = z.object({
  phone: z.string().regex(/^\d{10}$/),
  displayName: z.string().min(2),
  city: z.string().min(2),
  barCouncilId: z.string().min(3),
  barCouncilName: z.string().optional(),
  practiceLevel: z.enum(["district", "tehsil"]),
  practiceState: z.string().min(2),
  practiceDistrict: z.string().min(2),
  practiceTehsil: z.string().optional(),
  practiceAreas: z.array(z.string()).min(1).max(3),
  bciPhotoData: z.string().optional(),
});

export const deedWriterRegistrationSchema = z.object({
  phone: z.string().regex(/^\d{10}$/),
  displayName: z.string().min(2),
  licenseNumber: z.string().min(3),
  certificatePhotoData: z.string().optional(),
  profilePhotoData: z.string().optional(),
  practiceState: z.string().min(2),
  practiceDistrict: z.string().min(2),
  practiceTehsil: z.string().min(2),
  pincode: z.string().regex(/^\d{6}$/).optional(),
});

export const DEED_WRITER_CATEGORIES = [
  "Sale Deed", "Will", "Gift Deed", "Power of Attorney",
  "Agreements", "Lease Deed", "Partition Deed", "Mortgage Deed",
  "Release Deed", "Relinquishment Deed", "Settlement Deed", "Trust Deed"
];

export const customerProfileSchema = z.object({
  firstName: z.string().min(2),
  fatherName: z.string().min(2),
  pincode: z.string().regex(/^\d{6}$/, "Must be a 6-digit pincode"),
  village: z.string().min(2).optional().or(z.literal("")),
  profileState: z.string().min(2),
  profileDistrict: z.string().min(2),
  profileTehsil: z.string().optional(),
});

export const insertEvidenceFileSchema = z.object({
  type: z.enum(["photo", "video", "audio"]),
  dataUrl: z.string(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type GuestSession = typeof guestSessions.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type ForumPost = typeof forumPosts.$inferSelect;
export type ForumReply = typeof forumReplies.$inferSelect;
export type InsertForumPost = z.infer<typeof insertForumPostSchema>;
export type InsertForumReply = z.infer<typeof insertForumReplySchema>;
export type ForumLike = typeof forumLikes.$inferSelect;
export type EmergencyContact = typeof emergencyContacts.$inferSelect;
export type EvidenceFile = typeof evidenceFiles.$inferSelect;
export type SystemConfig = typeof systemConfig.$inferSelect;
export type WithdrawalRequest = typeof withdrawalRequests.$inferSelect;
export type Report = typeof reports.$inferSelect;
export type AdvocateBadgeRequest = typeof advocateBadgeRequests.$inferSelect;
export type KtsEvent = typeof ktsEvents.$inferSelect;
export type WalletLockedEntry = typeof walletLockedEntries.$inferSelect;
export type Referral = typeof referrals.$inferSelect;
export type LeadRequest = typeof leadRequests.$inferSelect;
export type AdvocateLead = typeof advocateLeads.$inferSelect;
export type ChatRoom = typeof chatRooms.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type AnonId = typeof anonIds.$inferSelect;

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  read: boolean("read").notNull().default(false),
  metadata: text("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_notifications_user_id").on(table.userId),
  index("idx_notifications_read").on(table.read),
  index("idx_notifications_created_at").on(table.createdAt),
]);

export type Notification = typeof notifications.$inferSelect;

export const advocateEditRequests = pgTable("advocate_edit_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  advocateId: varchar("advocate_id").references(() => users.id).notNull(),
  requestText: text("request_text").notNull(),
  status: text("status").notNull().default("pending"),
  adminReason: text("admin_reason"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_advocate_edit_requests_advocate_id").on(table.advocateId),
  index("idx_advocate_edit_requests_status").on(table.status),
]);

export type AdvocateEditRequest = typeof advocateEditRequests.$inferSelect;

export const ktsHistory = pgTable("kts_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  eventType: text("event_type").notNull(),
  points: integer("points").notNull(),
  description: text("description").notNull(),
  relatedCaseId: text("related_case_id"),
  relatedUserId: varchar("related_user_id"),
  balanceBefore: integer("balance_before").notNull().default(0),
  balanceAfter: integer("balance_after").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_kts_history_user_id").on(table.userId),
  index("idx_kts_history_event_type").on(table.eventType),
  index("idx_kts_history_created_at").on(table.createdAt),
]);

export type KtsHistory = typeof ktsHistory.$inferSelect;

export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)]
);
