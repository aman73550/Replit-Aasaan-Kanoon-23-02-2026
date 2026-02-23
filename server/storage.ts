import { eq, desc, sql, and, or, ilike, count, asc, lt, gte, inArray } from "drizzle-orm";
import { 
  users, guestSessions, transactions, forumPosts, forumReplies, forumLikes, emergencyContacts, evidenceFiles,
  systemConfig, withdrawalRequests, reports, advocateBadgeRequests,
  ktsEvents, walletLockedEntries, referrals, advocateLeads, anonIds,
  leadRequests, chatRooms, chatMessages, notifications, advocateEditRequests,
  type InsertUser, type User, type GuestSession, type Transaction, 
  type ForumPost, type ForumReply, type EmergencyContact, type EvidenceFile,
  type SystemConfig, type WithdrawalRequest, type Report, type AdvocateBadgeRequest,
  type KtsEvent, type WalletLockedEntry, type Referral, type AdvocateLead, type AnonId,
  type LeadRequest, type ChatRoom, type ChatMessage, type Notification, type AdvocateEditRequest,
  type ForumLike, ktsHistory, type KtsHistory
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByPhone(phone: string): Promise<User | undefined>;
  getUsersByPhone(phone: string): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(userId: string, data: Partial<Pick<User, 'displayName' | 'city' | 'role' | 'isAdvocate' | 'barCouncilId' | 'barCouncilAuditStatus' | 'advocateId' | 'ktsScore' | 'practiceLevel' | 'practiceState' | 'practiceDistrict' | 'practiceTehsil' | 'practiceAreas' | 'bciPhotoUrl' | 'profilePhotoUrl' | 'email' | 'phone' | 'isOnline' | 'lastActiveAt' | 'isDeedWriter' | 'deedWriterLicenseNumber' | 'deedWriterCertificateUrl' | 'deedWriterVerified'>>): Promise<User | undefined>;
  updateUserCredits(userId: string, locked: number, withdrawable: number): Promise<User | undefined>;
  getAdvocates(): Promise<User[]>;
  
  createGuestSession(token: string): Promise<GuestSession>;
  getGuestSession(token: string): Promise<GuestSession | undefined>;
  incrementGuestAction(token: string): Promise<{ allowed: boolean; count: number }>;
  
  getTransactions(userId: string): Promise<Transaction[]>;
  createTransaction(userId: string, type: string, amount: number, description: string, walletType?: string, status?: string): Promise<Transaction>;
  
  getForumPosts(search?: string, category?: string): Promise<ForumPost[]>;
  getForumPost(postId: string): Promise<ForumPost | undefined>;
  createForumPost(userId: string, content: string, isAnonymous: boolean, title?: string, category?: string, isFlagged?: boolean, flaggedWords?: string): Promise<ForumPost>;
  togglePostLike(postId: string, userId: string): Promise<{ liked: boolean; likeCount: number }>;
  toggleReplyLike(replyId: string, userId: string): Promise<{ liked: boolean; likeCount: number }>;
  getUserLikedPostIds(userId: string): Promise<string[]>;
  getUserLikedReplyIds(userId: string, postId: string): Promise<string[]>;
  getPostLikeCount(postId: string): Promise<number>;
  getReplyLikeCount(replyId: string): Promise<number>;
  getForumReplies(postId: string): Promise<ForumReply[]>;
  createForumReply(postId: string, userId: string, content: string, isAdvocate: boolean, isFlagged?: boolean, flaggedWords?: string, isDeedWriter?: boolean): Promise<ForumReply>;
  incrementReplyCount(postId: string): Promise<void>;
  incrementKtsScore(userId: string, points: number): Promise<void>;
  getPostAuthor(postId: string): Promise<User | undefined>;
  getAllForumPostsAdmin(page: number, limit: number, filter?: string): Promise<{ posts: any[]; total: number }>;
  deleteForumReply(replyId: string): Promise<boolean>;
  setShadowBan(userId: string, banned: boolean): Promise<User | undefined>;
  getShadowBannedUsers(): Promise<User[]>;
  flagForumPost(postId: string, flaggedWords: string): Promise<ForumPost | undefined>;
  flagForumReply(replyId: string, flaggedWords: string): Promise<ForumReply | undefined>;

  getEmergencyContacts(userId: string): Promise<EmergencyContact[]>;
  createEmergencyContact(userId: string, name: string, phone: string, relation?: string): Promise<EmergencyContact>;
  deleteEmergencyContact(id: string, userId: string): Promise<boolean>;

  getEvidenceFiles(userId: string): Promise<EvidenceFile[]>;
  createEvidenceFile(userId: string, type: string, dataUrl: string, lat?: number, lng?: number): Promise<EvidenceFile>;
  toggleEvidenceMark(id: string, userId: string): Promise<EvidenceFile | undefined>;
  deleteEvidenceFile(id: string, userId: string): Promise<boolean>;

  getAllUsers(filters?: { city?: string; role?: string; sort?: string; search?: string }): Promise<User[]>;
  setUserBlacklist(userId: string, blacklisted: boolean): Promise<User | undefined>;
  setUserSuperAdmin(userId: string, isSuperAdmin: boolean): Promise<User | undefined>;
  
  getUnverifiedAdvocates(): Promise<User[]>;
  approveAdvocate(userId: string): Promise<User | undefined>;
  rejectAdvocate(userId: string, reason?: string): Promise<User | undefined>;
  
  getAllTransactions(): Promise<(Transaction & { user?: any })[]>;
  
  getSystemConfigs(): Promise<SystemConfig[]>;
  getSystemConfig(key: string): Promise<string | undefined>;
  setSystemConfig(key: string, value: string, label?: string, category?: string): Promise<SystemConfig>;
  
  getWithdrawalRequests(status?: string): Promise<(WithdrawalRequest & { user?: User })[]>;
  createWithdrawalRequest(userId: string, amount: number): Promise<WithdrawalRequest>;
  processWithdrawalRequest(id: string, status: string, reason?: string): Promise<WithdrawalRequest | undefined>;
  
  getReports(status?: string): Promise<(Report & { post?: ForumPost; reporter?: User })[]>;
  createReport(postId: string, reporterId: string, reason: string): Promise<Report>;
  processReport(id: string, status: string, isFake: boolean, moderatorNote?: string): Promise<Report | undefined>;
  deleteForumPost(postId: string): Promise<boolean>;
  
  getBadgeRequests(status?: string): Promise<(AdvocateBadgeRequest & { user?: User })[]>;
  createBadgeRequest(userId: string, badgeType: string, evidence?: string): Promise<AdvocateBadgeRequest>;
  processBadgeRequest(id: string, status: string): Promise<AdvocateBadgeRequest | undefined>;
  
  setKtsScore(userId: string, score: number): Promise<User | undefined>;
  
  getAnalytics(): Promise<{
    totalUsers: number;
    totalAdvocates: number;
    totalGuests: number;
    totalTransactions: number;
    totalCreditsCirculation: number;
    districtData: { city: string; count: number }[];
    topAdvocates: User[];
    topCustomers: User[];
    recentUsers: User[];
  }>;

  // KTS Event System
  awardKtsEvent(userId: string, type: string, points: number, description?: string, meta?: string): Promise<KtsEvent>;
  getKtsEvents(userId: string): Promise<KtsEvent[]>;
  getKtsLeaderboard(monthly?: boolean): Promise<User[]>;
  resetMonthlyKts(): Promise<void>;
  recordDailyLoginKts(userId: string): Promise<boolean>;

  // Dual Wallet
  addLockedCredits(userId: string, amount: number, source: string, expiryMonths?: number): Promise<WalletLockedEntry>;
  getActiveLockedEntries(userId: string): Promise<WalletLockedEntry[]>;
  debitWalletPriority(userId: string, amount: number, description: string): Promise<{ success: boolean; message: string }>;
  expireLockedEntries(): Promise<number>;
  recalcLockedBalance(userId: string): Promise<number>;

  // Referral
  createReferral(referrerId: string, refereeId: string, deviceId?: string, ipAddress?: string): Promise<Referral>;
  getReferralByReferee(refereeId: string): Promise<Referral | undefined>;
  grantReferralBonuses(referralId: string): Promise<void>;
  extendReferrerValidity(referralId: string, days: number): Promise<void>;
  getUserByReferralCode(code: string): Promise<User | undefined>;
  addWithdrawableCredits(userId: string, amount: number): Promise<void>;
  markReferralBonusesGranted(referralId: string): Promise<void>;
  getReferralLeaderboard(range: string, page: number, limit: number): Promise<{ leaderboard: any[]; total: number }>;
  getReferralsByReferrer(referrerId: string): Promise<any[]>;
  getReferralFraudFlags(referrerId: string): Promise<{ redFlags: any[]; yellowFlags: any[] }>;
  getWithdrawalVerificationData(page: number, limit: number): Promise<{ withdrawals: any[]; total: number }>;

  // Advocate Leads & Anon IDs
  getOrCreateAnonId(userId: string): Promise<AnonId>;
  rotateAnonIds(): Promise<number>;
  getAnonIdByAnonId(anonId: string): Promise<AnonId | undefined>;
  matchAdvocates(category: string, city?: string): Promise<(User & { anonId?: string })[]>;
  matchAdvocatesByCategory(category: string, sortBy: 'activity' | 'seniority'): Promise<User[]>;
  createLead(customerId: string, advocateId: string, anonId: string, category: string, query?: string): Promise<AdvocateLead>;
  createAdvocateLead(customerId: string, advocateId: string, anonId: string, category: string, customerQuery: string): Promise<AdvocateLead>;
  unlockLead(leadId: string, type: 'customer' | 'advocate'): Promise<AdvocateLead | undefined>;
  getLeads(userId: string, role: 'customer' | 'advocate'): Promise<(AdvocateLead & { customer?: User; advocate?: User })[]>;

  // Admin Lead Freeze
  setLeadFreeze(userId: string, freezeUntil: Date | null): Promise<User | undefined>;
  getLeadFrozenAdvocates(): Promise<User[]>;
  getAuditQueue(): Promise<User[]>;
  setBarCouncilAuditStatus(userId: string, status: string, extractedData?: string): Promise<User | undefined>;
  getVerificationRequests(type: 'advocate' | 'user', page: number, limit: number): Promise<{ requests: User[]; total: number }>;

  completeCustomerProfile(userId: string, data: {
    firstName: string; fatherName: string; pincode: string; village: string;
    profileState: string; profileDistrict: string; profileTehsil?: string;
  }): Promise<User | undefined>;
  deleteUser(userId: string): Promise<boolean>;
  getLatestRegistrations(limit?: number): Promise<User[]>;

  // Lead Request System (Race to Justice)
  createLeadRequest(customerId: string, caseId: string, category: string, customerQuery: string, broadcastedTo: string[], isManual: boolean): Promise<LeadRequest>;
  getLeadRequest(id: string): Promise<LeadRequest | undefined>;
  updateLeadRequestStatus(id: string, status: string, winnerId?: string): Promise<LeadRequest | undefined>;
  updateAdvocateLeadFields(leadId: string, data: Partial<{ leadRequestId: string; caseId: string; status: string }>): Promise<void>;
  updateAdvocateLeadByRequest(leadRequestId: string, advocateId: string, status: string): Promise<void>;
  getAdvocateLeadHistory(advocateId: string): Promise<AdvocateLead[]>;
  getTopAdvocatesByDistrict(district: string, limit: number): Promise<User[]>;

  // Chat System
  createChatRoom(caseId: string, customerId: string, advocateId: string, leadRequestId: string): Promise<ChatRoom>;
  getChatRoom(id: string): Promise<ChatRoom | undefined>;
  getChatRoomsByUser(userId: string): Promise<ChatRoom[]>;
  createChatMessage(roomId: string, senderId: string, content: string, messageType?: string): Promise<ChatMessage>;
  getChatMessages(roomId: string, limit?: number): Promise<ChatMessage[]>;
  updateChatRoomCallVerified(roomId: string, verified: string): Promise<ChatRoom | undefined>;
  logDialerOpened(roomId: string): Promise<ChatRoom | undefined>;

  // Hyper-Fast Connection
  deductKtsScore(userId: string, points: number): Promise<void>;
  incrementConsecutiveIgnores(userId: string): Promise<number>;
  resetConsecutiveIgnores(userId: string): Promise<void>;
  setUserOnlineStatus(userId: string, online: boolean): Promise<void>;
  updateLeadRequestSummary(leadRequestId: string, summary: string): Promise<void>;
  addLeadAttempt(leadRequestId: string, advocateId: string): Promise<void>;
  searchAdvocates(query: string, userPincode?: string): Promise<any[]>;

  createNotification(userId: string, type: string, title: string, message: string, metadata?: string): Promise<Notification>;
  getNotifications(userId: string, limit?: number): Promise<Notification[]>;
  getUnreadNotificationCount(userId: string): Promise<number>;
  markNotificationRead(id: string, userId: string): Promise<Notification | undefined>;
  markAllNotificationsRead(userId: string): Promise<void>;
  clearNotifications(userId: string): Promise<void>;

  updateChatRoomStatus(roomId: string, status: string): Promise<ChatRoom | undefined>;
  getKtsHistory(userId: string, limit: number, offset: number): Promise<{ rows: KtsHistory[]; total: number }>;
  logKtsHistory(userId: string, eventType: string, points: number, description: string, relatedCaseId?: string, relatedUserId?: string, balanceBefore?: number, balanceAfter?: number): Promise<KtsHistory>;

  createAdvocateEditRequest(advocateId: string, requestText: string): Promise<AdvocateEditRequest>;
  getAdvocateEditRequests(status?: string): Promise<(AdvocateEditRequest & { advocate?: User })[]>;
  getAdvocateEditRequestsByAdvocate(advocateId: string): Promise<AdvocateEditRequest[]>;
  processAdvocateEditRequest(id: string, status: string, adminReason?: string): Promise<AdvocateEditRequest | undefined>;
  unlockAdvocateProfileEdit(advocateId: string): Promise<void>;

  getAllUsersPaginated(page: number, limit: number, search?: string, filters?: { city?: string; role?: string; sort?: string }): Promise<{ users: User[]; total: number }>;
  getUnverifiedAdvocatesPaginated(page: number, limit: number, search?: string): Promise<{ advocates: User[]; total: number }>;
  getTransactionById(id: string): Promise<Transaction | undefined>;
  updateTransactionStatus(id: string, status: string, adminNotes?: string): Promise<Transaction | undefined>;
  getAllTransactionsPaginated(page: number, limit: number, search?: string, statusFilter?: string): Promise<{ transactions: any[]; total: number }>;
  getWithdrawalRequestsPaginated(page: number, limit: number, search?: string, status?: string): Promise<{ withdrawals: any[]; total: number }>;
  getReportsPaginated(page: number, limit: number, search?: string, status?: string): Promise<{ reports: any[]; total: number }>;
  getBadgeRequestsPaginated(page: number, limit: number, search?: string, status?: string): Promise<{ badges: any[]; total: number }>;
  getAdvocateEditRequestsPaginated(page: number, limit: number, search?: string, status?: string): Promise<{ requests: any[]; total: number }>;
}

import { db } from "./db";

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserByPhone(phone: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.phone, phone));
    return user;
  }

  async getUsersByPhone(phone: string): Promise<User[]> {
    return db.select().from(users).where(eq(users.phone, phone));
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const referralCode = randomUUID().slice(0, 8).toUpperCase();
    const [user] = await db.insert(users).values({
      ...insertUser,
      referralCode,
    }).returning();
    return user;
  }

  async updateUser(userId: string, data: Partial<Pick<User, 'displayName' | 'city' | 'role' | 'isAdvocate' | 'barCouncilId' | 'barCouncilAuditStatus' | 'advocateId' | 'ktsScore' | 'practiceLevel' | 'practiceState' | 'practiceDistrict' | 'practiceTehsil' | 'practiceAreas' | 'bciPhotoUrl' | 'profilePhotoUrl' | 'email' | 'phone' | 'isOnline' | 'lastActiveAt' | 'isDeedWriter' | 'deedWriterLicenseNumber' | 'deedWriterCertificateUrl' | 'deedWriterVerified'>>): Promise<User | undefined> {
    const [user] = await db.update(users)
      .set(data)
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async updateUserCredits(userId: string, locked: number, withdrawable: number): Promise<User | undefined> {
    const [user] = await db.update(users)
      .set({ lockedCredits: locked, withdrawableBalance: withdrawable })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async getAdvocates(): Promise<User[]> {
    return db.select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      phone: users.phone,
      city: users.city,
      role: users.role,
      isAdvocate: users.isAdvocate,
      barCouncilId: users.barCouncilId,
      barCouncilAuditStatus: users.barCouncilAuditStatus,
      practiceLevel: users.practiceLevel,
      practiceState: users.practiceState,
      practiceDistrict: users.practiceDistrict,
      practiceTehsil: users.practiceTehsil,
      practiceAreas: users.practiceAreas,
      ktsScore: users.ktsScore,
      ktsMonthlyScore: users.ktsMonthlyScore,
      profilePhotoUrl: users.profilePhotoUrl,
      isOnline: users.isOnline,
      lastActiveAt: users.lastActiveAt,
      createdAt: users.createdAt,
    }).from(users).where(eq(users.isAdvocate, true)).orderBy(desc(users.ktsScore)) as unknown as Promise<User[]>;
  }

  async createGuestSession(token: string): Promise<GuestSession> {
    const maxActionsStr = await this.getSystemConfig("safety_guest_limit");
    const maxActions = maxActionsStr ? parseInt(maxActionsStr) : 20;
    const [session] = await db.insert(guestSessions).values({ 
      sessionToken: token,
      maxActions: maxActions
    }).returning();
    return session;
  }

  async getGuestSession(token: string): Promise<GuestSession | undefined> {
    const [session] = await db.select().from(guestSessions).where(eq(guestSessions.sessionToken, token));
    return session;
  }

  async incrementGuestAction(token: string): Promise<{ allowed: boolean; count: number }> {
    const session = await this.getGuestSession(token);
    if (!session) return { allowed: false, count: 0 };
    if (session.actionsCount >= session.maxActions) return { allowed: false, count: session.actionsCount };
    const newCount = session.actionsCount + 1;
    await db.update(guestSessions).set({ actionsCount: newCount }).where(eq(guestSessions.sessionToken, token));
    return { allowed: true, count: newCount };
  }

  async getTransactions(userId: string): Promise<Transaction[]> {
    return db.select({
      id: transactions.id,
      txnId: transactions.txnId,
      userId: transactions.userId,
      type: transactions.type,
      amount: transactions.amount,
      description: transactions.description,
      walletType: transactions.walletType,
      status: transactions.status,
      createdAt: transactions.createdAt,
    }).from(transactions)
      .where(eq(transactions.userId, userId))
      .orderBy(desc(transactions.createdAt)) as unknown as Promise<Transaction[]>;
  }

  private generateTxnId(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let rand = '';
    for (let i = 0; i < 6; i++) rand += chars[Math.floor(Math.random() * chars.length)];
    return `AK-TXN-${Date.now()}-${rand}`;
  }

  async createTransaction(userId: string, type: string, amount: number, description: string, walletType?: string, status?: string): Promise<Transaction> {
    const txnId = this.generateTxnId();
    const [tx] = await db.insert(transactions).values({
      userId, type, amount, description, txnId,
      walletType: walletType || 'locked',
      status: status || 'success',
    }).returning();
    return tx;
  }

  async getForumPosts(search?: string, category?: string): Promise<ForumPost[]> {
    const forumPostListColumns = {
      id: forumPosts.id,
      userId: forumPosts.userId,
      title: forumPosts.title,
      content: forumPosts.content,
      category: forumPosts.category,
      isAnonymous: forumPosts.isAnonymous,
      isFlagged: forumPosts.isFlagged,
      flaggedWords: forumPosts.flaggedWords,
      replyCount: forumPosts.replyCount,
      upvotes: forumPosts.upvotes,
      createdAt: forumPosts.createdAt,
    };
    const conditions = [];
    if (search) {
      conditions.push(or(
        ilike(forumPosts.content, `%${search}%`),
        ilike(forumPosts.title, `%${search}%`)
      ));
    }
    if (category && category !== 'all') {
      conditions.push(eq(forumPosts.category, category));
    }
    if (conditions.length > 0) {
      return db.select(forumPostListColumns).from(forumPosts).where(and(...conditions)).orderBy(desc(forumPosts.createdAt)) as unknown as Promise<ForumPost[]>;
    }
    return db.select(forumPostListColumns).from(forumPosts).orderBy(desc(forumPosts.createdAt)) as unknown as Promise<ForumPost[]>;
  }

  async getForumPost(postId: string): Promise<ForumPost | undefined> {
    const [post] = await db.select().from(forumPosts).where(eq(forumPosts.id, postId));
    return post;
  }

  async createForumPost(userId: string, content: string, isAnonymous: boolean, title?: string, category?: string, isFlagged?: boolean, flaggedWords?: string): Promise<ForumPost> {
    const [post] = await db.insert(forumPosts).values({ userId, content, isAnonymous, title, category: category || 'general', isFlagged: isFlagged || false, flaggedWords: flaggedWords || null }).returning();
    return post;
  }

  async togglePostLike(postId: string, userId: string): Promise<{ liked: boolean; likeCount: number }> {
    const existing = await db.select().from(forumLikes)
      .where(and(eq(forumLikes.userId, userId), eq(forumLikes.postId, postId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(forumLikes).where(eq(forumLikes.id, existing[0].id));
    } else {
      await db.insert(forumLikes).values({ userId, postId });
    }

    const [result] = await db.select({ count: count() }).from(forumLikes)
      .where(eq(forumLikes.postId, postId));
    const likeCount = result?.count || 0;

    await db.update(forumPosts).set({ upvotes: likeCount }).where(eq(forumPosts.id, postId));

    return { liked: existing.length === 0, likeCount };
  }

  async toggleReplyLike(replyId: string, userId: string): Promise<{ liked: boolean; likeCount: number }> {
    const existing = await db.select().from(forumLikes)
      .where(and(eq(forumLikes.userId, userId), eq(forumLikes.replyId, replyId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(forumLikes).where(eq(forumLikes.id, existing[0].id));
    } else {
      await db.insert(forumLikes).values({ userId, replyId });
    }

    const [result] = await db.select({ count: count() }).from(forumLikes)
      .where(eq(forumLikes.replyId, replyId));
    return { liked: existing.length === 0, likeCount: result?.count || 0 };
  }

  async getUserLikedPostIds(userId: string): Promise<string[]> {
    const likes = await db.select({ postId: forumLikes.postId }).from(forumLikes)
      .where(and(eq(forumLikes.userId, userId), sql`${forumLikes.postId} IS NOT NULL`));
    return likes.map(l => l.postId!);
  }

  async getUserLikedReplyIds(userId: string, postId: string): Promise<string[]> {
    const replyIds = await db.select({ id: forumReplies.id }).from(forumReplies)
      .where(eq(forumReplies.postId, postId));
    if (replyIds.length === 0) return [];
    const ids = replyIds.map(r => r.id);
    const likes = await db.select({ replyId: forumLikes.replyId }).from(forumLikes)
      .where(and(eq(forumLikes.userId, userId), inArray(forumLikes.replyId, ids)));
    return likes.map(l => l.replyId!);
  }

  async getPostLikeCount(postId: string): Promise<number> {
    const [result] = await db.select({ count: count() }).from(forumLikes)
      .where(eq(forumLikes.postId, postId));
    return result?.count || 0;
  }

  async getReplyLikeCount(replyId: string): Promise<number> {
    const [result] = await db.select({ count: count() }).from(forumLikes)
      .where(eq(forumLikes.replyId, replyId));
    return result?.count || 0;
  }

  async getForumReplies(postId: string): Promise<ForumReply[]> {
    return db.select({
      id: forumReplies.id,
      postId: forumReplies.postId,
      userId: forumReplies.userId,
      content: forumReplies.content,
      isAdvocate: forumReplies.isAdvocate,
      isDeedWriter: forumReplies.isDeedWriter,
      isFlagged: forumReplies.isFlagged,
      flaggedWords: forumReplies.flaggedWords,
      createdAt: forumReplies.createdAt,
    }).from(forumReplies).where(eq(forumReplies.postId, postId)).orderBy(forumReplies.createdAt) as unknown as Promise<ForumReply[]>;
  }

  async createForumReply(postId: string, userId: string, content: string, isAdvocate: boolean, isFlagged?: boolean, flaggedWords?: string, isDeedWriter?: boolean): Promise<ForumReply> {
    const [reply] = await db.insert(forumReplies).values({ postId, userId, content, isAdvocate, isDeedWriter: isDeedWriter || false, isFlagged: isFlagged || false, flaggedWords: flaggedWords || null }).returning();
    return reply;
  }

  async incrementReplyCount(postId: string): Promise<void> {
    await db.update(forumPosts)
      .set({ replyCount: sql`${forumPosts.replyCount} + 1` })
      .where(eq(forumPosts.id, postId));
  }

  async getTopAdvocatesByDistrict(district: string, limit: number = 100): Promise<User[]> {
    return db.select()
      .from(users)
      .where(and(
        eq(users.isAdvocate, true), 
        eq(users.practiceDistrict, district),
        eq(users.isBlacklisted, false)
      ))
      .orderBy(desc(users.ktsMonthlyScore))
      .limit(limit);
  }

  async incrementKtsScore(userId: string, points: number): Promise<void> {
    await db.update(users)
      .set({ 
        ktsScore: sql`${users.ktsScore} + ${points}`,
        ktsMonthlyScore: sql`${users.ktsMonthlyScore} + ${points}`
      })
      .where(eq(users.id, userId));
  }

  async getPostAuthor(postId: string): Promise<User | undefined> {
    const [post] = await db.select().from(forumPosts).where(eq(forumPosts.id, postId));
    if (!post || !post.userId) return undefined;
    const [user] = await db.select().from(users).where(eq(users.id, post.userId));
    return user;
  }

  async getEmergencyContacts(userId: string): Promise<EmergencyContact[]> {
    return db.select().from(emergencyContacts).where(eq(emergencyContacts.userId, userId)).orderBy(emergencyContacts.createdAt);
  }

  async createEmergencyContact(userId: string, name: string, phone: string, relation?: string): Promise<EmergencyContact> {
    const [contact] = await db.insert(emergencyContacts).values({ userId, name, phone, relation }).returning();
    return contact;
  }

  async deleteEmergencyContact(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(emergencyContacts).where(and(eq(emergencyContacts.id, id), eq(emergencyContacts.userId, userId))).returning();
    return result.length > 0;
  }

  async getEvidenceFiles(userId: string): Promise<EvidenceFile[]> {
    return db.select().from(evidenceFiles).where(eq(evidenceFiles.userId, userId)).orderBy(desc(evidenceFiles.createdAt));
  }

  async createEvidenceFile(userId: string, type: string, dataUrl: string, lat?: number, lng?: number): Promise<EvidenceFile> {
    const [file] = await db.insert(evidenceFiles).values({ userId, type, dataUrl, latitude: lat, longitude: lng }).returning();
    return file;
  }

  async toggleEvidenceMark(id: string, userId: string): Promise<EvidenceFile | undefined> {
    const [existing] = await db.select().from(evidenceFiles).where(and(eq(evidenceFiles.id, id), eq(evidenceFiles.userId, userId)));
    if (!existing) return undefined;
    const [updated] = await db.update(evidenceFiles).set({ isMarked: !existing.isMarked }).where(eq(evidenceFiles.id, id)).returning();
    return updated;
  }

  async deleteEvidenceFile(id: string, userId: string): Promise<boolean> {
    const result = await db.delete(evidenceFiles).where(and(eq(evidenceFiles.id, id), eq(evidenceFiles.userId, userId))).returning();
    return result.length > 0;
  }

  async getAllUsers(filters?: { city?: string; role?: string; sort?: string; search?: string }): Promise<User[]> {
    const adminUserColumns = {
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      phone: users.phone,
      email: users.email,
      city: users.city,
      role: users.role,
      isAdvocate: users.isAdvocate,
      isShadowBanned: users.isShadowBanned,
      isBlacklisted: users.isBlacklisted,
      ktsScore: users.ktsScore,
      lockedCredits: users.lockedCredits,
      withdrawableBalance: users.withdrawableBalance,
      barCouncilAuditStatus: users.barCouncilAuditStatus,
      dailyAiUses: users.dailyAiUses,
      lastActiveAt: users.lastActiveAt,
      createdAt: users.createdAt,
    };
    const conditions = [];
    if (filters?.city) conditions.push(ilike(users.city, `%${filters.city}%`));
    if (filters?.role) conditions.push(eq(users.role, filters.role));
    if (filters?.search) {
      conditions.push(or(
        ilike(users.displayName, `%${filters.search}%`),
        ilike(users.username, `%${filters.search}%`),
        ilike(users.phone, `%${filters.search}%`)
      ));
    }
    const orderBy = filters?.sort === 'name_asc' ? asc(users.displayName) 
      : filters?.sort === 'name_desc' ? desc(users.displayName)
      : filters?.sort === 'oldest' ? asc(users.createdAt)
      : desc(users.createdAt);
    
    if (conditions.length > 0) {
      return db.select(adminUserColumns).from(users).where(and(...conditions)).orderBy(orderBy) as unknown as Promise<User[]>;
    }
    return db.select(adminUserColumns).from(users).orderBy(orderBy) as unknown as Promise<User[]>;
  }

  async setUserBlacklist(userId: string, blacklisted: boolean): Promise<User | undefined> {
    const [user] = await db.update(users).set({ isBlacklisted: blacklisted }).where(eq(users.id, userId)).returning();
    return user;
  }

  async setUserSuperAdmin(userId: string, isSuperAdmin: boolean): Promise<User | undefined> {
    const [user] = await db.update(users).set({ isSuperAdmin }).where(eq(users.id, userId)).returning();
    return user;
  }

  async getUnverifiedAdvocates(): Promise<User[]> {
    return db.select().from(users).where(
      and(eq(users.isAdvocate, true))
    ).orderBy(desc(users.createdAt));
  }

  async approveAdvocate(userId: string): Promise<User | undefined> {
    const [user] = await db.update(users)
      .set({ role: 'advocate', barCouncilAuditStatus: 'verified' })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async rejectAdvocate(userId: string, reason?: string): Promise<User | undefined> {
    const setData: Record<string, any> = {
      isAdvocate: false,
      barCouncilId: null,
      barCouncilAuditStatus: 'rejected',
    };
    if (reason) {
      setData.barCouncilExtractedData = JSON.stringify({ rejectionReason: reason });
    }
    const [user] = await db.update(users)
      .set(setData)
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async getAllTransactions(): Promise<(Transaction & { user?: { displayName: string | null; username: string; phone: string | null } })[]> {
    const txns = await db.select().from(transactions).orderBy(desc(transactions.createdAt)).limit(200);
    if (txns.length === 0) return [];
    const userIds = Array.from(new Set(txns.map(t => t.userId).filter(Boolean))) as string[];
    const userRows = userIds.length > 0
      ? await db.select({ id: users.id, displayName: users.displayName, username: users.username, phone: users.phone }).from(users).where(inArray(users.id, userIds))
      : [];
    const userMap = new Map(userRows.map(u => [u.id, u]));
    return txns.map(tx => ({ ...tx, user: tx.userId ? userMap.get(tx.userId) : undefined }));
  }

  async getSystemConfigs(): Promise<SystemConfig[]> {
    return db.select().from(systemConfig).orderBy(systemConfig.category, systemConfig.key);
  }

  async getSystemConfig(key: string): Promise<string | undefined> {
    const [config] = await db.select().from(systemConfig).where(eq(systemConfig.key, key));
    return config?.value;
  }

  async setSystemConfig(key: string, value: string, label?: string, category?: string): Promise<SystemConfig> {
    const existing = await db.select().from(systemConfig).where(eq(systemConfig.key, key));
    if (existing.length > 0) {
      const [updated] = await db.update(systemConfig)
        .set({ value, label: label || existing[0].label, category: category || existing[0].category, updatedAt: new Date() })
        .where(eq(systemConfig.key, key))
        .returning();
      return updated;
    }
    const [created] = await db.insert(systemConfig).values({ key, value, label, category: category || 'general' }).returning();
    return created;
  }

  async getWithdrawalRequests(status?: string): Promise<(WithdrawalRequest & { user?: User })[]> {
    const reqs = status 
      ? await db.select().from(withdrawalRequests).where(eq(withdrawalRequests.status, status)).orderBy(desc(withdrawalRequests.createdAt))
      : await db.select().from(withdrawalRequests).orderBy(desc(withdrawalRequests.createdAt));
    const result = [];
    for (const req of reqs) {
      const [user] = await db.select().from(users).where(eq(users.id, req.userId));
      result.push({ ...req, user });
    }
    return result;
  }

  async createWithdrawalRequest(userId: string, amount: number): Promise<WithdrawalRequest> {
    const [req] = await db.insert(withdrawalRequests).values({ userId, amount }).returning();
    return req;
  }

  async processWithdrawalRequest(id: string, status: string, reason?: string): Promise<WithdrawalRequest | undefined> {
    const [req] = await db.update(withdrawalRequests)
      .set({ status, reason, processedAt: new Date() })
      .where(eq(withdrawalRequests.id, id))
      .returning();
    return req;
  }

  async getReports(status?: string): Promise<(Report & { post?: ForumPost; reporter?: User })[]> {
    const reps = status
      ? await db.select().from(reports).where(eq(reports.status, status)).orderBy(desc(reports.createdAt))
      : await db.select().from(reports).orderBy(desc(reports.createdAt));
    const result = [];
    for (const rep of reps) {
      let post: ForumPost | undefined;
      let reporter: User | undefined;
      if (rep.postId) {
        [post] = await db.select().from(forumPosts).where(eq(forumPosts.id, rep.postId));
      }
      if (rep.reporterId) {
        [reporter] = await db.select().from(users).where(eq(users.id, rep.reporterId));
      }
      result.push({ ...rep, post, reporter });
    }
    return result;
  }

  async createReport(postId: string, reporterId: string, reason: string): Promise<Report> {
    const [report] = await db.insert(reports).values({ postId, reporterId, reason }).returning();
    return report;
  }

  async processReport(id: string, status: string, isFake: boolean, moderatorNote?: string): Promise<Report | undefined> {
    const [report] = await db.update(reports)
      .set({ status, isFake, moderatorNote })
      .where(eq(reports.id, id))
      .returning();
    return report;
  }

  async deleteForumPost(postId: string): Promise<boolean> {
    await db.delete(forumReplies).where(eq(forumReplies.postId, postId));
    const result = await db.delete(forumPosts).where(eq(forumPosts.id, postId)).returning();
    return result.length > 0;
  }

  async deleteForumReply(replyId: string): Promise<boolean> {
    const [reply] = await db.select().from(forumReplies).where(eq(forumReplies.id, replyId));
    if (!reply) return false;
    await db.delete(forumReplies).where(eq(forumReplies.id, replyId));
    if (reply.postId) {
      await db.update(forumPosts).set({ replyCount: sql`GREATEST(${forumPosts.replyCount} - 1, 0)` }).where(eq(forumPosts.id, reply.postId));
    }
    return true;
  }

  async getAllForumPostsAdmin(page: number, limit: number, filter?: string): Promise<{ posts: any[]; total: number }> {
    const conditions = [];
    if (filter === 'flagged') {
      conditions.push(eq(forumPosts.isFlagged, true));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const [countRow] = await db.select({ cnt: count() }).from(forumPosts).where(whereClause);
    const total = Number(countRow?.cnt || 0);
    const orderCols = filter === 'flagged'
      ? [desc(forumPosts.createdAt)]
      : [desc(forumPosts.isFlagged), desc(forumPosts.createdAt)];
    const posts = await db.select().from(forumPosts)
      .where(whereClause)
      .orderBy(...orderCols)
      .limit(limit)
      .offset((page - 1) * limit);
    const userIds = Array.from(new Set(posts.map(p => p.userId).filter(Boolean))) as string[];
    const allUsers = userIds.length > 0 ? await db.select().from(users).where(inArray(users.id, userIds)) : [];
    const userMap = new Map(allUsers.map(u => [u.id, u]));
    const postsWithUser = posts.map(p => {
      const u = p.userId ? userMap.get(p.userId) : undefined;
      return {
        ...p,
        author: u ? { id: u.id, displayName: u.displayName, phone: u.phone, isShadowBanned: u.isShadowBanned, isBlacklisted: u.isBlacklisted } : null,
      };
    });
    return { posts: postsWithUser, total };
  }

  async setShadowBan(userId: string, banned: boolean): Promise<User | undefined> {
    const [user] = await db.update(users).set({ isShadowBanned: banned }).where(eq(users.id, userId)).returning();
    return user;
  }

  async getShadowBannedUsers(): Promise<User[]> {
    return db.select().from(users).where(eq(users.isShadowBanned, true)).orderBy(desc(users.createdAt));
  }

  async flagForumPost(postId: string, flaggedWords: string): Promise<ForumPost | undefined> {
    const [post] = await db.update(forumPosts).set({ isFlagged: true, flaggedWords }).where(eq(forumPosts.id, postId)).returning();
    return post;
  }

  async flagForumReply(replyId: string, flaggedWords: string): Promise<ForumReply | undefined> {
    const [reply] = await db.update(forumReplies).set({ isFlagged: true, flaggedWords }).where(eq(forumReplies.id, replyId)).returning();
    return reply;
  }

  async getBadgeRequests(status?: string): Promise<(AdvocateBadgeRequest & { user?: User })[]> {
    const reqs = status
      ? await db.select().from(advocateBadgeRequests).where(eq(advocateBadgeRequests.status, status)).orderBy(desc(advocateBadgeRequests.createdAt))
      : await db.select().from(advocateBadgeRequests).orderBy(desc(advocateBadgeRequests.createdAt));
    const result = [];
    for (const req of reqs) {
      const [user] = await db.select().from(users).where(eq(users.id, req.userId));
      result.push({ ...req, user });
    }
    return result;
  }

  async createBadgeRequest(userId: string, badgeType: string, evidence?: string): Promise<AdvocateBadgeRequest> {
    const [req] = await db.insert(advocateBadgeRequests).values({ userId, badgeType, evidence }).returning();
    return req;
  }

  async processBadgeRequest(id: string, status: string): Promise<AdvocateBadgeRequest | undefined> {
    const [req] = await db.update(advocateBadgeRequests).set({ status }).where(eq(advocateBadgeRequests.id, id)).returning();
    return req;
  }

  async setKtsScore(userId: string, score: number): Promise<User | undefined> {
    const [user] = await db.update(users).set({ ktsScore: score }).where(eq(users.id, userId)).returning();
    return user;
  }

  async getAnalytics(): Promise<{
    totalUsers: number;
    totalAdvocates: number;
    totalGuests: number;
    totalTransactions: number;
    totalCreditsCirculation: number;
    districtData: { city: string; count: number }[];
    topAdvocates: User[];
    topCustomers: User[];
    recentUsers: User[];
  }> {
    const [
      [userCount],
      [advocateCount],
      [guestCount],
      [txCount],
      [creditsSum],
      recentUsers
    ] = await Promise.all([
      db.select({ count: count() }).from(users),
      db.select({ count: count() }).from(users).where(eq(users.isAdvocate, true)),
      db.select({ count: count() }).from(guestSessions),
      db.select({ count: count() }).from(transactions),
      db.select({ total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)` }).from(transactions),
      db.select().from(users).orderBy(desc(users.createdAt)).limit(10)
    ]);

    // Run secondary queries
    const [districtData, topAdvocates, topCustomers] = await Promise.all([
      db.select({
        city: users.city,
        count: count(),
      }).from(users).where(sql`${users.city} IS NOT NULL AND ${users.city} != ''`).groupBy(users.city).orderBy(desc(count())).limit(20),
      db.select().from(users).where(eq(users.isAdvocate, true)).orderBy(desc(users.ktsScore)).limit(10),
      db.select().from(users).where(eq(users.isAdvocate, false)).orderBy(desc(users.lockedCredits)).limit(10)
    ]);

    return {
      totalUsers: userCount.count,
      totalAdvocates: advocateCount.count,
      totalGuests: guestCount.count,
      totalTransactions: txCount.count,
      totalCreditsCirculation: Number(creditsSum.total),
      districtData: districtData.map(d => ({ city: d.city || 'Unknown', count: d.count })),
      topAdvocates,
      topCustomers,
      recentUsers,
    };
  }

  async awardKtsEvent(userId: string, type: string, points: number, description?: string, meta?: string): Promise<KtsEvent> {
    const [event] = await db.insert(ktsEvents).values({ userId, type, points, description, meta }).returning();
    await db.update(users)
      .set({
        ktsScore: sql`${users.ktsScore} + ${points}`,
        ktsMonthlyScore: sql`${users.ktsMonthlyScore} + ${points}`,
      })
      .where(eq(users.id, userId));
    return event;
  }

  async getKtsEvents(userId: string): Promise<KtsEvent[]> {
    return db.select().from(ktsEvents).where(eq(ktsEvents.userId, userId)).orderBy(desc(ktsEvents.createdAt));
  }

  async getKtsLeaderboard(monthly?: boolean): Promise<User[]> {
    const orderCol = monthly ? desc(users.ktsMonthlyScore) : desc(users.ktsScore);
    return db.select().from(users).where(eq(users.isAdvocate, true)).orderBy(orderCol).limit(20);
  }

  async resetMonthlyKts(): Promise<void> {
    await db.update(users).set({ ktsMonthlyScore: 0 });
  }

  async recordDailyLoginKts(userId: string): Promise<boolean> {
    const user = await this.getUser(userId);
    if (!user) return false;
    const today = new Date().toISOString().slice(0, 10);
    if (user.lastLoginKtsDate === today) return false;
    await db.update(users).set({ lastLoginKtsDate: today }).where(eq(users.id, userId));
    await this.awardKtsEvent(userId, 'daily_login', 5, 'Daily login bonus');
    return true;
  }

  async addLockedCredits(userId: string, amount: number, source: string, expiryMonths?: number): Promise<WalletLockedEntry> {
    const months = expiryMonths || 6;
    const expiresAt = new Date();
    expiresAt.setMonth(expiresAt.getMonth() + months);
    const [entry] = await db.insert(walletLockedEntries).values({
      userId, amount, remainingAmount: amount, source, expiresAt,
    }).returning();
    await db.update(users)
      .set({ lockedCredits: sql`${users.lockedCredits} + ${amount}` })
      .where(eq(users.id, userId));
    return entry;
  }

  async getActiveLockedEntries(userId: string): Promise<WalletLockedEntry[]> {
    const now = new Date();
    return db.select().from(walletLockedEntries)
      .where(and(
        eq(walletLockedEntries.userId, userId),
        sql`${walletLockedEntries.remainingAmount} > 0`,
        sql`${walletLockedEntries.expiresAt} > ${now}`,
      ))
      .orderBy(asc(walletLockedEntries.expiresAt));
  }

  async debitWalletPriority(userId: string, amount: number, description: string): Promise<{ success: boolean; message: string }> {
    const user = await this.getUser(userId);
    if (!user) return { success: false, message: 'User not found' };
    const totalAvailable = user.lockedCredits + user.withdrawableBalance;
    if (totalAvailable < amount) return { success: false, message: 'Insufficient balance' };

    let remaining = amount;
    const activeEntries = await this.getActiveLockedEntries(userId);

    for (const entry of activeEntries) {
      if (remaining <= 0) break;
      const deduct = Math.min(remaining, entry.remainingAmount);
      await db.update(walletLockedEntries)
        .set({ remainingAmount: entry.remainingAmount - deduct })
        .where(eq(walletLockedEntries.id, entry.id));
      remaining -= deduct;
    }

    if (remaining > 0) {
      await db.update(users)
        .set({ withdrawableBalance: sql`${users.withdrawableBalance} - ${remaining}` })
        .where(eq(users.id, userId));
    }

    await this.createTransaction(userId, 'debit', amount, description);
    await this.recalcLockedBalance(userId);

    return { success: true, message: 'Debited successfully' };
  }

  async expireLockedEntries(): Promise<number> {
    const now = new Date();
    const expired = await db.select().from(walletLockedEntries)
      .where(and(
        lt(walletLockedEntries.expiresAt, now),
        sql`${walletLockedEntries.remainingAmount} > 0`,
      ));

    if (expired.length === 0) return 0;

    await db.update(walletLockedEntries)
      .set({ remainingAmount: 0 })
      .where(and(
        lt(walletLockedEntries.expiresAt, now),
        sql`${walletLockedEntries.remainingAmount} > 0`,
      ));

    const userIds = Array.from(new Set(expired.map(e => e.userId)));
    for (const uid of userIds) {
      await this.recalcLockedBalance(uid);
    }

    return expired.length;
  }

  async recalcLockedBalance(userId: string): Promise<number> {
    const now = new Date();
    const [result] = await db.select({
      total: sql<number>`COALESCE(SUM(${walletLockedEntries.remainingAmount}), 0)`,
    }).from(walletLockedEntries)
      .where(and(
        eq(walletLockedEntries.userId, userId),
        sql`${walletLockedEntries.remainingAmount} > 0`,
        sql`${walletLockedEntries.expiresAt} > ${now}`,
      ));
    const newBalance = Number(result.total);
    await db.update(users).set({ lockedCredits: newBalance }).where(eq(users.id, userId));
    return newBalance;
  }

  async createReferral(referrerId: string, refereeId: string, deviceId?: string, ipAddress?: string): Promise<Referral> {
    const [referral] = await db.insert(referrals).values({ referrerId, refereeId, deviceId: deviceId || null, ipAddress: ipAddress || null }).returning();
    return referral;
  }

  async getReferralByReferee(refereeId: string): Promise<Referral | undefined> {
    const [referral] = await db.select().from(referrals).where(eq(referrals.refereeId, refereeId));
    return referral;
  }

  async grantReferralBonuses(referralId: string): Promise<void> {
    const [referral] = await db.select().from(referrals).where(eq(referrals.id, referralId));
    if (!referral) return;

    await db.update(users)
      .set({ withdrawableBalance: sql`${users.withdrawableBalance} + 40` })
      .where(eq(users.id, referral.referrerId));

    await this.addLockedCredits(referral.refereeId, 20, 'referral_bonus', 6);

    await db.update(referrals)
      .set({ referrerBonusGranted: true, refereeBonusGranted: true })
      .where(eq(referrals.id, referralId));
  }

  async extendReferrerValidity(referralId: string, days: number): Promise<void> {
    const [referral] = await db.select().from(referrals).where(eq(referrals.id, referralId));
    if (!referral) return;

    const [referrer] = await db.select().from(users).where(eq(users.id, referral.referrerId));
    if (!referrer) return;

    const currentValid = referrer.accountValidUntil || new Date();
    const newDate = new Date(currentValid);
    newDate.setDate(newDate.getDate() + days);

    await db.update(users)
      .set({ accountValidUntil: newDate })
      .where(eq(users.id, referral.referrerId));

    await db.update(referrals)
      .set({ validityExtended: true })
      .where(eq(referrals.id, referralId));
  }

  async getUserByReferralCode(code: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.referralCode, code));
    return user;
  }

  async addWithdrawableCredits(userId: string, amount: number): Promise<void> {
    await db.update(users)
      .set({ withdrawableBalance: sql`${users.withdrawableBalance} + ${amount}` })
      .where(eq(users.id, userId));
  }

  async markReferralBonusesGranted(referralId: string): Promise<void> {
    await db.update(referrals)
      .set({ referrerBonusGranted: true, refereeBonusGranted: true })
      .where(eq(referrals.id, referralId));
  }

  async getReferralLeaderboard(range: string, page: number, limit: number): Promise<{ leaderboard: any[]; total: number }> {
    let dateFilter: Date | null = null;
    const now = new Date();
    if (range === 'today') {
      dateFilter = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (range === '7d') {
      dateFilter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === 'month') {
      dateFilter = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    const conditions = dateFilter ? gte(referrals.createdAt, dateFilter) : undefined;

    const countResult = await db.select({ referrerId: referrals.referrerId, cnt: count() })
      .from(referrals)
      .where(conditions)
      .groupBy(referrals.referrerId);
    const total = countResult.length;

    const rows = await db.select({ referrerId: referrals.referrerId, cnt: count() })
      .from(referrals)
      .where(conditions)
      .groupBy(referrals.referrerId)
      .orderBy(desc(count()))
      .limit(limit)
      .offset((page - 1) * limit);

    const leaderboard = [];
    for (const row of rows) {
      const [user] = await db.select().from(users).where(eq(users.id, row.referrerId));
      leaderboard.push({
        user: user ? { id: user.id, displayName: user.displayName, phone: user.phone, referralCode: user.referralCode, role: user.role, isAdvocate: user.isAdvocate } : null,
        referralCount: Number(row.cnt),
      });
    }
    return { leaderboard, total };
  }

  async getReferralsByReferrer(referrerId: string): Promise<any[]> {
    const refs = await db.select().from(referrals).where(eq(referrals.referrerId, referrerId)).orderBy(desc(referrals.createdAt));
    const result = [];
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    for (const ref of refs) {
      const [referee] = await db.select().from(users).where(eq(users.id, ref.refereeId));
      result.push({
        ...ref,
        referee: referee ? {
          id: referee.id,
          displayName: referee.displayName,
          phone: referee.phone,
          createdAt: referee.createdAt,
          lastLoginAt: referee.lastLoginAt,
          isActive: referee.lastLoginAt ? new Date(referee.lastLoginAt) >= threeDaysAgo : false,
        } : null,
      });
    }
    return result;
  }

  async getReferralFraudFlags(referrerId: string): Promise<{ redFlags: any[]; yellowFlags: any[] }> {
    const refs = await db.select().from(referrals).where(eq(referrals.referrerId, referrerId));
    const deviceCounts: Record<string, number> = {};
    const ipDeviceMap: Record<string, Set<string>> = {};

    for (const ref of refs) {
      if (ref.deviceId) {
        deviceCounts[ref.deviceId] = (deviceCounts[ref.deviceId] || 0) + 1;
      }
      if (ref.ipAddress) {
        if (!ipDeviceMap[ref.ipAddress]) ipDeviceMap[ref.ipAddress] = new Set();
        ipDeviceMap[ref.ipAddress].add(ref.deviceId || 'unknown');
      }
    }

    const redFlags = Object.entries(deviceCounts)
      .filter(([_, cnt]) => cnt > 3)
      .map(([deviceId, cnt]) => ({ deviceId, count: cnt, reason: `Same device used for ${cnt} referrals (>3)` }));

    const yellowFlags = Object.entries(ipDeviceMap)
      .filter(([_, devices]) => devices.size > 5)
      .map(([ip, devices]) => ({ ipAddress: ip, deviceCount: devices.size, reason: `Same IP used by ${devices.size} different devices (>5)` }));

    return { redFlags, yellowFlags };
  }

  async getWithdrawalVerificationData(page: number, limit: number): Promise<{ withdrawals: any[]; total: number }> {
    const [countRow] = await db.select({ cnt: count() }).from(withdrawalRequests)
      .where(eq(withdrawalRequests.status, 'pending'));
    const total = Number(countRow?.cnt || 0);

    const paged = await db.select().from(withdrawalRequests)
      .where(eq(withdrawalRequests.status, 'pending'))
      .orderBy(desc(withdrawalRequests.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);

    const userIds = Array.from(new Set(paged.map(wr => wr.userId)));
    const allUsers = userIds.length > 0 ? await db.select().from(users).where(inArray(users.id, userIds)) : [];
    const userMap = new Map(allUsers.map(u => [u.id, u]));

    const result = [];
    for (const wr of paged) {
      const user = userMap.get(wr.userId);
      const referralsList = await this.getReferralsByReferrer(wr.userId);
      const fraudFlags = await this.getReferralFraudFlags(wr.userId);
      result.push({
        ...wr,
        user: user ? { id: user.id, displayName: user.displayName, phone: user.phone, referralCode: user.referralCode, withdrawableBalance: user.withdrawableBalance } : null,
        referrals: referralsList,
        fraudFlags,
      });
    }
    return { withdrawals: result, total };
  }

  async getOrCreateAnonId(userId: string): Promise<AnonId> {
    const [existing] = await db.select().from(anonIds).where(eq(anonIds.userId, userId));
    if (existing) return existing;

    const anonId = 'adv-' + String(Math.floor(Math.random() * 900) + 100);
    const masterId = randomUUID();
    const [created] = await db.insert(anonIds).values({ userId, anonId, masterId }).returning();
    return created;
  }

  async rotateAnonIds(): Promise<number> {
    const allIds = await db.select().from(anonIds);
    for (const entry of allIds) {
      const newAnonId = 'adv-' + String(Math.floor(Math.random() * 900) + 100);
      await db.update(anonIds)
        .set({ anonId: newAnonId, lastRotatedAt: new Date() })
        .where(eq(anonIds.id, entry.id));
    }
    return allIds.length;
  }

  async getAnonIdByAnonId(anonId: string): Promise<AnonId | undefined> {
    const [entry] = await db.select().from(anonIds).where(eq(anonIds.anonId, anonId));
    return entry;
  }

  async matchAdvocates(category: string, city?: string): Promise<(User & { anonId?: string })[]> {
    const now = new Date();
    const conditions = [
      eq(users.isAdvocate, true),
      or(
        sql`${users.leadFreezeUntil} IS NULL`,
        lt(users.leadFreezeUntil, now),
      ),
    ];
    if (city) {
      conditions.push(ilike(users.city, `%${city}%`));
    }
    const advocates = await db.select().from(users)
      .where(and(...conditions))
      .orderBy(desc(users.ktsScore))
      .limit(5);

    const result: (User & { anonId?: string })[] = [];
    for (const adv of advocates) {
      const [anon] = await db.select().from(anonIds).where(eq(anonIds.userId, adv.id));
      result.push({ ...adv, anonId: anon?.anonId });
    }
    return result;
  }

  async createLead(customerId: string, advocateId: string, anonId: string, category: string, query?: string): Promise<AdvocateLead> {
    const [lead] = await db.insert(advocateLeads).values({
      customerId, advocateId, anonId, category, customerQuery: query,
    }).returning();
    return lead;
  }

  async unlockLead(leadId: string, type: 'customer' | 'advocate'): Promise<AdvocateLead | undefined> {
    const setData = type === 'customer' ? { customerUnlocked: true } : { advocateUnlocked: true };
    const [lead] = await db.update(advocateLeads)
      .set(setData)
      .where(eq(advocateLeads.id, leadId))
      .returning();
    return lead;
  }

  async getLeads(userId: string, role: 'customer' | 'advocate'): Promise<(AdvocateLead & { customer?: User; advocate?: User })[]> {
    const condition = role === 'customer'
      ? eq(advocateLeads.customerId, userId)
      : eq(advocateLeads.advocateId, userId);
    const leads = await db.select().from(advocateLeads).where(condition).orderBy(desc(advocateLeads.createdAt));
    const result: (AdvocateLead & { customer?: User; advocate?: User })[] = [];
    for (const lead of leads) {
      const [customer] = await db.select().from(users).where(eq(users.id, lead.customerId));
      const [advocate] = await db.select().from(users).where(eq(users.id, lead.advocateId));
      result.push({ ...lead, customer, advocate });
    }
    return result;
  }

  async setLeadFreeze(userId: string, freezeUntil: Date | null): Promise<User | undefined> {
    const [user] = await db.update(users).set({ leadFreezeUntil: freezeUntil }).where(eq(users.id, userId)).returning();
    return user;
  }

  async getLeadFrozenAdvocates(): Promise<User[]> {
    const now = new Date();
    return db.select().from(users).where(
      and(eq(users.isAdvocate, true), sql`${users.leadFreezeUntil} > ${now}`)
    );
  }

  async getAuditQueue(): Promise<User[]> {
    return db.select().from(users).where(
      and(eq(users.isAdvocate, true), eq(users.barCouncilAuditStatus, 'pending'))
    ).orderBy(desc(users.createdAt));
  }

  async getVerificationRequests(type: 'advocate' | 'user', page: number, limit: number): Promise<{ requests: User[]; total: number }> {
    const condition = type === 'advocate'
      ? and(eq(users.isAdvocate, true), eq(users.barCouncilAuditStatus, 'pending'))
      : and(eq(users.isAdvocate, false), eq(users.profileCompleted, true), eq(users.role, 'customer'));
    const [countRow] = await db.select({ cnt: count() }).from(users).where(condition);
    const total = Number(countRow?.cnt || 0);
    const requests = await db.select().from(users)
      .where(condition)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);
    return { requests, total };
  }

  async setBarCouncilAuditStatus(userId: string, status: string, extractedData?: string): Promise<User | undefined> {
    const setData: Record<string, any> = { barCouncilAuditStatus: status };
    if (extractedData !== undefined) {
      setData.barCouncilExtractedData = extractedData;
    }
    const [user] = await db.update(users).set(setData).where(eq(users.id, userId)).returning();
    return user;
  }

  async completeCustomerProfile(userId: string, data: {
    firstName: string; fatherName: string; pincode: string; village: string;
    profileState: string; profileDistrict: string; profileTehsil?: string;
  }): Promise<User | undefined> {
    const [user] = await db.update(users).set({
      firstName: data.firstName,
      fatherName: data.fatherName,
      pincode: data.pincode,
      village: data.village,
      profileState: data.profileState,
      profileDistrict: data.profileDistrict,
      profileTehsil: data.profileTehsil || null,
      profileCompleted: true,
    }).where(eq(users.id, userId)).returning();
    return user;
  }

  async deleteUser(userId: string): Promise<boolean> {
    await db.delete(emergencyContacts).where(eq(emergencyContacts.userId, userId));
    await db.delete(transactions).where(eq(transactions.userId, userId));
    await db.delete(evidenceFiles).where(eq(evidenceFiles.userId, userId));
    await db.delete(ktsEvents).where(eq(ktsEvents.userId, userId));
    await db.delete(walletLockedEntries).where(eq(walletLockedEntries.userId, userId));
    await db.delete(forumReplies).where(eq(forumReplies.userId, userId));
    await db.delete(forumPosts).where(eq(forumPosts.userId, userId));
    const result = await db.delete(users).where(eq(users.id, userId)).returning();
    return result.length > 0;
  }

  async getLatestRegistrations(limit: number = 20): Promise<User[]> {
    return db.select().from(users).orderBy(desc(users.createdAt)).limit(limit);
  }

  async matchAdvocatesByCategory(category: string, sortBy: 'activity' | 'seniority' = 'activity'): Promise<User[]> {
    const conditions = [
      eq(users.isAdvocate, true),
      eq(users.isBlacklisted, false),
    ];
    if (category) {
      conditions.push(ilike(users.practiceAreas, `%${category}%`));
    }
    const orderCol = sortBy === 'seniority' ? asc(users.createdAt) : desc(users.ktsScore);

    let results = await db.select().from(users)
      .where(and(...conditions))
      .orderBy(orderCol)
      .limit(5);

    if (results.length === 0 && category) {
      results = await db.select().from(users)
        .where(and(eq(users.isAdvocate, true), eq(users.isBlacklisted, false)))
        .orderBy(orderCol)
        .limit(5);
    }

    return results;
  }

  async createAdvocateLead(customerId: string, advocateId: string, anonId: string, category: string, customerQuery: string): Promise<AdvocateLead> {
    const [lead] = await db.insert(advocateLeads).values({
      customerId, advocateId, anonId, category, customerQuery, customerUnlocked: true,
    }).returning();
    return lead;
  }

  async createLeadRequest(customerId: string, caseId: string, category: string, customerQuery: string, broadcastedTo: string[], isManual: boolean): Promise<LeadRequest> {
    const [req] = await db.insert(leadRequests).values({
      customerId, caseId, category, customerQuery, broadcastedTo, isManual,
    }).returning();
    return req;
  }

  async getLeadRequest(id: string): Promise<LeadRequest | undefined> {
    const [req] = await db.select().from(leadRequests).where(eq(leadRequests.id, id));
    return req;
  }

  async updateLeadRequestStatus(id: string, status: string, winnerId?: string): Promise<LeadRequest | undefined> {
    const updateData: any = { status };
    if (winnerId) updateData.winnerId = winnerId;
    if (status === "accepted" || status === "expired") updateData.resolvedAt = new Date();
    const [req] = await db.update(leadRequests).set(updateData).where(eq(leadRequests.id, id)).returning();
    return req;
  }

  async updateAdvocateLeadFields(leadId: string, data: Partial<{ leadRequestId: string; caseId: string; status: string }>): Promise<void> {
    await db.update(advocateLeads).set(data).where(eq(advocateLeads.id, leadId));
  }

  async updateAdvocateLeadByRequest(leadRequestId: string, advocateId: string, status: string): Promise<void> {
    const updateData: any = { status };
    if (status === "accepted") updateData.acceptedAt = new Date();
    await db.update(advocateLeads)
      .set(updateData)
      .where(and(
        eq(advocateLeads.leadRequestId, leadRequestId),
        eq(advocateLeads.advocateId, advocateId),
      ));
  }

  async getAdvocateLeadHistory(advocateId: string): Promise<AdvocateLead[]> {
    return db.select().from(advocateLeads)
      .where(eq(advocateLeads.advocateId, advocateId))
      .orderBy(desc(advocateLeads.createdAt))
      .limit(50);
  }

  async createChatRoom(caseId: string, customerId: string, advocateId: string, leadRequestId: string): Promise<ChatRoom> {
    const [room] = await db.insert(chatRooms).values({
      caseId, customerId, advocateId, leadRequestId,
    }).returning();
    return room;
  }

  async getChatRoom(id: string): Promise<ChatRoom | undefined> {
    const [room] = await db.select().from(chatRooms).where(eq(chatRooms.id, id));
    return room;
  }

  async getChatRoomsByUser(userId: string): Promise<ChatRoom[]> {
    return db.select().from(chatRooms)
      .where(or(
        eq(chatRooms.customerId, userId),
        eq(chatRooms.advocateId, userId),
      ))
      .orderBy(desc(chatRooms.createdAt));
  }

  async createChatMessage(roomId: string, senderId: string, content: string, messageType: string = "text"): Promise<ChatMessage> {
    const [msg] = await db.insert(chatMessages).values({
      roomId, senderId, content, messageType,
    }).returning();
    return msg;
  }

  async getChatMessages(roomId: string, limit: number = 50): Promise<ChatMessage[]> {
    return db.select().from(chatMessages)
      .where(eq(chatMessages.roomId, roomId))
      .orderBy(asc(chatMessages.createdAt))
      .limit(limit);
  }
  async updateChatRoomCallVerified(roomId: string, verified: string): Promise<ChatRoom | undefined> {
    const [room] = await db.update(chatRooms)
      .set({ callVerified: verified, callVerifiedAt: new Date() })
      .where(eq(chatRooms.id, roomId))
      .returning();
    return room;
  }

  async logDialerOpened(roomId: string): Promise<ChatRoom | undefined> {
    const [room] = await db.update(chatRooms)
      .set({ dialerOpenedAt: new Date() })
      .where(eq(chatRooms.id, roomId))
      .returning();
    return room;
  }

  async deductKtsScore(userId: string, points: number): Promise<void> {
    await db.update(users)
      .set({
        ktsScore: sql`GREATEST(0, ${users.ktsScore} - ${points})`,
        ktsMonthlyScore: sql`GREATEST(0, ${users.ktsMonthlyScore} - ${points})`,
      })
      .where(eq(users.id, userId));
  }

  async incrementConsecutiveIgnores(userId: string): Promise<number> {
    const [updated] = await db.update(users)
      .set({ consecutiveIgnores: sql`${users.consecutiveIgnores} + 1` })
      .where(eq(users.id, userId))
      .returning();
    return updated?.consecutiveIgnores ?? 0;
  }

  async resetConsecutiveIgnores(userId: string): Promise<void> {
    await db.update(users)
      .set({ consecutiveIgnores: 0 })
      .where(eq(users.id, userId));
  }

  async setUserOnlineStatus(userId: string, online: boolean): Promise<void> {
    await db.update(users)
      .set({ isOnline: online })
      .where(eq(users.id, userId));
  }

  async updateLeadRequestSummary(leadRequestId: string, summary: string): Promise<void> {
    await db.update(leadRequests)
      .set({ summary })
      .where(eq(leadRequests.id, leadRequestId));
  }

  async addLeadAttempt(leadRequestId: string, advocateId: string): Promise<void> {
    await db.update(leadRequests)
      .set({ attemptedBy: sql`array_append(COALESCE(${leadRequests.attemptedBy}, ARRAY[]::text[]), ${advocateId})` })
      .where(eq(leadRequests.id, leadRequestId));
  }

  async searchAdvocates(query: string, userPincode?: string): Promise<any[]> {
    const directNameAdvocates = await db.select().from(users).where(
      and(
        eq(users.isAdvocate, true),
        ilike(users.displayName, `%${query}%`)
      )
    ).orderBy(desc(users.ktsScore)).limit(10);

    if (directNameAdvocates.length > 0) {
      return directNameAdvocates.map(adv => ({
        id: adv.id,
        displayName: adv.displayName,
        category: adv.practiceAreas || "Legal Expert",
        isDirectNameMatch: true,
        pincodeMatch: !!(userPincode && adv.pincode && adv.pincode === userPincode),
        city: adv.city,
      })).sort((a, b) => (b.pincodeMatch ? 1 : 0) - (a.pincodeMatch ? 1 : 0));
    }

    const allAdvocates = await db.select().from(users).where(
      eq(users.isAdvocate, true)
    ).orderBy(desc(users.ktsScore)).limit(50);

    const lowerQuery = query.toLowerCase();
    const matched = allAdvocates.filter(adv => {
      const areas = adv.practiceAreas || "";
      const cityMatch = adv.city?.toLowerCase().includes(lowerQuery);
      const areaMatch = areas.toLowerCase().includes(lowerQuery);
      return cityMatch || areaMatch;
    });

    return matched.slice(0, 10).map(adv => ({
      id: adv.id,
      displayName: `Advocate ${adv.id.slice(0, 4)}`,
      category: adv.practiceAreas || "Legal Expert",
      isDirectNameMatch: false,
      pincodeMatch: !!(userPincode && adv.pincode && adv.pincode === userPincode),
      city: adv.city,
    })).sort((a, b) => (b.pincodeMatch ? 1 : 0) - (a.pincodeMatch ? 1 : 0));
  }

  async createNotification(userId: string, type: string, title: string, message: string, metadata?: string): Promise<Notification> {
    const [notif] = await db.insert(notifications).values({ userId, type, title, message, metadata }).returning();
    return notif;
  }

  async getNotifications(userId: string, limit: number = 50): Promise<Notification[]> {
    return db.select().from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit);
  }

  async getUnreadNotificationCount(userId: string): Promise<number> {
    const [result] = await db.select({ count: count() }).from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.read, false)));
    return result?.count || 0;
  }

  async markNotificationRead(id: string, userId: string): Promise<Notification | undefined> {
    const [notif] = await db.update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
      .returning();
    return notif;
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await db.update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.userId, userId), eq(notifications.read, false)));
  }

  async clearNotifications(userId: string): Promise<void> {
    await db.delete(notifications).where(eq(notifications.userId, userId));
  }

  async createAdvocateEditRequest(advocateId: string, requestText: string): Promise<AdvocateEditRequest> {
    const [req] = await db.insert(advocateEditRequests).values({
      advocateId,
      requestText,
    }).returning();
    return req;
  }

  async getAdvocateEditRequests(status?: string): Promise<(AdvocateEditRequest & { advocate?: User })[]> {
    const requests = status
      ? await db.select().from(advocateEditRequests).where(eq(advocateEditRequests.status, status)).orderBy(desc(advocateEditRequests.createdAt))
      : await db.select().from(advocateEditRequests).orderBy(desc(advocateEditRequests.createdAt));
    
    const results = [];
    for (const req of requests) {
      const [advocate] = await db.select().from(users).where(eq(users.id, req.advocateId));
      results.push({ ...req, advocate });
    }
    return results;
  }

  async getAdvocateEditRequestsByAdvocate(advocateId: string): Promise<AdvocateEditRequest[]> {
    return await db.select().from(advocateEditRequests)
      .where(eq(advocateEditRequests.advocateId, advocateId))
      .orderBy(desc(advocateEditRequests.createdAt));
  }

  async processAdvocateEditRequest(id: string, status: string, adminReason?: string): Promise<AdvocateEditRequest | undefined> {
    const [req] = await db.update(advocateEditRequests)
      .set({ status, adminReason: adminReason || null, updatedAt: new Date() })
      .where(eq(advocateEditRequests.id, id))
      .returning();
    return req;
  }

  async unlockAdvocateProfileEdit(advocateId: string): Promise<void> {
    const unlockUntil = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await db.update(users)
      .set({ profileEditUnlockedUntil: unlockUntil })
      .where(eq(users.id, advocateId));
  }

  async getAllUsersPaginated(page: number, limit: number, search?: string, filters?: { city?: string; role?: string; sort?: string }): Promise<{ users: User[]; total: number }> {
    const conditions = [];
    if (filters?.city) conditions.push(ilike(users.city, `%${filters.city}%`));
    if (filters?.role) conditions.push(eq(users.role, filters.role));
    if (search) {
      conditions.push(or(
        ilike(users.displayName, `%${search}%`),
        ilike(users.username, `%${search}%`),
        ilike(users.phone, `%${search}%`),
        ilike(users.email, `%${search}%`)
      ));
    }
    const orderBy = filters?.sort === 'name_asc' ? asc(users.displayName)
      : filters?.sort === 'name_desc' ? desc(users.displayName)
      : filters?.sort === 'oldest' ? asc(users.createdAt)
      : desc(users.createdAt);
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const [countRow] = await db.select({ cnt: count() }).from(users).where(whereClause);
    const total = Number(countRow?.cnt || 0);
    const rows = await db.select().from(users).where(whereClause).orderBy(orderBy).limit(limit).offset((page - 1) * limit);
    return { users: rows, total };
  }

  async getUnverifiedAdvocatesPaginated(page: number, limit: number, search?: string): Promise<{ advocates: User[]; total: number }> {
    const conditions: any[] = [eq(users.isAdvocate, true)];
    if (search) {
      conditions.push(or(
        ilike(users.displayName, `%${search}%`),
        ilike(users.username, `%${search}%`),
        ilike(users.phone, `%${search}%`),
        ilike(users.barCouncilId, `%${search}%`)
      ));
    }
    const whereClause = and(...conditions);
    const [countRow] = await db.select({ cnt: count() }).from(users).where(whereClause);
    const total = Number(countRow?.cnt || 0);
    const rows = await db.select().from(users).where(whereClause).orderBy(desc(users.createdAt)).limit(limit).offset((page - 1) * limit);
    return { advocates: rows, total };
  }

  async getTransactionById(id: string): Promise<Transaction | undefined> {
    const [tx] = await db.select().from(transactions).where(eq(transactions.id, id));
    return tx;
  }

  async updateTransactionStatus(id: string, status: string, adminNotes?: string): Promise<Transaction | undefined> {
    const updates: any = { status };
    if (adminNotes !== undefined) updates.adminNotes = adminNotes;
    const [tx] = await db.update(transactions).set(updates).where(eq(transactions.id, id)).returning();
    return tx;
  }

  async getAllTransactionsPaginated(page: number, limit: number, search?: string, statusFilter?: string): Promise<{ transactions: any[]; total: number }> {
    const conditions: any[] = [];
    if (statusFilter) conditions.push(eq(transactions.status, statusFilter));
    if (search) {
      const matchingUserIds = await db.select({ id: users.id }).from(users).where(or(
        ilike(users.displayName, `%${search}%`),
        ilike(users.phone, `%${search}%`)
      ));
      const userIdList = matchingUserIds.map(u => u.id);
      conditions.push(or(
        ilike(transactions.userId, `%${search}%`),
        ilike(transactions.description, `%${search}%`),
        ilike(transactions.type, `%${search}%`),
        ilike(transactions.txnId, `%${search}%`),
        ...(userIdList.length > 0 ? [inArray(transactions.userId, userIdList)] : [])
      ));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const [countRow] = await db.select({ cnt: count() }).from(transactions).where(whereClause);
    const total = Number(countRow?.cnt || 0);
    const txns = await db.select().from(transactions).where(whereClause).orderBy(desc(transactions.createdAt)).limit(limit).offset((page - 1) * limit);
    const txnUserIds = Array.from(new Set(txns.map(t => t.userId).filter(Boolean))) as string[];
    const userRows = txnUserIds.length > 0
      ? await db.select({ id: users.id, displayName: users.displayName, username: users.username, phone: users.phone }).from(users).where(inArray(users.id, txnUserIds))
      : [];
    const userMap = new Map(userRows.map(u => [u.id, u]));
    return { transactions: txns.map(tx => ({ ...tx, user: tx.userId ? userMap.get(tx.userId) : undefined })), total };
  }

  async getWithdrawalRequestsPaginated(page: number, limit: number, search?: string, status?: string): Promise<{ withdrawals: any[]; total: number }> {
    const conditions: any[] = [];
    if (status) conditions.push(eq(withdrawalRequests.status, status));
    if (search) {
      const matchingUserIds = await db.select({ id: users.id }).from(users).where(or(
        ilike(users.displayName, `%${search}%`),
        ilike(users.phone, `%${search}%`)
      ));
      const userIdList = matchingUserIds.map(u => u.id);
      conditions.push(or(
        ilike(withdrawalRequests.userId, `%${search}%`),
        ...(userIdList.length > 0 ? [inArray(withdrawalRequests.userId, userIdList)] : [])
      ));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const [countRow] = await db.select({ cnt: count() }).from(withdrawalRequests).where(whereClause);
    const total = Number(countRow?.cnt || 0);
    const reqs = await db.select().from(withdrawalRequests).where(whereClause).orderBy(desc(withdrawalRequests.createdAt)).limit(limit).offset((page - 1) * limit);
    const userIds = Array.from(new Set(reqs.map(r => r.userId)));
    const allUsers = userIds.length > 0 ? await db.select().from(users).where(inArray(users.id, userIds)) : [];
    const userMap = new Map(allUsers.map(u => [u.id, u]));
    return { withdrawals: reqs.map(r => ({ ...r, user: userMap.get(r.userId) })), total };
  }

  async getReportsPaginated(page: number, limit: number, search?: string, status?: string): Promise<{ reports: any[]; total: number }> {
    const conditions: any[] = [];
    if (status) conditions.push(eq(reports.status, status));
    if (search) {
      conditions.push(or(
        ilike(reports.reason, `%${search}%`),
        ilike(reports.reporterId, `%${search}%`),
        ilike(reports.postId, `%${search}%`)
      ));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const [countRow] = await db.select({ cnt: count() }).from(reports).where(whereClause);
    const total = Number(countRow?.cnt || 0);
    const reps = await db.select().from(reports).where(whereClause).orderBy(desc(reports.createdAt)).limit(limit).offset((page - 1) * limit);
    const result = [];
    for (const rep of reps) {
      let post: any;
      let reporter: any;
      if (rep.postId) {
        [post] = await db.select().from(forumPosts).where(eq(forumPosts.id, rep.postId));
      }
      if (rep.reporterId) {
        [reporter] = await db.select().from(users).where(eq(users.id, rep.reporterId));
      }
      result.push({ ...rep, post, reporter });
    }
    return { reports: result, total };
  }

  async getBadgeRequestsPaginated(page: number, limit: number, search?: string, status?: string): Promise<{ badges: any[]; total: number }> {
    const conditions: any[] = [];
    if (status) conditions.push(eq(advocateBadgeRequests.status, status));
    if (search) {
      conditions.push(or(
        ilike(advocateBadgeRequests.userId, `%${search}%`),
        ilike(advocateBadgeRequests.badgeType, `%${search}%`)
      ));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const [countRow] = await db.select({ cnt: count() }).from(advocateBadgeRequests).where(whereClause);
    const total = Number(countRow?.cnt || 0);
    const reqs = await db.select().from(advocateBadgeRequests).where(whereClause).orderBy(desc(advocateBadgeRequests.createdAt)).limit(limit).offset((page - 1) * limit);
    const userIds = Array.from(new Set(reqs.map(r => r.userId)));
    const allUsers = userIds.length > 0 ? await db.select().from(users).where(inArray(users.id, userIds)) : [];
    const userMap = new Map(allUsers.map(u => [u.id, u]));
    return { badges: reqs.map(r => ({ ...r, user: userMap.get(r.userId) })), total };
  }

  async getAdvocateEditRequestsPaginated(page: number, limit: number, search?: string, status?: string): Promise<{ requests: any[]; total: number }> {
    const conditions: any[] = [];
    if (status) conditions.push(eq(advocateEditRequests.status, status));
    if (search) {
      conditions.push(or(
        ilike(advocateEditRequests.requestText, `%${search}%`),
        ilike(advocateEditRequests.advocateId, `%${search}%`)
      ));
    }
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const [countRow] = await db.select({ cnt: count() }).from(advocateEditRequests).where(whereClause);
    const total = Number(countRow?.cnt || 0);
    const reqs = await db.select().from(advocateEditRequests).where(whereClause).orderBy(desc(advocateEditRequests.createdAt)).limit(limit).offset((page - 1) * limit);
    const advocateIds = Array.from(new Set(reqs.map(r => r.advocateId)));
    const allAdvocates = advocateIds.length > 0 ? await db.select().from(users).where(inArray(users.id, advocateIds)) : [];
    const userMap = new Map(allAdvocates.map(u => [u.id, u]));
    return { requests: reqs.map(r => ({ ...r, advocate: userMap.get(r.advocateId) })), total };
  }

  async updateChatRoomStatus(roomId: string, status: string): Promise<ChatRoom | undefined> {
    const [room] = await db.update(chatRooms).set({ status }).where(eq(chatRooms.id, roomId)).returning();
    return room;
  }

  async getKtsHistory(userId: string, limit: number, offset: number): Promise<{ rows: KtsHistory[]; total: number }> {
    const [countRow] = await db.select({ cnt: count() }).from(ktsHistory).where(eq(ktsHistory.userId, userId));
    const total = Number(countRow?.cnt || 0);
    const rows = await db.select().from(ktsHistory).where(eq(ktsHistory.userId, userId)).orderBy(desc(ktsHistory.createdAt)).limit(limit).offset(offset);
    return { rows, total };
  }

  async logKtsHistory(userId: string, eventType: string, points: number, description: string, relatedCaseId?: string, relatedUserId?: string, balanceBefore?: number, balanceAfter?: number): Promise<KtsHistory> {
    const [entry] = await db.insert(ktsHistory).values({
      userId, eventType, points, description,
      relatedCaseId: relatedCaseId || null,
      relatedUserId: relatedUserId || null,
      balanceBefore: balanceBefore || 0,
      balanceAfter: balanceAfter || 0,
    }).returning();
    return entry;
  }

  async checkAndIncrementAiUsage(userId: string | null, guestToken: string | null): Promise<{ allowed: boolean; remaining: number; limit: number; message?: string }> {
    if (userId) {
      const memberLimitStr = await this.getSystemConfig("member_daily_limit");
      const memberLimit = memberLimitStr ? parseInt(memberLimitStr) : 20;
      const user = await this.getUser(userId);
      if (!user) return { allowed: false, remaining: 0, limit: memberLimit, message: "User not found" };

      const today = new Date().toISOString().split('T')[0];
      if (user.aiUsesResetDate !== today) {
        await db.update(users).set({ dailyAiUses: 1, aiUsesResetDate: today }).where(eq(users.id, userId));
        return { allowed: true, remaining: memberLimit - 1, limit: memberLimit };
      }

      if (user.dailyAiUses >= memberLimit) {
        return { allowed: false, remaining: 0, limit: memberLimit, message: "Daily AI limit reached. Try again tomorrow!" };
      }

      await db.update(users).set({ dailyAiUses: user.dailyAiUses + 1 }).where(eq(users.id, userId));
      return { allowed: true, remaining: memberLimit - user.dailyAiUses - 1, limit: memberLimit };
    } else if (guestToken) {
      const guestLimitStr = await this.getSystemConfig("guest_ai_limit");
      const guestLimit = guestLimitStr ? parseInt(guestLimitStr) : 50;
      const session = await this.getGuestSession(guestToken);
      if (!session) return { allowed: false, remaining: 0, limit: guestLimit, message: "Invalid session" };

      if (session.actionsCount >= guestLimit) {
        return { allowed: false, remaining: 0, limit: guestLimit, message: "Guest limit reached. Please login to continue." };
      }

      await db.update(guestSessions).set({ actionsCount: session.actionsCount + 1 }).where(eq(guestSessions.sessionToken, guestToken));
      return { allowed: true, remaining: guestLimit - session.actionsCount - 1, limit: guestLimit };
    }

    return { allowed: false, remaining: 0, limit: 0, message: "Authentication required" };
  }
}

export const storage = new DatabaseStorage();
