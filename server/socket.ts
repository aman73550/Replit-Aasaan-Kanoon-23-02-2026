import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import { storage } from "./storage";
import { log } from "./index";

let io: Server;

const advocatePool = new Map<string, Set<string>>();
const userPool = new Map<string, Set<string>>();
const leadLocks = new Map<string, boolean>();
const rateLimiter = new Map<string, { count: number; resetAt: number }>();
const callVerificationTimers = new Map<string, ReturnType<typeof setTimeout>>();

const MAX_SOCKETS_PER_USER = 3;
const RATE_LIMIT_WINDOW = 10_000;
const RATE_LIMIT_MAX = 20;
const HEARTBEAT_INTERVAL = 25_000;
const HEARTBEAT_TIMEOUT = 60_000;
const LEAD_EXPIRY_MS = 5 * 60_000;
const CALL_VERIFICATION_MS = 15 * 60 * 1000;
const IDLE_TIMEOUT_MS = 5 * 60 * 1000;

const idleTimers = new Map<string, ReturnType<typeof setTimeout>>();

function resetIdleTimer(socketId: string, socket: any) {
  const existing = idleTimers.get(socketId);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    idleTimers.delete(socketId);
    socket.emit("idle_disconnect", { reason: "5 min se koi activity nahi thi. Reconnect karein." });
    socket.disconnect(true);
  }, IDLE_TIMEOUT_MS);
  idleTimers.set(socketId, timer);
}

function clearIdleTimer(socketId: string) {
  const existing = idleTimers.get(socketId);
  if (existing) clearTimeout(existing);
  idleTimers.delete(socketId);
}

export function getIO(): Server {
  return io;
}

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  let entry = rateLimiter.get(userId);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_LIMIT_WINDOW };
    rateLimiter.set(userId, entry);
  }
  entry.count++;
  return entry.count > RATE_LIMIT_MAX;
}

function addToPool(pool: Map<string, Set<string>>, userId: string, socketId: string): boolean {
  let sockets = pool.get(userId);
  if (!sockets) {
    sockets = new Set();
    pool.set(userId, sockets);
  }
  if (sockets.size >= MAX_SOCKETS_PER_USER) {
    return false;
  }
  sockets.add(socketId);
  return true;
}

function removeFromPool(pool: Map<string, Set<string>>, userId: string, socketId: string) {
  const sockets = pool.get(userId);
  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size === 0) pool.delete(userId);
  }
}

function getPoolStats() {
  return {
    totalAdvocates: advocatePool.size,
    totalUsers: userPool.size,
    totalAdvocateSockets: Array.from(advocatePool.values()).reduce((sum, s) => sum + s.size, 0),
    totalUserSockets: Array.from(userPool.values()).reduce((sum, s) => sum + s.size, 0),
    connectedClients: io ? io.engine.clientsCount : 0,
  };
}

export function setupSocket(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: { origin: "*" },
    path: "/socket.io",
    pingInterval: HEARTBEAT_INTERVAL,
    pingTimeout: HEARTBEAT_TIMEOUT,
    maxHttpBufferSize: 1e6,
    connectTimeout: 10_000,
    allowEIO3: false,
    perMessageDeflate: {
      threshold: 1024,
    },
    transports: ["websocket", "polling"],
  });

  io.use((socket, next) => {
    const userId = socket.handshake.query.userId as string;
    if (!userId || typeof userId !== "string" || userId.length > 128) {
      return next(new Error("Invalid userId"));
    }
    next();
  });

  io.on("connection", (socket: Socket) => {
    const userId = socket.handshake.query.userId as string;
    const role = socket.handshake.query.role as string;

    const added = addToPool(userPool, userId, socket.id);
    if (!added) {
      socket.emit("error_msg", { message: "Too many connections. Close other tabs." });
      socket.disconnect(true);
      return;
    }

    socket.join(`user:${userId}`);
    resetIdleTimer(socket.id, socket);

    socket.onAny(() => {
      resetIdleTimer(socket.id, socket);
    });

    if (role === "advocate") {
      addToPool(advocatePool, userId, socket.id);
      socket.join("advocates");
      storage.setUserOnlineStatus(userId, true).catch(() => {});
    }

    socket.on("register_advocate", (data: { userId: string }) => {
      if (!data.userId || isRateLimited(userId)) return;
      addToPool(advocatePool, data.userId, socket.id);
      socket.join("advocates");
      socket.join(`user:${data.userId}`);
      storage.setUserOnlineStatus(data.userId, true).catch(() => {});
    });

    socket.on("set_online_status", (data: { online: boolean }) => {
      if (isRateLimited(userId)) return;
      storage.setUserOnlineStatus(userId, !!data.online).catch(() => {});
    });

    socket.on("lead_attempt", async (data: { leadRequestId: string }) => {
      if (!data.leadRequestId || isRateLimited(userId)) return;
      try {
        await storage.addLeadAttempt(data.leadRequestId, userId);
        await storage.resetConsecutiveIgnores(userId);
      } catch {}
    });

    socket.on("call_verification_response", async (data: { chatRoomId: string; verified: boolean }) => {
      if (!data.chatRoomId || isRateLimited(userId)) return;
      try {
        const room = await storage.getChatRoom(data.chatRoomId);
        if (!room || room.customerId !== userId) return;
        if (room.callVerified !== "pending") return;

        if (data.verified) {
          await storage.updateChatRoomCallVerified(data.chatRoomId, "yes");
          io.to(`chat:${data.chatRoomId}`).emit("call_verified", { verified: true });
        } else {
          await storage.updateChatRoomCallVerified(data.chatRoomId, "no");
          await storage.deductKtsScore(room.advocateId, 10);
          await storage.createChatMessage(
            data.chatRoomId,
            "system",
            "⚠️ Warning: Advocate ne 15 minute ke andar call nahi kiya. -10 KTS penalty lagi hai.",
            "system"
          );
          io.to(`chat:${data.chatRoomId}`).emit("call_verified", { verified: false });
          io.to(`user:${room.advocateId}`).emit("kts_penalty", {
            points: -10,
            reason: "Customer ne confirm kiya ki aapne call nahi kiya. -10 KTS penalty.",
          });
          log(`Advocate ${room.advocateId} penalized -10 KTS for no-call in chat ${data.chatRoomId}`, "socket");
        }
      } catch (err: any) {
        log(`Call verification error: ${err.message}`, "socket");
      }
    });

    socket.on("join_chat", (data: { roomId: string }) => {
      if (!data.roomId || isRateLimited(userId)) return;
      socket.join(`chat:${data.roomId}`);
    });

    socket.on("leave_chat", (data: { roomId: string }) => {
      if (!data.roomId) return;
      socket.leave(`chat:${data.roomId}`);
    });

    socket.on("ping_alive", () => {
      socket.emit("pong_alive", { ts: Date.now() });
    });

    socket.on("disconnect", (reason) => {
      clearIdleTimer(socket.id);
      removeFromPool(userPool, userId, socket.id);
      const hadAdvocateSockets = advocatePool.has(userId);
      removeFromPool(advocatePool, userId, socket.id);
      if (hadAdvocateSockets && !advocatePool.has(userId)) {
        storage.setUserOnlineStatus(userId, false).catch(() => {});
      }
    });

    socket.on("error", () => {
      removeFromPool(userPool, userId, socket.id);
      removeFromPool(advocatePool, userId, socket.id);
    });
  });

  setInterval(() => {
    const now = Date.now();
    Array.from(rateLimiter.entries()).forEach(([key, entry]) => {
      if (now > entry.resetAt) rateLimiter.delete(key);
    });
  }, 30_000);

  setInterval(() => {
    const stats = getPoolStats();
    if (stats.connectedClients > 0) {
      log(`[pool] advocates=${stats.totalAdvocates} (${stats.totalAdvocateSockets} sockets), users=${stats.totalUsers} (${stats.totalUserSockets} sockets), total=${stats.connectedClients}`, "socket");
    }
  }, 120_000);

  log("Socket.IO server initialized (pooled, rate-limited)", "socket");
  return io;
}

export function generateCaseId(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `#AK-REG-${num}`;
}

export function isAdvocateOnline(advocateId: string): boolean {
  return advocatePool.has(advocateId);
}

async function penalizeIgnorers(leadRequestId: string, broadcastedTo: string[], winnerId?: string) {
  if (!io) return;
  try {
    const leadRequest = await storage.getLeadRequest(leadRequestId);
    const attemptedBy = leadRequest?.attemptedBy || [];

    const ignorers = broadcastedTo.filter(id => {
      if (id === winnerId) return false;
      if (attemptedBy.includes(id)) return false;
      return true;
    });

    for (const ignorerId of ignorers) {
      await storage.deductKtsScore(ignorerId, 5);
      const ignoreCount = await storage.incrementConsecutiveIgnores(ignorerId);

      io.to(`user:${ignorerId}`).emit("kts_penalty", {
        points: -5,
        reason: "Aapne ek live case ignore kiya hai jiske karan -5 KTS points kaate gaye hain. Agar aap available nahi hain, toh kripya khud ko 'Offline' karein.",
      });

      if (ignoreCount >= 3) {
        await storage.setUserOnlineStatus(ignorerId, false);
        io.to(`user:${ignorerId}`).emit("auto_offline", {
          reason: "Aapne lagatar 3 leads ignore kiye hain. Aapko automatically 'Offline' kar diya gaya hai.",
        });
        log(`Advocate ${ignorerId} auto-offlined after ${ignoreCount} consecutive ignores`, "socket");
      }

      log(`Advocate ${ignorerId} penalized -5 KTS for ignoring lead ${leadRequestId}`, "socket");
    }
  } catch (err: any) {
    log(`Ignorer penalty error: ${err.message}`, "socket");
  }
}

function scheduleCallVerification(chatRoomId: string, customerId: string) {
  if (callVerificationTimers.has(chatRoomId)) return;

  const timer = setTimeout(async () => {
    callVerificationTimers.delete(chatRoomId);
    try {
      const room = await storage.getChatRoom(chatRoomId);
      if (!room || room.callVerified !== "pending") return;

      io.to(`user:${customerId}`).emit("call_verification_prompt", {
        chatRoomId,
        advocateId: room.advocateId,
        message: "Kya Advocate ka call aaya?",
      });
      log(`Call verification prompt sent for chat ${chatRoomId}`, "socket");
    } catch (err: any) {
      log(`Verification schedule error: ${err.message}`, "socket");
    }
  }, CALL_VERIFICATION_MS);

  callVerificationTimers.set(chatRoomId, timer);
}

export async function broadcastLeadToAdvocates(
  leadRequestId: string,
  customerId: string,
  category: string,
  customerQuery: string,
  targetAdvocateIds: string[],
  caseId: string,
  isManual: boolean,
  summary?: string,
) {
  if (!io) return;

  const onlineTargets = targetAdvocateIds.filter(id => advocatePool.has(id));
  const payload = {
    leadRequestId,
    caseId,
    category,
    customerQuery: customerQuery.slice(0, 100),
    summary: summary || `${category} Case - "${customerQuery.slice(0, 60)}..."`,
    isManual,
    timestamp: Date.now(),
  };

  const createOps = targetAdvocateIds.map(async (advocateId) => {
    const leadRecord = await storage.createAdvocateLead(
      customerId,
      advocateId,
      `adv-${advocateId.slice(-3)}`,
      category,
      customerQuery,
    );
    await storage.updateAdvocateLeadFields(leadRecord.id, {
      leadRequestId,
      caseId,
      status: "pending",
    });
  });
  await Promise.all(createOps);

  for (const advocateId of targetAdvocateIds) {
    io.to(`user:${advocateId}`).emit("lead_alert", payload);
  }

  log(`Lead ${caseId} broadcasted to ${targetAdvocateIds.length} advocates (${onlineTargets.length} online)`, "socket");

  setTimeout(async () => {
    const locked = leadLocks.get(leadRequestId);
    if (!locked) {
      await storage.updateLeadRequestStatus(leadRequestId, "expired");
      await storage.addLockedCredits(customerId, 15, `Refund: Lead ${caseId} expired - no advocates accepted`);
      for (const advocateId of targetAdvocateIds) {
        io.to(`user:${advocateId}`).emit("cancel_lead", { leadRequestId, reason: "expired" });
      }
      io.to(`user:${customerId}`).emit("lead_expired", { leadRequestId, caseId, refunded: true });

      await penalizeIgnorers(leadRequestId, targetAdvocateIds);

      leadLocks.delete(leadRequestId);
      log(`Lead ${caseId} expired - customer refunded 15 AK`, "socket");
    }
  }, LEAD_EXPIRY_MS);
}

export async function handleLeadAccept(
  leadRequestId: string,
  advocateId: string,
): Promise<{ success: boolean; message: string; caseId?: string; chatRoomId?: string }> {
  if (leadLocks.get(leadRequestId)) {
    return { success: false, message: "Lead already taken by another advocate" };
  }

  leadLocks.set(leadRequestId, true);

  try {
    await storage.addLeadAttempt(leadRequestId, advocateId);

    const leadRequest = await storage.getLeadRequest(leadRequestId);
    if (!leadRequest) {
      leadLocks.delete(leadRequestId);
      return { success: false, message: "Lead request not found" };
    }

    if (leadRequest.status !== "broadcasting") {
      leadLocks.delete(leadRequestId);
      return { success: false, message: "Lead already resolved" };
    }

    const debitResult = await storage.debitWalletPriority(advocateId, 30, `Lead accepted - ${leadRequest.category} case ${leadRequest.caseId}`);
    if (!debitResult.success) {
      leadLocks.delete(leadRequestId);
      return { success: false, message: "Insufficient AK Credits (30 required)" };
    }

    await storage.updateLeadRequestStatus(leadRequestId, "accepted", advocateId);

    const chatRoom = await storage.createChatRoom(
      leadRequest.caseId,
      leadRequest.customerId,
      advocateId,
      leadRequestId,
    );

    await storage.resetConsecutiveIgnores(advocateId);

    const otherAdvocates = (leadRequest.broadcastedTo || []).filter(id => id !== advocateId);
    const cancelOps = otherAdvocates.map(async (otherId) => {
      io.to(`user:${otherId}`).emit("cancel_lead", { leadRequestId, reason: "taken" });
      await storage.updateAdvocateLeadByRequest(leadRequestId, otherId, "missed");
    });
    await Promise.all(cancelOps);

    await penalizeIgnorers(leadRequestId, leadRequest.broadcastedTo || [], advocateId);

    await storage.updateAdvocateLeadByRequest(leadRequestId, advocateId, "accepted");

    const [customer, advocate] = await Promise.all([
      storage.getUser(leadRequest.customerId),
      storage.getUser(advocateId),
    ]);

    io.to(`user:${leadRequest.customerId}`).emit("lead_accepted", {
      leadRequestId,
      caseId: leadRequest.caseId,
      chatRoomId: chatRoom.id,
      advocateName: advocate?.displayName || "Advocate",
      advocatePhone: advocate?.phone,
    });

    io.to(`user:${advocateId}`).emit("lead_won", {
      leadRequestId,
      caseId: leadRequest.caseId,
      chatRoomId: chatRoom.id,
      customerName: customer?.displayName || "User",
      customerPhone: customer?.phone,
      callDeadlineMs: CALL_VERIFICATION_MS,
    });

    scheduleCallVerification(chatRoom.id, leadRequest.customerId);

    log(`Lead ${leadRequest.caseId} accepted by advocate ${advocateId}`, "socket");

    return {
      success: true,
      message: "Lead accepted successfully",
      caseId: leadRequest.caseId,
      chatRoomId: chatRoom.id,
    };
  } catch (err: any) {
    leadLocks.delete(leadRequestId);
    return { success: false, message: err.message || "Failed to accept lead" };
  }
}
