import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertUserSchema, loginSchema, insertForumPostSchema, insertForumReplySchema, phoneCheckSchema, otpVerifySchema, profileCompleteSchema, advocateRegistrationSchema, deedWriterRegistrationSchema, insertEmergencyContactSchema, insertEvidenceFileSchema } from "@shared/schema";
import { randomUUID } from "crypto";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import sharp from "sharp";
import { gemini, generateText, generateTextWithHistory, generateTextStream, DEFAULT_MODEL } from "./lib/gemini";
import { broadcastLeadToAdvocates, handleLeadAccept, generateCaseId, getIO, isAdvocateOnline } from "./socket";
import { sanitizeForumText } from "./sanitize";
import { scanForProfanity } from "./profanityFilter";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string): Promise<boolean> {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

const otpStore = new Map<string, { otp: string; expiresAt: number }>();

setInterval(() => {
  const now = Date.now();
  Array.from(otpStore.entries()).forEach(([k, v]) => {
    if (now >= v.expiresAt) otpStore.delete(k);
  });
  Array.from(responseCache.entries()).forEach(([k, v]) => {
    if (now >= v.expiry) responseCache.delete(k);
  });
}, 300000);

const MAX_CACHE_SIZE = 200;
const responseCache = new Map<string, { data: any; expiry: number }>();
function getCached(key: string): any | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiry) { responseCache.delete(key); return null; }
  return entry.data;
}
function setCache(key: string, data: any, ttlMs: number = 300000) {
  if (responseCache.size >= MAX_CACHE_SIZE) {
    const now = Date.now();
    Array.from(responseCache.entries()).forEach(([k, v]) => {
      if (now >= v.expiry) responseCache.delete(k);
    });
    if (responseCache.size >= MAX_CACHE_SIZE) {
      const oldest = Array.from(responseCache.keys())[0];
      if (oldest) responseCache.delete(oldest);
    }
  }
  responseCache.set(key, { data, expiry: Date.now() + ttlMs });
}
function invalidateCache(prefix: string) {
  Array.from(responseCache.keys()).forEach(key => {
    if (key.startsWith(prefix)) responseCache.delete(key);
  });
}

function stripUserForAdmin(user: any): any {
  if (!user) return user;
  const { password, bciPhotoUrl, ...rest } = user;
  return { ...rest, hasBciPhoto: !!bciPhotoUrl, profilePhotoUrl: user.profilePhotoUrl || null };
}

function stripUsersForAdmin(users: any[]): any[] {
  return users.map(stripUserForAdmin);
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  const aiLimitDefaults = [
    { key: 'guest_ai_limit', value: '50', label: 'Guest AI Lifetime Limit', category: 'limits' },
    { key: 'member_daily_limit', value: '20', label: 'Member Daily AI Limit', category: 'limits' },
  ];
  for (const d of aiLimitDefaults) {
    const existing = await storage.getSystemConfig(d.key);
    if (!existing) {
      await storage.setSystemConfig(d.key, d.value, d.label, d.category);
    }
  }

  // === Public Theme Config ===
  app.get("/api/theme-config", async (_req, res) => {
    try {
      const configs = await storage.getSystemConfigs();
      const themeConfigs = configs.filter(c => c.category === 'theme');
      const result: Record<string, string> = {};
      themeConfigs.forEach(c => { result[c.key] = c.value; });
      res.json(result);
    } catch (e: any) {
      res.json({});
    }
  });

  // === Guest Session ===
  app.post("/api/guest/session", async (_req, res) => {
    try {
      const token = randomUUID();
      const session = await storage.createGuestSession(token);
      res.json({ token: session.sessionToken, actionsCount: session.actionsCount, maxActions: session.maxActions });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/guest/session/:token", async (req, res) => {
    try {
      const session = await storage.getGuestSession(req.params.token);
      if (!session) return res.status(404).json({ message: "Session not found" });
      res.json({ actionsCount: session.actionsCount, maxActions: session.maxActions });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/guest/action/:token", async (req, res) => {
    try {
      const result = await storage.incrementGuestAction(req.params.token);
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === OTP Auth Flow ===
  app.post("/api/auth/send-otp", async (req, res) => {
    try {
      const parsed = phoneCheckSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Please enter a valid 10-digit mobile number" });
      }
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      otpStore.set(parsed.data.phone, { otp, expiresAt: Date.now() + 5 * 60 * 1000 });
      console.log(`[MOCK OTP] Phone: ${parsed.data.phone}, OTP: ${otp}`);

      // Auto-seed safety limit if not exists
      const existingLimit = await storage.getSystemConfig("safety_guest_limit");
      if (!existingLimit) {
        await storage.setSystemConfig("safety_guest_limit", "20", "Max Safety Actions for Guests", "limits");
      }

      res.json({ success: true, message: "OTP sent successfully", mockOtp: otp });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/auth/verify-otp", async (req, res) => {
    try {
      const parsed = otpVerifySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input" });
      }

      const stored = otpStore.get(parsed.data.phone);
      if (!stored || stored.otp !== parsed.data.otp) {
        return res.status(401).json({ message: "Invalid OTP" });
      }
      if (Date.now() > stored.expiresAt) {
        otpStore.delete(parsed.data.phone);
        return res.status(401).json({ message: "OTP expired. Please request a new one." });
      }

      otpStore.delete(parsed.data.phone);

      const existingUsers = await storage.getUsersByPhone(parsed.data.phone);

      if (existingUsers.length === 0) {
        return res.json({
          verified: true,
          status: "new_user",
          phone: parsed.data.phone,
        });
      }

      const roles = existingUsers.map(u => u.role);
      const hasBoth = roles.includes("both") || (roles.includes("customer") && roles.includes("advocate"));

      if (hasBoth || existingUsers.length > 1) {
        return res.json({
          verified: true,
          status: "dual_role",
          phone: parsed.data.phone,
          roles: ["customer", "advocate"],
        });
      }

      const user = existingUsers[0];
      const { password, ...safeUser } = user;
      return res.json({
        verified: true,
        status: "single_role",
        phone: parsed.data.phone,
        role: user.role,
        user: safeUser,
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/auth/complete-profile", async (req, res) => {
    try {
      const parsed = profileCompleteSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
      }

      const { phone, displayName, city, role } = parsed.data;
      const isAdvocateRole = role === "advocate" || role === "both";
      const isDeedWriterRole = role === "deed_writer";
      const username = isAdvocateRole ? `adv_${phone}` : isDeedWriterRole ? `dw_${phone}` : `user_${phone}`;
      const dummyPassword = await hashPassword(randomUUID());

      const existing = await storage.getUserByUsername(username);
      if (existing) {
        return res.status(409).json({ message: "Account already exists for this number" });
      }

      const user = await storage.createUser({
        username,
        password: dummyPassword,
        displayName: displayName || (isAdvocateRole ? `Advocate ${phone.slice(-4)}` : isDeedWriterRole ? `Deed Writer ${phone.slice(-4)}` : `User ${phone.slice(-4)}`),
        phone,
        city: city || "",
        role,
      });

      if (isAdvocateRole) {
        const masterId = `AK-ADV-${randomUUID().slice(0, 8).toUpperCase()}`;
        await storage.updateUser(user.id, {
          isAdvocate: true,
          advocateId: masterId,
          ktsScore: 0,
        });
      }

      if (isDeedWriterRole) {
        const masterId = `AK-DW-${randomUUID().slice(0, 8).toUpperCase()}`;
        await storage.updateUser(user.id, {
          isDeedWriter: true,
          advocateId: masterId,
          ktsScore: 0,
        });
      }

      await storage.createTransaction(user.id, "bonus", 20, `Welcome bonus - 20 AK Credits${isAdvocateRole ? ' (Advocate)' : ''}`);

      const updatedUser = await storage.getUser(user.id);
      if (!updatedUser) {
        return res.status(500).json({ message: "Failed to create user" });
      }
      const { password: _, ...safeUser } = updatedUser;
      res.status(201).json(safeUser);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/auth/login-as-role", async (req, res) => {
    try {
      const { phone, role } = req.body;
      if (!phone || !role) {
        return res.status(400).json({ message: "Phone and role required" });
      }

      const existingUsers = await storage.getUsersByPhone(phone);
      const user = existingUsers.find(u => u.role === role || u.role === "both");

      if (!user) {
        return res.status(404).json({ message: "No matching profile found" });
      }

      const { password, ...safeUser } = user;
      res.json(safeUser);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Advocate Registration & Bar Council Scan ===
  app.post("/api/advocate/scan-bar-council", async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ message: "No image data provided" });
      }

      try {
        const response = await gemini.models.generateContent({
          model: DEFAULT_MODEL,
          contents: [{
            role: "user",
            parts: [
              {
                inlineData: {
                  data: imageBase64,
                  mimeType: mimeType || "image/jpeg",
                },
              },
              {
                text: "This is a Bar Council of India ID card or enrollment certificate. Extract the advocate's full name and Bar Council registration/enrollment number. Return ONLY a JSON object with keys 'name' and 'barCouncilId'. Example: {\"name\": \"Ramesh Kumar\", \"barCouncilId\": \"UP/1234/2020\"}. If you cannot extract, return {\"name\": \"\", \"barCouncilId\": \"\"}.",
              },
            ],
          }],
        });

        const text = response.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const jsonMatch = text.match(/\{[\s\S]*?\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return res.json({
            success: !!(parsed.name || parsed.barCouncilId),
            name: parsed.name || "",
            barCouncilId: parsed.barCouncilId || "",
          });
        }
        return res.json({ success: false, name: "", barCouncilId: "" });
      } catch (aiError: any) {
        console.error("[bar-council-scan] AI error:", aiError?.message || aiError);
        return res.json({ success: false, name: "", barCouncilId: "", message: "AI scan unavailable" });
      }
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/advocate/register", async (req, res) => {
    try {
      const parsed = advocateRegistrationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
      }

      const { phone, displayName, city, barCouncilId, barCouncilName, practiceLevel, practiceState, practiceDistrict, practiceTehsil, practiceAreas, bciPhotoData } = parsed.data;

      const verificationMode = await storage.getSystemConfig("verification_mode");
      const auditStatus = verificationMode === "ai" ? "verified" : "pending";

      const existingUsers = await storage.getUsersByPhone(phone);
      const existing = existingUsers.find(u => u.role === 'advocate' || u.role === 'both') || existingUsers[0];
      if (existing) {
        const masterId = existing.advocateId || `AK-ADV-${randomUUID().slice(0, 8).toUpperCase()}`;
        await storage.updateUser(existing.id, {
          displayName: barCouncilName || displayName || existing.displayName,
          city: `${practiceDistrict}, ${practiceState}`,
          isAdvocate: true,
          barCouncilId,
          barCouncilAuditStatus: auditStatus,
          advocateId: masterId,
          practiceLevel,
          practiceState,
          practiceDistrict,
          practiceTehsil: practiceTehsil || null,
          practiceAreas: practiceAreas ? practiceAreas.join(",") : null,
          bciPhotoUrl: bciPhotoData || null,
        });

        const updatedUser = await storage.getUser(existing.id);
        if (!updatedUser) {
          return res.status(500).json({ message: "Failed to update advocate" });
        }
        const { password: _, ...safeUser } = updatedUser;
        return res.status(200).json({ user: safeUser, masterId });
      }

      const username = `adv_${phone}`;
      const dummyPassword = await hashPassword(randomUUID());
      const masterId = `AK-ADV-${randomUUID().slice(0, 8).toUpperCase()}`;

      const user = await storage.createUser({
        username,
        password: dummyPassword,
        displayName: barCouncilName || displayName,
        phone,
        city: `${practiceDistrict}, ${practiceState}`,
        role: "advocate",
      });

      await storage.updateUser(user.id, {
        isAdvocate: true,
        barCouncilId,
        barCouncilAuditStatus: auditStatus,
        advocateId: masterId,
        ktsScore: 10,
        practiceLevel,
        practiceState,
        practiceDistrict,
        practiceTehsil: practiceTehsil || null,
        practiceAreas: practiceAreas ? practiceAreas.join(",") : null,
        bciPhotoUrl: bciPhotoData || null,
      });

      await storage.createTransaction(user.id, "bonus", 20, "Welcome bonus - 20 AK Credits (Advocate)");

      const updatedUser = await storage.getUser(user.id);
      if (!updatedUser) {
        return res.status(500).json({ message: "Failed to create advocate" });
      }
      const { password: _, ...safeUser } = updatedUser;
      res.status(201).json({ user: safeUser, masterId });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/deed-writer/register", async (req, res) => {
    try {
      const parsed = deedWriterRegistrationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
      }

      const { phone, displayName, licenseNumber, certificatePhotoData, profilePhotoData, practiceState, practiceDistrict, practiceTehsil, pincode } = parsed.data;

      const existingUsers = await storage.getUsersByPhone(phone);
      const existing = existingUsers.find(u => u.role === 'deed_writer') || existingUsers[0];

      if (existing) {
        const masterId = existing.advocateId || `AK-DW-${randomUUID().slice(0, 8).toUpperCase()}`;

        let processedCertPhoto: string | null = null;
        if (certificatePhotoData) {
          const base64Data = certificatePhotoData.replace(/^data:image\/\w+;base64,/, "");
          const inputBuffer = Buffer.from(base64Data, "base64");
          const outputBuffer = await sharp(inputBuffer).resize(800, 600, { fit: "inside" }).webp({ quality: 60 }).toBuffer();
          processedCertPhoto = `data:image/webp;base64,${outputBuffer.toString("base64")}`;
        }

        let processedProfilePhoto: string | null = null;
        if (profilePhotoData) {
          const base64Data = profilePhotoData.replace(/^data:image\/\w+;base64,/, "");
          const inputBuffer = Buffer.from(base64Data, "base64");
          const outputBuffer = await sharp(inputBuffer).resize(200, 200, { fit: "cover", position: "center" }).webp({ quality: 60 }).toBuffer();
          processedProfilePhoto = `data:image/webp;base64,${outputBuffer.toString("base64")}`;
        }

        await storage.updateUser(existing.id, {
          displayName: displayName || existing.displayName,
          city: `${practiceTehsil}, ${practiceDistrict}, ${practiceState}`,
          role: 'deed_writer',
          isDeedWriter: true,
          deedWriterLicenseNumber: licenseNumber,
          deedWriterCertificateUrl: processedCertPhoto,
          advocateId: masterId,
          practiceState,
          practiceDistrict,
          practiceTehsil: practiceTehsil || null,
          ...(processedProfilePhoto ? { profilePhotoUrl: processedProfilePhoto } : {}),
        });

        const updatedUser = await storage.getUser(existing.id);
        if (!updatedUser) {
          return res.status(500).json({ message: "Failed to update deed writer" });
        }
        const { password: _, ...safeUser } = updatedUser;
        return res.status(200).json({ user: safeUser, masterId });
      }

      const username = `dw_${phone}`;
      const dummyPassword = await hashPassword(randomUUID());
      const masterId = `AK-DW-${randomUUID().slice(0, 8).toUpperCase()}`;

      const user = await storage.createUser({
        username,
        password: dummyPassword,
        displayName,
        phone,
        city: `${practiceTehsil}, ${practiceDistrict}, ${practiceState}`,
        role: "deed_writer",
      });

      let processedCertPhoto: string | null = null;
      if (certificatePhotoData) {
        const base64Data = certificatePhotoData.replace(/^data:image\/\w+;base64,/, "");
        const inputBuffer = Buffer.from(base64Data, "base64");
        const outputBuffer = await sharp(inputBuffer).resize(800, 600, { fit: "inside" }).webp({ quality: 60 }).toBuffer();
        processedCertPhoto = `data:image/webp;base64,${outputBuffer.toString("base64")}`;
      }

      let processedProfilePhoto: string | null = null;
      if (profilePhotoData) {
        const base64Data = profilePhotoData.replace(/^data:image\/\w+;base64,/, "");
        const inputBuffer = Buffer.from(base64Data, "base64");
        const outputBuffer = await sharp(inputBuffer).resize(200, 200, { fit: "cover", position: "center" }).webp({ quality: 60 }).toBuffer();
        processedProfilePhoto = `data:image/webp;base64,${outputBuffer.toString("base64")}`;
      }

      await storage.updateUser(user.id, {
        isDeedWriter: true,
        deedWriterLicenseNumber: licenseNumber,
        deedWriterCertificateUrl: processedCertPhoto,
        advocateId: masterId,
        ktsScore: 10,
        practiceState,
        practiceDistrict,
        practiceTehsil: practiceTehsil || null,
        ...(processedProfilePhoto ? { profilePhotoUrl: processedProfilePhoto } : {}),
      });

      await storage.createTransaction(user.id, "bonus", 20, "Welcome bonus - 20 AK Credits (Deed Writer)");

      const updatedUser = await storage.getUser(user.id);
      if (!updatedUser) {
        return res.status(500).json({ message: "Failed to create deed writer" });
      }
      const { password: _, ...safeUser } = updatedUser;
      res.status(201).json({ user: safeUser, masterId });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/advocate/upload-photo", async (req, res) => {
    try {
      const { userId, photoData } = req.body;
      if (!userId || !photoData) {
        return res.status(400).json({ message: "User ID and photo data are required" });
      }

      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });

      const base64Data = photoData.replace(/^data:image\/\w+;base64,/, "");
      const inputBuffer = Buffer.from(base64Data, "base64");

      let quality = 60;
      let outputBuffer: Buffer;

      outputBuffer = await sharp(inputBuffer)
        .resize(200, 200, { fit: "cover", position: "center" })
        .webp({ quality })
        .toBuffer();

      if (outputBuffer.length > 20 * 1024) {
        quality = 40;
        outputBuffer = await sharp(inputBuffer)
          .resize(200, 200, { fit: "cover", position: "center" })
          .webp({ quality })
          .toBuffer();
      }

      if (outputBuffer.length > 20 * 1024) {
        quality = 25;
        outputBuffer = await sharp(inputBuffer)
          .resize(200, 200, { fit: "cover", position: "center" })
          .webp({ quality })
          .toBuffer();
      }

      const compressedBase64 = `data:image/webp;base64,${outputBuffer.toString("base64")}`;

      await storage.updateUser(userId, { profilePhotoUrl: compressedBase64 });

      res.json({ 
        success: true, 
        sizeKB: Math.round(outputBuffer.length / 1024 * 10) / 10,
        format: "webp",
        dimensions: "200x200"
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/advocate/:id/photo", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) return res.status(404).json({ message: "User not found" });
      res.json({ profilePhotoUrl: user.profilePhotoUrl || null });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/advocate/verify", async (req, res) => {
    try {
      const { userId, phone, barCouncilId, barCouncilName } = req.body;
      if (!userId || !barCouncilId || !phone) {
        return res.status(400).json({ message: "User ID, phone, and Bar Council ID are required" });
      }

      if (barCouncilId.trim().length < 3) {
        return res.status(400).json({ message: "Invalid Bar Council ID format" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (user.phone !== phone) {
        return res.status(403).json({ message: "Phone number mismatch" });
      }

      if (!user.isAdvocate) {
        return res.status(400).json({ message: "User is not registered as an advocate" });
      }

      if (user.barCouncilId) {
        return res.status(409).json({ message: "Advocate already verified" });
      }

      await storage.updateUser(userId, {
        barCouncilId: barCouncilId.trim(),
        ...(barCouncilName ? { displayName: barCouncilName } : {}),
        ktsScore: (user.ktsScore || 0) + 10,
      });

      await storage.createTransaction(userId, "bonus", 50, "Verification bonus - 50 AK Credits");
      await storage.updateUserCredits(userId, (user.lockedCredits || 0) + 50, user.withdrawableBalance || 0);

      const updatedUser = await storage.getUser(userId);
      if (!updatedUser) {
        return res.status(500).json({ message: "Failed to update advocate" });
      }
      const { password: _, ...safeUser } = updatedUser;
      res.json({ user: safeUser, success: true });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Legacy Auth (username/password) ===
  app.post("/api/auth/register", async (req, res) => {
    try {
      const parsed = insertUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
      }
      const existing = await storage.getUserByUsername(parsed.data.username);
      if (existing) {
        return res.status(409).json({ message: "Username already taken" });
      }
      const hashedPassword = await hashPassword(parsed.data.password);
      const user = await storage.createUser({ ...parsed.data, password: hashedPassword });
      await storage.createTransaction(user.id, "bonus", 20, "Welcome bonus - 20 AK Credits");
      const { password, ...safeUser } = user;
      res.status(201).json(safeUser);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input" });
      }
      const user = await storage.getUserByUsername(parsed.data.username);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      const valid = await comparePasswords(parsed.data.password, user.password);
      if (!valid) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      const { password, ...safeUser } = user;
      res.json(safeUser);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === User Profile ===
  app.get("/api/user/:id", async (req, res) => {
    try {
      const cacheKey = `user_profile_${req.params.id}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);
      const user = await storage.getUser(req.params.id);
      if (!user) return res.status(404).json({ message: "User not found" });
      const { password, ...safeUser } = user;
      setCache(cacheKey, safeUser, 300000);
      res.json(safeUser);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.patch("/api/user/:id/profile", async (req, res) => {
    try {
      const existingUser = await storage.getUser(req.params.id);
      if (!existingUser) return res.status(404).json({ message: "User not found" });

      const isAdv = existingUser.isAdvocate || existingUser.role === 'advocate' || existingUser.role === 'both';
      if (isAdv) {
        const auditStatus = existingUser.barCouncilAuditStatus || 'none';
        if (auditStatus === 'pending') {
          return res.status(403).json({ message: "Profile edit locked — verification review mein hai. Approval ya rejection ke baad edit kar sakte hain." });
        }
        if (auditStatus === 'verified') {
          const unlockUntil = existingUser.profileEditUnlockedUntil;
          if (!unlockUntil || new Date(unlockUntil) < new Date()) {
            return res.status(403).json({ message: "Profile edit locked — aapka account verified hai. Edit request submit karein." });
          }
        }
      }

      const { displayName, city, email } = req.body;
      if (!displayName || typeof displayName !== "string") {
        return res.status(400).json({ message: "Display name is required" });
      }
      
      const updateData: any = {
        displayName: displayName.trim(),
        city: city?.trim() || undefined,
      };

      if (email && typeof email === "string" && !existingUser.email) {
        updateData.email = email.trim().toLowerCase();
      }

      const updated = await storage.updateUser(req.params.id, updateData);
      if (!updated) return res.status(404).json({ message: "User not found" });
      invalidateCache(`user_profile_${req.params.id}`);
      const { password, ...safeUser } = updated;
      res.json(safeUser);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.patch("/api/user/:id/add-phone", async (req, res) => {
    try {
      const existingUser = await storage.getUser(req.params.id);
      if (!existingUser) return res.status(404).json({ message: "User not found" });
      
      const { phone } = req.body;
      if (!phone || typeof phone !== "string" || phone.length !== 10) {
        return res.status(400).json({ message: "Valid 10-digit phone number required" });
      }

      const existingPhoneUser = await storage.getUserByPhone(phone);
      if (existingPhoneUser && existingPhoneUser.id !== req.params.id) {
        return res.status(409).json({ message: "Yeh phone number pehle se kisi aur account se juda hai" });
      }

      const updated = await storage.updateUser(req.params.id, { phone });
      if (!updated) return res.status(404).json({ message: "Update failed" });
      const { password, ...safeUser } = updated;
      res.json(safeUser);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Transactions ===
  app.get("/api/transactions/:userId", async (req, res) => {
    try {
      const txs = await storage.getTransactions(req.params.userId);
      res.json(txs);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Forum ===
  app.get("/api/forum/posts", async (req, res) => {
    try {
      const search = req.query.search as string | undefined;
      const category = req.query.category as string | undefined;
      const sessionUserId = (req as any).session?.userId || null;
      const cacheKey = `forum_posts_${search || ''}_${category || ''}_${sessionUserId || ''}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);
      const posts = await storage.getForumPosts(search, category);
      const filteredPosts = [];
      for (const post of posts) {
        if (post.userId) {
          const author = await storage.getUser(post.userId);
          if (author?.isShadowBanned && post.userId !== sessionUserId) {
            continue;
          }
        }
        filteredPosts.push(post);
      }
      setCache(cacheKey, filteredPosts);
      res.json(filteredPosts);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/forum/posts", async (req, res) => {
    try {
      const { userId, title, category } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      const parsed = insertForumPostSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
      }
      const sanitizedContent = sanitizeForumText(parsed.data.content);
      const sanitizedTitle = title ? sanitizeForumText(title) : title;
      const profanityCheck = scanForProfanity(sanitizedContent + ' ' + (sanitizedTitle || ''));
      const post = await storage.createForumPost(userId, sanitizedContent, parsed.data.isAnonymous ?? true, sanitizedTitle, category, profanityCheck.isFlagged, profanityCheck.isFlagged ? profanityCheck.flaggedWords.join(',') : undefined);
      invalidateCache('forum_posts_');
      res.status(201).json(post);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/forum/posts/:id/like", async (req, res) => {
    try {
      const userId = (req as any).session?.userId || req.body?.userId;
      if (!userId) return res.status(401).json({ message: "Login required" });

      const result = await storage.togglePostLike(req.params.id, userId);
      invalidateCache('forum_posts_');

      if (result.liked) {
        const replies = await storage.getForumReplies(req.params.id);
        const advocateRepliers = Array.from(new Set(
          replies.filter(r => r.isAdvocate).map(r => r.userId)
        ));
        for (let i = 0; i < advocateRepliers.length; i++) {
          const advUserId = advocateRepliers[i];
          if (advUserId) {
            await storage.incrementKtsScore(advUserId, 1);
          }
        }
      }

      res.json(result);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/forum/replies/:id/like", async (req, res) => {
    try {
      const userId = (req as any).session?.userId || req.body?.userId;
      if (!userId) return res.status(401).json({ message: "Login required" });

      const result = await storage.toggleReplyLike(req.params.id, userId);
      invalidateCache('forum_replies_');
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/forum/user-likes", async (req, res) => {
    try {
      const userId = (req as any).session?.userId || req.query?.userId;
      if (!userId) return res.json({ postIds: [], replyIds: [] });

      const postIds = await storage.getUserLikedPostIds(userId as string);
      res.json({ postIds });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/forum/posts/:id/user-reply-likes", async (req, res) => {
    try {
      const userId = (req as any).session?.userId || req.query?.userId;
      if (!userId) return res.json({ replyIds: [] });

      const replyIds = await storage.getUserLikedReplyIds(userId as string, req.params.id);
      res.json({ replyIds });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/forum/posts/:id/replies", async (req, res) => {
    try {
      const cacheKey = `forum_replies_${req.params.id}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);
      const replies = await storage.getForumReplies(req.params.id);
      setCache(cacheKey, replies);
      res.json(replies);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/forum/posts/:id/replies", async (req, res) => {
    try {
      const { userId, isAdvocate, isDeedWriter } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      const parsed = insertForumReplySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
      }
      const sanitizedContent = sanitizeForumText(parsed.data.content);
      const profanityCheck = scanForProfanity(sanitizedContent);
      const reply = await storage.createForumReply(req.params.id, userId, sanitizedContent, isAdvocate ?? false, profanityCheck.isFlagged, profanityCheck.isFlagged ? profanityCheck.flaggedWords.join(',') : undefined, isDeedWriter ?? false);
      await storage.incrementReplyCount(req.params.id);
      invalidateCache(`forum_replies_${req.params.id}`);
      invalidateCache('forum_posts_');

      if (isAdvocate) {
        await storage.incrementKtsScore(userId, 2);
      }
      if (isDeedWriter) {
        await storage.incrementKtsScore(userId, 2);
      }

      try {
        const postAuthor = await storage.getPostAuthor(req.params.id);
        if (postAuthor && postAuthor.id !== userId) {
          const roleLabel = isAdvocate ? '(Advocate)' : isDeedWriter ? '(Deed Writer)' : '';
          await storage.createNotification(postAuthor.id, 'forum_reply', 'New Reply on Your Post', `Someone ${roleLabel} replied to your forum post.`, JSON.stringify({ navigateTo: '/forum', postId: req.params.id }));
        }
      } catch {}

      res.status(201).json(reply);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Legal News (RSS Fetcher - Google News Hindi) ===
  let newsCache: { articles: any[]; timestamp: number } | null = null;
  const NEWS_CACHE_TTL = 15 * 60 * 1000;

  app.get("/api/legal-news", async (_req, res) => {
    try {
      if (newsCache && Date.now() - newsCache.timestamp < NEWS_CACHE_TTL) {
        return res.json({ articles: newsCache.articles });
      }

      const RSSParser = (await import("rss-parser")).default;
      const parser = new RSSParser({
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; LegalNewsBot/1.0)",
          "Accept": "application/rss+xml, application/xml, text/xml",
        },
        timeout: 10000,
      });

      const feedUrls = [
        'https://news.google.com/rss/search?q=%E0%A4%95%E0%A4%BE%E0%A4%A8%E0%A5%82%E0%A4%A8%E0%A5%80+%E0%A4%B8%E0%A4%AE%E0%A4%BE%E0%A4%9A%E0%A4%BE%E0%A4%B0&hl=hi&gl=IN&ceid=IN:hi',
        'https://news.google.com/rss/search?q=Indian+law+legal+news&hl=hi&gl=IN&ceid=IN:hi',
      ];

      let allArticles: any[] = [];

      for (const url of feedUrls) {
        try {
          const feed = await parser.parseURL(url);
          const articles = (feed.items || []).slice(0, 8).map((item: any) => {
            const extractImage = (content: string | undefined) => {
              if (!content) return null;
              const match = content.match(/<img[^>]+src="([^"]+)"/);
              return match ? match[1] : null;
            };

            return {
              title: item.title || "कानूनी समाचार",
              link: item.link || "#",
              source: item.creator || item.source?.name || feed.title || "Google News",
              publishedAt: item.pubDate || item.isoDate || new Date().toISOString(),
              summary: (item.contentSnippet || item.content || "").replace(/<[^>]*>/g, "").slice(0, 200),
              image: extractImage(item.content) || extractImage(item["content:encoded"]) || null,
            };
          });
          allArticles = allArticles.concat(articles);
        } catch (feedErr: any) {
          console.error(`[Legal News] Feed error for ${url}:`, feedErr?.message);
        }
      }

      const legalKeywords = [
        'कानून', 'कानूनी', 'कोर्ट', 'अदालत', 'न्यायालय', 'सुप्रीम', 'हाई कोर्ट',
        'फैसला', 'याचिका', 'मुकदमा', 'वकील', 'अधिवक्ता', 'जज', 'न्यायाधीश',
        'धारा', 'अपराध', 'सजा', 'जमानत', 'FIR', 'पुलिस', 'गिरफ्तार',
        'संविधान', 'अधिकार', 'कैदी', 'जेल', 'एक्ट', 'बिल', 'विधेयक',
        'law', 'legal', 'court', 'supreme', 'high court', 'judge', 'verdict',
        'bail', 'petition', 'advocate', 'lawyer', 'crime', 'criminal',
        'constitution', 'act', 'amendment', 'tribunal', 'justice',
        'arrest', 'sentence', 'conviction', 'acquit', 'NDPS', 'IPC', 'BNS', 'BNSS', 'CrPC',
        'NIA', 'CBI', 'POCSO', 'UAPA', 'sedition', 'defamation',
      ];

      allArticles = allArticles.filter(a => {
        const text = `${a.title} ${a.summary}`.toLowerCase();
        return legalKeywords.some(kw => text.includes(kw.toLowerCase()));
      });

      const seen = new Set<string>();
      allArticles = allArticles.filter(a => {
        if (seen.has(a.title)) return false;
        seen.add(a.title);
        return true;
      }).slice(0, 15);

      if (allArticles.length > 0) {
        newsCache = { articles: allArticles, timestamp: Date.now() };
      }

      if (allArticles.length === 0) {
        allArticles = [
          { title: "सुप्रीम कोर्ट: नागरिकों के मौलिक अधिकार", link: "https://sci.gov.in", source: "Supreme Court", publishedAt: new Date().toISOString(), summary: "भारत के सुप्रीम कोर्ट ने नागरिकों के मौलिक अधिकारों पर महत्वपूर्ण फैसला सुनाया।", image: null },
          { title: "नई IT नियमावली 2025 लागू", link: "https://meity.gov.in", source: "MeitY", publishedAt: new Date().toISOString(), summary: "सरकार ने नई IT नियमावली जारी की जो डिजिटल अधिकारों को मजबूत करती है।", image: null },
          { title: "उपभोक्ता संरक्षण कानून में बदलाव", link: "https://consumerhelpline.gov.in", source: "Consumer Forum", publishedAt: new Date().toISOString(), summary: "उपभोक्ता अदालतों में शिकायत दर्ज करने की प्रक्रिया सरल हुई।", image: null },
        ];
      }

      res.json({ articles: allArticles });
    } catch (e: any) {
      console.error("[Legal News Error]:", e?.message || e);
      res.json({ articles: [
        { title: "सुप्रीम कोर्ट: नागरिकों के मौलिक अधिकार", link: "https://sci.gov.in", source: "Supreme Court", publishedAt: new Date().toISOString(), summary: "भारत के सुप्रीम कोर्ट ने नागरिकों के मौलिक अधिकारों पर महत्वपूर्ण फैसला सुनाया।", image: null },
      ]});
    }
  });

  app.get("/api/news", async (req, res) => {
    res.redirect("/api/legal-news");
  });

  // === AI Safety Scan (Forum Pre-Post) ===
  app.post("/api/forum/safety-scan", async (req, res) => {
    try {
      const { content } = req.body;
      if (!content) return res.status(400).json({ message: "Content required" });

      try {
          const prompt = `Content moderator for Indian legal forum. Respond ONLY with JSON:
{"blocked":true/false,"issues":["reason"],"suggestedCategory":"category"}
Block if: phone/email/Aadhaar found, or abusive language. Categories: criminal,civil,family,labour,consumer,constitutional,general.
Post: "${content.slice(0, 3000)}"`;

          const resultText = await generateText(prompt, { maxTokens: 512 });
          const text = resultText.trim();
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const aiResult = JSON.parse(jsonMatch[0]);
            return res.json({
              blocked: !!aiResult.blocked,
              issues: Array.isArray(aiResult.issues) ? aiResult.issues : [],
              suggestedCategory: aiResult.suggestedCategory || "general",
              aiPowered: true,
            });
          }
        } catch (aiError: any) {
          console.error("[safety-scan] AI error:", aiError?.message || aiError);
        }

      const issues: string[] = [];
      let blocked = false;
      let suggestedCategory = "general";

      const phoneRegex = /(\+91[\s-]?)?[6-9]\d{9}/g;
      const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

      if (phoneRegex.test(content)) {
        issues.push("Mobile number detected — please remove personal phone numbers for your safety.");
        blocked = true;
      }
      if (emailRegex.test(content)) {
        issues.push("Email address detected — please remove personal emails for your privacy.");
        blocked = true;
      }

      const abuseWords = ["gaali", "madarch", "bhench", "chutiy", "harami", "saala", "kamina", "bastard", "idiot", "stupid", "kill", "murder", "threat"];
      const lowerContent = content.toLowerCase();
      if (abuseWords.some(w => lowerContent.includes(w))) {
        issues.push("Potentially abusive or threatening language detected. Please keep the discussion respectful.");
        blocked = true;
      }

      const categoryKeywords: Record<string, string[]> = {
        criminal: ["fir", "police", "arrest", "bail", "theft", "murder", "assault", "robbery", "cybercrime", "complaint", "chargesheet"],
        civil: ["property", "dispute", "contract", "agreement", "tenant", "landlord", "rent", "money", "debt", "recovery"],
        family: ["divorce", "custody", "alimony", "marriage", "dowry", "domestic violence", "maintenance", "child"],
        labour: ["salary", "employer", "termination", "pf", "gratuity", "workplace", "harassment", "wages", "epf"],
        consumer: ["product", "refund", "warranty", "defective", "complaint", "service", "consumer court"],
        constitutional: ["fundamental rights", "article", "constitution", "petition", "writ", "pil"],
      };

      for (const [cat, keywords] of Object.entries(categoryKeywords)) {
        if (keywords.some(k => lowerContent.includes(k))) {
          suggestedCategory = cat;
          break;
        }
      }

      res.json({ blocked, issues, suggestedCategory, aiPowered: false });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Get user info for forum display ===
  app.get("/api/forum/user/:userId", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.userId);
      if (!user) return res.json({ displayTag: "Anonymous User", isAdvocate: false, ktsScore: 0 });
      res.json({
        displayTag: user.isAdvocate ? `ADV-${user.id.slice(0, 4).toUpperCase()}` : `User-${user.id.slice(0, 4).toUpperCase()}`,
        isAdvocate: user.isAdvocate,
        ktsScore: user.ktsScore,
        advocateId: user.advocateId,
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Contact Unlock (15 AK Credits) + Targeted Lead Dispatch ===
  app.post("/api/forum/unlock-contact", async (req, res) => {
    try {
      const { userId, advocateUserId, forumPostId } = req.body;
      if (!userId || !advocateUserId) {
        return res.status(400).json({ message: "userId and advocateUserId required" });
      }

      const cost = 15;
      const debitResult = await storage.debitWalletPriority(userId, cost, "Contact unlock for advocate");
      if (!debitResult.success) {
        return res.status(400).json({ message: debitResult.message || "Insufficient AK Credits balance" });
      }

      const advocate = await storage.getUser(advocateUserId);
      if (!advocate) return res.status(404).json({ message: "Advocate not found" });

      if (advocate.isAdvocate) {
        await storage.updateUserCredits(advocateUserId, advocate.lockedCredits, advocate.withdrawableBalance + cost);
        await storage.createTransaction(advocateUserId, "earning", cost, "Contact unlock earning from forum");
      }

      const customer = await storage.getUser(userId);

      let forumPost = null;
      let postContent = "";
      let postTitle = "";
      let postCategory = "general";
      if (forumPostId) {
        forumPost = await storage.getForumPost(forumPostId);
        if (forumPost) {
          postContent = forumPost.content || "";
          postTitle = forumPost.title || "";
          postCategory = forumPost.category || "general";
        }
      }

      let aiSummaryTopic = "";
      let aiSummaryDescription = "";
      try {
        const textForSummary = postTitle ? `${postTitle}\n${postContent}` : postContent;
        if (textForSummary.trim()) {
          const summaryResult = await generateText(
            `You are a legal assistant. Analyze this Indian legal forum post and provide:
1. A bold summary topic (max 10 words) capturing the core legal issue
2. A short description (max 2 sentences) explaining the situation

Forum post: "${textForSummary.slice(0, 500)}"
Category: ${postCategory}

Reply ONLY in this exact JSON format:
{"topic": "...", "description": "..."}`
          );
          const jsonMatch = summaryResult?.trim().match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            aiSummaryTopic = parsed.topic || "";
            aiSummaryDescription = parsed.description || "";
          }
        }
      } catch (aiErr: any) {
        console.error("[forum-unlock] AI summary error:", aiErr?.message);
      }

      if (!aiSummaryTopic) {
        aiSummaryTopic = postTitle || `${postCategory.charAt(0).toUpperCase() + postCategory.slice(1)} Legal Query`;
      }
      if (!aiSummaryDescription) {
        aiSummaryDescription = postContent ? postContent.slice(0, 120) + "..." : "Forum post contact unlock request.";
      }

      const caseId = generateCaseId();
      const advocateOnline = isAdvocateOnline(advocateUserId);
      let targetIds: string[] = [];
      let dispatchMode: "direct" | "broadcast" = "direct";

      if (advocateOnline) {
        targetIds = [advocateUserId];
        dispatchMode = "direct";
      } else {
        const onlineAdvocates = await storage.matchAdvocatesByCategory(postCategory, 'activity');
        const filteredOnline = onlineAdvocates.filter(a => a.id !== advocateUserId && isAdvocateOnline(a.id));
        targetIds = filteredOnline.slice(0, 5).map(a => a.id);
        if (targetIds.length === 0) {
          targetIds = [advocateUserId];
          dispatchMode = "direct";
        } else {
          dispatchMode = "broadcast";
        }
      }

      const leadSummary = aiSummaryTopic;
      const leadRequest = await storage.createLeadRequest(
        userId, caseId, postCategory, postContent || aiSummaryDescription, targetIds, dispatchMode === "direct",
      );
      await storage.updateLeadRequestSummary(leadRequest.id, leadSummary);

      if (dispatchMode === "direct") {
        const chatRoom = await storage.createChatRoom(caseId, userId, advocateUserId, leadRequest.id);
        await storage.updateLeadRequestStatus(leadRequest.id, "accepted", advocateUserId);

        const aiContextMsg = `📋 **${aiSummaryTopic}**\n${aiSummaryDescription}\n\n🔖 Case ID: ${caseId}\n📂 Category: ${postCategory.charAt(0).toUpperCase() + postCategory.slice(1)}\n🔓 Source: Forum Contact Unlock`;
        await storage.createChatMessage(chatRoom.id, "system", aiContextMsg, "system");

        const io = getIO();
        if (io) {
          io.to(`user:${advocateUserId}`).emit("lead_won", {
            leadRequestId: leadRequest.id,
            caseId,
            chatRoomId: chatRoom.id,
            customerName: customer?.displayName || "User",
            customerPhone: customer?.phone,
            forumUnlock: true,
            aiSummaryTopic,
            aiSummaryDescription,
          });
          io.to(`user:${userId}`).emit("lead_accepted", {
            leadRequestId: leadRequest.id,
            caseId,
            chatRoomId: chatRoom.id,
            advocateName: advocate.displayName || "Advocate",
            advocatePhone: advocate.phone,
            forumUnlock: true,
          });
        }

        try {
          await storage.createNotification(advocateUserId, 'lead_won', 'Forum Lead Received!',
            `${aiSummaryTopic} - A user unlocked your contact from the forum. Chat room ready!`,
            JSON.stringify({ navigateTo: `/chat/${chatRoom.id}`, chatRoomId: chatRoom.id, caseId }));
          await storage.createNotification(userId, 'lead_accepted', 'Advocate Connected!',
            `You have been connected with an advocate for your ${postCategory} query. Start chatting now!`,
            JSON.stringify({ navigateTo: `/chat/${chatRoom.id}`, chatRoomId: chatRoom.id }));
        } catch {}

        scheduleForumReplyPenalty(chatRoom.id, advocateUserId, caseId);

        res.json({
          success: true,
          remainingCredits: customer ? customer.lockedCredits + customer.withdrawableBalance - cost : 0,
          advocateTag: `ADV-${advocate.id.slice(0, 4).toUpperCase()}`,
          advocatePhone: advocate.phone,
          advocateName: advocate.displayName,
          chatRoomId: chatRoom.id,
          caseId,
          dispatchMode: "direct",
          aiSummaryTopic,
          aiSummaryDescription,
        });
      } else {
        await broadcastLeadToAdvocates(
          leadRequest.id, userId, postCategory, postContent || aiSummaryDescription,
          targetIds, caseId, false, leadSummary,
        );

        try {
          for (const advId of targetIds) {
            await storage.createNotification(advId, 'lead_received', 'Forum Lead Available!',
              `${aiSummaryTopic} - Swipe to accept this forum case!`,
              JSON.stringify({ navigateTo: '/connect', leadRequestId: leadRequest.id, caseId }));
          }
          await storage.createNotification(userId, 'lead_sent', 'Finding Advocates',
            `The advocate was offline. Your request was sent to ${targetIds.length} online advocate(s).`,
            JSON.stringify({ navigateTo: '/connect' }));
        } catch {}

        res.json({
          success: true,
          remainingCredits: customer ? customer.lockedCredits + customer.withdrawableBalance - cost : 0,
          advocateTag: `ADV-${advocate.id.slice(0, 4).toUpperCase()}`,
          advocatePhone: advocate.phone,
          advocateName: advocate.displayName,
          dispatchMode: "broadcast",
          broadcastedTo: targetIds.length,
          caseId,
          aiSummaryTopic,
          aiSummaryDescription,
        });
      }
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  const forumReplyPenaltyTimers = new Map<string, ReturnType<typeof setTimeout>>();

  function scheduleForumReplyPenalty(chatRoomId: string, advocateId: string, caseId: string) {
    if (forumReplyPenaltyTimers.has(chatRoomId)) return;
    const timer = setTimeout(async () => {
      forumReplyPenaltyTimers.delete(chatRoomId);
      try {
        const messages = await storage.getChatMessages(chatRoomId);
        const advocateReplied = messages.some(m => m.senderId === advocateId && m.messageType !== "system");
        if (!advocateReplied) {
          const advocate = await storage.getUser(advocateId);
          if (!advocate) return;
          const penalty = -10;
          const newScore = Math.max(0, advocate.ktsScore + penalty);
          await storage.updateUser(advocateId, { ktsScore: newScore });
          await storage.logKtsHistory(advocateId, "late_reply", penalty, `Late reply (>5 min) penalty for forum case ${caseId}`, caseId, undefined, advocate.ktsScore, newScore);
          await storage.createChatMessage(chatRoomId, "system", "⚠️ Advocate ne 5 minute ke andar reply nahi kiya. -10 KTS penalty lagi hai.", "system");
          const io = getIO();
          if (io) {
            io.to(`user:${advocateId}`).emit("kts_penalty", {
              points: -10,
              reason: `Forum case ${caseId}: 5 minute mein reply nahi kiya. -10 KTS penalty.`,
            });
          }
        }
      } catch (err: any) {
        console.error("[forum-reply-penalty] Error:", err?.message);
      }
    }, 5 * 60 * 1000);
    forumReplyPenaltyTimers.set(chatRoomId, timer);
  }

  // === Advocates (Chat matchmaking) ===
  app.get("/api/advocates", async (_req, res) => {
    try {
      const cacheKey = `advocates_${JSON.stringify(_req.query)}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);

      const advocates = await storage.getAdvocates();
      const anonymized = advocates.map((a) => ({
        advocateId: a.advocateId || `adv-${a.id.slice(0, 6)}`,
        ktsScore: a.ktsScore,
        experience: (parseInt(a.id.replace(/\D/g, '').slice(0, 4) || '0', 10) % 18) + 2,
      }));
      setCache(cacheKey, anonymized);
      res.json(anonymized);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === AI Usage Limit Middleware (Centralized) ===
  const checkAiUsage = async (req: any, res: any, next: any) => {
    const userId = req.body.userId
      || req.headers['x-user-id'] as string
      || (req.user as any)?.claims?.sub
      || null;
    const guestToken = req.body.guestToken
      || req.headers['x-guest-token'] as string
      || null;

    if (!userId && !guestToken) {
      return res.status(401).json({ message: "Authentication required", limitReached: true });
    }

    const result = await storage.checkAndIncrementAiUsage(userId, guestToken);
    if (!result.allowed) {
      return res.status(429).json({
        message: result.message,
        limitReached: true,
        remaining: 0,
        limit: result.limit,
        aiUsage: { remaining: 0, limit: result.limit }
      });
    }

    req.aiUsageInfo = { remaining: result.remaining, limit: result.limit };
    res.setHeader('X-AI-Usage', JSON.stringify({ remaining: result.remaining, limit: result.limit }));
    next();
  };

  // === AI Issue Classification ===
  app.post("/api/ai/classify-issue", checkAiUsage, async (req, res) => {
    try {
      const { text } = req.body;
      if (!text || typeof text !== "string") {
        return res.status(400).json({ message: "text field is required" });
      }

      try {
          const prompt = `You are a legal issue classifier for Indian law. Classify the following legal issue into EXACTLY one of these categories: Civil, Criminal, Family, Labour, Consumer, Revenue, Constitutional.

Legal issue: "${text}"

Return ONLY valid JSON with these fields:
{"category": "one of the 7 categories", "explanation": "2-3 sentences in Hinglish explaining what kind of legal matter this is and what laws may apply"}

Rules:
- category MUST be one of: Civil, Criminal, Family, Labour, Consumer, Revenue, Constitutional
- explanation should be in Hinglish (Hindi-English mix) and simple to understand
- Do NOT include any markdown or code blocks, return ONLY the JSON object`;

          const resultText = await generateText(prompt);
          const responseText = resultText.trim();
          const jsonMatch = responseText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            const validCategories = ["Civil", "Criminal", "Family", "Labour", "Consumer", "Revenue", "Constitutional"];
            const category = validCategories.find(c => c.toLowerCase() === (parsed.category || "").toLowerCase()) || "Civil";
            return res.json({
              category,
              explanation: parsed.explanation || "Yeh ek legal matter hai jisme aapko vakeel ki zaroorat ho sakti hai.",
              aiUsage: (req as any).aiUsageInfo,
            });
          }
        } catch (aiError: any) {
          console.error("[classify-issue] AI error:", aiError?.message || aiError);
        }

      const lowerText = text.toLowerCase();
      let category = "Civil";
      let explanation = "Yeh ek civil matter lagta hai jisme property ya contract se related dispute ho sakta hai.";

      if (/murder|theft|chori|robbery|assault|kidnap|fraud|dhoka|fir|police|bail|arrest|criminal/i.test(lowerText)) {
        category = "Criminal";
        explanation = "Yeh ek criminal matter hai jisme IPC (Indian Penal Code) ke under karyawahi ho sakti hai. Aapko FIR darj karni chahiye ya bail ke liye apply karna chahiye.";
      } else if (/divorce|talaq|custody|maintenance|alimony|marriage|shaadi|domestic\s*violence|dowry|dahej/i.test(lowerText)) {
        category = "Family";
        explanation = "Yeh ek family law ka matter hai jo Hindu Marriage Act, Muslim Personal Law ya Domestic Violence Act ke tahat aata hai.";
      } else if (/salary|wages|worker|employee|employer|factory|labour|labor|naukri|kaam|termination|dismissal/i.test(lowerText)) {
        category = "Labour";
        explanation = "Yeh ek labour law ka matter hai jo Industrial Disputes Act ya Payment of Wages Act ke tahat cover hota hai.";
      } else if (/consumer|product|defective|refund|warranty|service\s*complaint|shopping|online\s*fraud/i.test(lowerText)) {
        category = "Consumer";
        explanation = "Yeh ek consumer rights ka matter hai jo Consumer Protection Act 2019 ke tahat aata hai. Aap consumer forum mein complaint kar sakte hain.";
      } else if (/tax|revenue|income\s*tax|gst|property\s*tax|stamp\s*duty|land\s*revenue/i.test(lowerText)) {
        category = "Revenue";
        explanation = "Yeh ek revenue/tax ka matter hai jo Income Tax Act ya relevant state revenue laws ke tahat aata hai.";
      } else if (/fundamental\s*rights|constitution|article\s*\d|reservation|discrimination|free\s*speech|writ\s*petition/i.test(lowerText)) {
        category = "Constitutional";
        explanation = "Yeh ek constitutional matter hai jo Bharat ke Samvidhan (Constitution of India) ke fundamental rights se related hai.";
      }

      res.json({ category, explanation, aiUsage: (req as any).aiUsageInfo });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Document Explain (Vakeel se Milein) ===
  app.post("/api/ai/explain-document", checkAiUsage, async (req, res) => {
    try {
      const { fileData, fileType, fileName, language } = req.body;
      if (!fileData || !fileType) {
        return res.status(400).json({ message: "fileData and fileType are required" });
      }

      const lang = language || "hindi";
      const langInstruction = lang === "hindi"
        ? "Respond entirely in Hindi (Devanagari script). Use simple, everyday Hindi that a common person can understand."
        : "Respond in Hinglish (Hindi-English mix) using simple language.";

      const base64Data = fileData.includes(",") ? fileData.split(",")[1] : fileData;

      let mimeType: string;
      if (fileType.includes("pdf") || (fileName && fileName.endsWith(".pdf"))) {
        mimeType = "application/pdf";
      } else if (fileType.includes("png")) {
        mimeType = "image/png";
      } else if (fileType.includes("jpeg") || fileType.includes("jpg") || fileType.includes("image")) {
        mimeType = "image/jpeg";
      } else if (fileType.includes("text") || (fileName && /\.(txt)$/i.test(fileName))) {
        mimeType = "text/plain";
      } else {
        return res.status(400).json({ message: "Unsupported file type. Please upload PDF, JPG, PNG, or TXT files." });
      }

      const isTextFile = mimeType === "text/plain";

      let prompt: string;
      let contents: any;

      if (isTextFile) {
        const textContent = Buffer.from(base64Data, "base64").toString("utf-8");
        prompt = `You are a legal document expert for Indian law. A user has uploaded a text document. Read and analyze this document.

Document content:
"""
${textContent}
"""

${langInstruction}

Return ONLY valid JSON (no markdown, no code blocks):
{
  "summary": "2-3 sentence summary of what this document is about in the specified language",
  "legalType": "Type of legal document (Notice, Agreement, FIR, Court Order, etc.)",
  "keyPoints": ["point 1", "point 2", "point 3"],
  "category": "One of: Civil, Criminal, Family, Labour, Consumer, Revenue, Constitutional",
  "explanation": "4-5 sentence detailed explanation in the specified language about what this document means, what action the user should take, and what legal rights they have",
  "issueText": "A 1-2 sentence description of the legal issue in Hinglish that can be used to find an advocate"
}`;
        contents = prompt;
      } else {
        prompt = `You are a legal document expert for Indian law. A user has uploaded a legal document (notice, court order, agreement, etc.). Read and analyze this document carefully.

${langInstruction}

Return ONLY valid JSON (no markdown, no code blocks):
{
  "summary": "2-3 sentence summary of what this document is about in the specified language",
  "legalType": "Type of legal document (Notice, Agreement, FIR, Court Order, etc.)",
  "keyPoints": ["point 1", "point 2", "point 3"],
  "category": "One of: Civil, Criminal, Family, Labour, Consumer, Revenue, Constitutional",
  "explanation": "4-5 sentence detailed explanation in the specified language about what this document means, what action the user should take, and what legal rights they have",
  "issueText": "A 1-2 sentence description of the legal issue in Hinglish that can be used to find an advocate"
}`;

        contents = [{
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            { text: prompt },
          ],
        }];
      }

      const result = await gemini.models.generateContent({
        model: DEFAULT_MODEL,
        contents,
      });

      const responseText = (result.text || "").trim();
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return res.json({ ...parsed, aiUsage: (req as any).aiUsageInfo });
      }

      res.json({
        summary: "Document ko samajhne mein dikkat aayi",
        legalType: "Unknown",
        keyPoints: ["Document ko dubara upload karein"],
        category: "Civil",
        explanation: "AI is document ko properly parse nahi kar paya. Kripya clear image ya PDF upload karein.",
        issueText: "Legal document analysis required",
        aiUsage: (req as any).aiUsageInfo,
      });
    } catch (e: any) {
      console.error("[explain-document] AI error:", e?.message || e);
      res.status(500).json({ message: e.message || "Document analysis failed" });
    }
  });

  // === Advocate Matching (Connection Flow) ===
  app.post("/api/advocates/match", async (req, res) => {
    try {
      const { category, userId, sortBy } = req.body;
      if (!category || !userId) {
        return res.status(400).json({ message: "category and userId are required" });
      }

      const advocates = await storage.matchAdvocatesByCategory(category, sortBy || 'activity');

      const anonymizedCards = advocates.map(a => {
        const isVerified = a.barCouncilAuditStatus === "verified";
        return {
          anonId: a.advocateId || `adv-${a.id.slice(-3)}`,
          realId: a.id,
          ktsScore: a.ktsScore,
          ktsMonthlyScore: a.ktsMonthlyScore,
          practiceLevel: a.practiceLevel || "district",
          practiceAreas: a.practiceAreas || "",
          isOnline: a.isOnline,
          verified: isVerified,
          profilePhotoUrl: isVerified ? (a.profilePhotoUrl || null) : null,
        };
      });

      res.json(anonymizedCards);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Advocate Unlock (Pay to reveal) ===
  app.post("/api/advocates/unlock", async (req, res) => {
    try {
      const { userId, advocateId, category, customerQuery } = req.body;
      if (!userId || !advocateId || !category) {
        return res.status(400).json({ message: "userId, advocateId, and category are required" });
      }

      const debitResult = await storage.debitWalletPriority(userId, 15, `Advocate unlock - ${category} case`);
      if (!debitResult.success) {
        return res.status(400).json({ message: debitResult.message || "Insufficient AK Credits balance" });
      }

      try {
        await storage.createNotification(userId, 'credits_deducted', 'Credits Used', `15 AK Credits deducted for advocate unlock (${category}).`, JSON.stringify({ navigateTo: '/wallet' }));
      } catch {}

      const advocate = await storage.getUser(advocateId);
      if (!advocate) {
        return res.status(404).json({ message: "Advocate not found" });
      }

      const anonId = advocate.advocateId || `adv-${advocate.id.slice(-3)}`;
      await storage.createAdvocateLead(userId, advocateId, anonId, category, customerQuery || "");

      res.json({
        displayName: advocate.displayName,
        phone: advocate.phone,
        city: advocate.city,
        barCouncilId: advocate.barCouncilId,
        practiceAreas: advocate.practiceAreas,
        ktsScore: advocate.ktsScore,
        profilePhotoUrl: advocate.profilePhotoUrl || null,
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Race to Justice: Lead Broadcast ===
  app.post("/api/leads/broadcast", async (req, res) => {
    try {
      const { userId, category, customerQuery, targetAdvocateId } = req.body;
      if (!userId || !category) {
        return res.status(400).json({ message: "userId and category are required" });
      }

      const debitResult = await storage.debitWalletPriority(userId, 15, `Lead request - ${category} case`);
      if (!debitResult.success) {
        return res.status(400).json({ message: debitResult.message || "Insufficient AK Credits (15 required)" });
      }

      try {
        await storage.createNotification(userId, 'credits_deducted', 'Credits Used', `15 AK Credits deducted for ${category} case lead request.`, JSON.stringify({ navigateTo: '/wallet' }));
      } catch {}

      const caseId = generateCaseId();
      const isManual = !!targetAdvocateId;

      let targetIds: string[] = [];
      if (isManual && targetAdvocateId) {
        targetIds = [targetAdvocateId];
      } else {
        const advocates = await storage.matchAdvocatesByCategory(category, 'activity');
        targetIds = advocates.slice(0, 5).map(a => a.id);
      }

      if (targetIds.length === 0) {
        await storage.addLockedCredits(userId, 15, "Refund: No advocates available");
        return res.status(404).json({ message: "No advocates available for this category" });
      }

      let summary = `${category} Case - "${(customerQuery || "").slice(0, 60)}..."`;
      try {
        if (customerQuery) {
          const aiSummary = await generateText(
            `Summarize this legal issue in 1 short line (max 80 chars) for an advocate dashboard. Issue: "${customerQuery.slice(0, 300)}". Category: ${category}. Reply ONLY with the summary text, nothing else.`
          );
          const trimmed = aiSummary?.trim();
          if (trimmed && trimmed.length > 5 && trimmed.length < 120) {
            summary = trimmed;
          }
        }
      } catch (aiError: any) {
        console.error("[lead-summary] AI error:", aiError?.message || aiError);
      }

      const leadRequest = await storage.createLeadRequest(
        userId, caseId, category, customerQuery || "", targetIds, isManual,
      );

      if (summary) {
        await storage.updateLeadRequestSummary(leadRequest.id, summary);
      }

      await broadcastLeadToAdvocates(
        leadRequest.id, userId, category, customerQuery || "",
        targetIds, caseId, isManual, summary,
      );

      try {
        for (const advId of targetIds) {
          await storage.createNotification(advId, 'lead_received', 'New Lead Received!', `A new ${category} case lead has been sent to you. Swipe to accept!`, JSON.stringify({ navigateTo: '/connect', leadRequestId: leadRequest.id, caseId }));
        }
        await storage.createNotification(userId, 'lead_sent', 'Lead Request Sent', `Your ${category} case request was sent to ${targetIds.length} advocate(s).`, JSON.stringify({ navigateTo: '/connect' }));
      } catch {}

      res.json({
        leadRequestId: leadRequest.id,
        caseId,
        broadcastedTo: targetIds.length,
        message: `Request sent to ${targetIds.length} advocate(s)`,
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Race to Justice: Lead Accept (Swipe) ===
  app.post("/api/leads/accept", async (req, res) => {
    try {
      const { leadRequestId, advocateId } = req.body;
      if (!leadRequestId || !advocateId) {
        return res.status(400).json({ message: "leadRequestId and advocateId required" });
      }

      const result = await handleLeadAccept(leadRequestId, advocateId);
      if (!result.success) {
        return res.status(400).json({ message: result.message });
      }

      const leadRequest = await storage.getLeadRequest(leadRequestId);
      const customer = leadRequest ? await storage.getUser(leadRequest.customerId) : null;

      try {
        await storage.createNotification(advocateId, 'lead_won', 'Lead Won!', `You won a ${leadRequest?.category || ''} case lead. Chat room is ready!`, JSON.stringify({ navigateTo: `/chat/${result.chatRoomId}`, chatRoomId: result.chatRoomId }));
        if (leadRequest) {
          await storage.createNotification(leadRequest.customerId, 'lead_accepted', 'Advocate Found!', `An advocate has accepted your ${leadRequest.category} case. Start chatting now!`, JSON.stringify({ navigateTo: `/chat/${result.chatRoomId}`, chatRoomId: result.chatRoomId }));
        }
      } catch {}

      res.json({
        success: true,
        caseId: result.caseId,
        chatRoomId: result.chatRoomId,
        customerName: customer?.displayName || "User",
        customerPhone: customer?.phone,
      });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Leads Ledger (Advocate History) ===
  app.get("/api/leads/history/:advocateId", async (req, res) => {
    try {
      const leads = await storage.getAdvocateLeadHistory(req.params.advocateId);
      res.json(leads);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/leads/stats/:advocateId", async (req, res) => {
    try {
      const advocateId = req.params.advocateId;
      const leads = await storage.getAdvocateLeadHistory(advocateId);
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      const monthLeads = leads.filter((l: any) => {
        const created = new Date(l.createdAt);
        return created >= monthStart;
      });

      const total = monthLeads.length;
      const won = monthLeads.filter((l: any) => l.status === 'accepted').length;
      const missed = monthLeads.filter((l: any) => l.status === 'expired' || l.status === 'cancelled').length;
      const open = monthLeads.filter((l: any) => l.status === 'pending' || l.status === 'broadcasting').length;
      const lifetime = leads.length;

      res.json({ total, won, missed, open, lifetime });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Chat System ===
  app.get("/api/chat/rooms/:userId", async (req, res) => {
    try {
      const rooms = await storage.getChatRoomsByUser(req.params.userId);
      const enriched = await Promise.all(rooms.map(async (room) => {
        const customer = await storage.getUser(room.customerId);
        const advocate = await storage.getUser(room.advocateId);
        return {
          ...room,
          customerName: customer?.displayName || "User",
          advocateName: advocate?.displayName || "Advocate",
        };
      }));
      res.json(enriched);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.get("/api/chat/messages/:roomId", async (req, res) => {
    try {
      const messages = await storage.getChatMessages(req.params.roomId);
      res.json(messages);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/chat/messages", async (req, res) => {
    try {
      const { roomId, senderId, content } = req.body;
      if (!roomId || !senderId || !content) {
        return res.status(400).json({ message: "roomId, senderId, and content required" });
      }
      const message = await storage.createChatMessage(roomId, senderId, content);

      const io = getIO();
      if (io) {
        io.to(`chat:${roomId}`).emit("new_message", message);
      }

      res.json(message);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/chat/verify-call", async (req, res) => {
    try {
      const { chatRoomId, verified } = req.body;
      if (!chatRoomId || verified === undefined) {
        return res.status(400).json({ message: "chatRoomId and verified required" });
      }

      const room = await storage.getChatRoom(chatRoomId);
      if (!room) return res.status(404).json({ message: "Room not found" });

      // If customer says "No Call" AND advocate never even opened the dialer
      if (!verified && !room.dialerOpenedAt) {
        await storage.deductKtsScore(room.advocateId, 10);
        const io = getIO();
        if (io) {
          io.to(`user:${room.advocateId}`).emit("kts_penalty", {
            points: -10,
            reason: "Call nahi kiya gaya aur dialer bhi nahi khola gaya (15 min penalty)",
          });
        }
      }

      const updated = await storage.updateChatRoomCallVerified(chatRoomId, verified ? "verified" : "no");
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/chat/log-dialer", async (req, res) => {
    try {
      const { chatRoomId } = req.body;
      if (!chatRoomId) return res.status(400).json({ message: "chatRoomId required" });
      const updated = await storage.logDialerOpened(chatRoomId);
      res.json(updated);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Emergency Contacts ===
  app.get("/api/emergency-contacts/:userId", async (req, res) => {
    try {
      const contacts = await storage.getEmergencyContacts(req.params.userId);
      res.json(contacts);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/emergency-contacts/:userId", async (req, res) => {
    try {
      const parsed = insertEmergencyContactSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.flatten() });
      }
      const existing = await storage.getEmergencyContacts(req.params.userId);
      if (existing.length >= 5) {
        return res.status(400).json({ message: "Maximum 5 emergency contacts allowed" });
      }
      const contact = await storage.createEmergencyContact(
        req.params.userId, parsed.data.name, parsed.data.phone, parsed.data.relation
      );
      res.status(201).json(contact);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.delete("/api/emergency-contacts/:userId/:contactId", async (req, res) => {
    try {
      const deleted = await storage.deleteEmergencyContact(req.params.contactId, req.params.userId);
      if (!deleted) return res.status(404).json({ message: "Contact not found" });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === Evidence Files ===
  app.get("/api/evidence/:userId", async (req, res) => {
    try {
      const files = await storage.getEvidenceFiles(req.params.userId);
      res.json(files);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/evidence/:userId", async (req, res) => {
    try {
      const parsed = insertEvidenceFileSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input" });
      }
      const file = await storage.createEvidenceFile(
        req.params.userId, parsed.data.type, parsed.data.dataUrl,
        parsed.data.latitude, parsed.data.longitude
      );
      res.status(201).json(file);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.post("/api/evidence/:userId/:fileId/mark", async (req, res) => {
    try {
      const file = await storage.toggleEvidenceMark(req.params.fileId, req.params.userId);
      if (!file) return res.status(404).json({ message: "File not found" });
      res.json(file);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  app.delete("/api/evidence/:userId/:fileId", async (req, res) => {
    try {
      const deleted = await storage.deleteEvidenceFile(req.params.fileId, req.params.userId);
      if (!deleted) return res.status(404).json({ message: "File not found" });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === SOS Alert (Mock SMS) ===
  app.post("/api/sos/:userId", async (req, res) => {
    try {
      const { latitude, longitude } = req.body;
      const contacts = await storage.getEmergencyContacts(req.params.userId);
      const user = await storage.getUser(req.params.userId);
      const locationStr = latitude && longitude
        ? `https://maps.google.com/?q=${latitude},${longitude}`
        : "Location unavailable";
      const alerts = contacts.map(c => ({
        to: c.phone,
        name: c.name,
        message: `SOS ALERT from ${user?.displayName || 'User'}! I need help! My location: ${locationStr}`,
        status: "sent_mock"
      }));
      console.log(`[MOCK SOS] Alerts sent to ${contacts.length} contacts:`, alerts);
      res.json({ success: true, alertsSent: alerts.length, alerts });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // === AI Chatbot (Legal Assistant) ===
  app.post("/api/ai/chat", checkAiUsage, async (req, res) => {
    try {
      const { messages, guestMessageCount } = req.body;
      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ message: "messages array required" });
      }

      const systemPrompt = `You are "Aasaan Kanoon AI", a 24/7 legal assistant for Indian citizens. Answer in Hinglish (Hindi-English mix). Be concise (2-3 paragraphs max). Reference relevant Indian laws/sections. Give step-by-step guidance for procedures. Never give definitive legal advice. End every response with: "⚠️ Yeh kanooni jankari hai, vakeel ki salah zaroor lein."`;

      const chatMessages = messages.map((m: { role: string; content: string }) => ({
        role: (m.role === "user" ? "user" : "model") as "user" | "model",
        parts: [{ text: m.content }],
      }));

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");

      try {
        const stream = await generateTextStream(chatMessages, {
          systemInstruction: systemPrompt,
          maxTokens: 4096,
        });

        for await (const chunk of stream) {
          const text = chunk.text || "";
          if (text) {
            res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
          }
        }
      } catch (streamErr: any) {
        console.error("[AI Chat Stream Error]:", streamErr?.message || streamErr);
        if (!res.headersSent) {
          return res.status(500).json({ message: "AI model error: " + (streamErr?.message || "Unknown error") });
        }
        res.write(`data: ${JSON.stringify({ error: streamErr?.message || "Stream error" })}\n\n`);
      }

      res.write(`data: ${JSON.stringify({ done: true, aiUsage: (req as any).aiUsageInfo })}\n\n`);
      res.end();
    } catch (e: any) {
      console.error("[AI Chat Error]:", e?.message || e);
      if (res.headersSent) {
        try { res.end(); } catch {}
      } else {
        res.status(500).json({ message: e?.message || "Unknown error" });
      }
    }
  });

  // === AI Situation Solver (Know Your Rights) ===
  app.post("/api/ai/situation-solver", checkAiUsage, async (req, res) => {
    try {
      const { situation } = req.body;
      if (!situation || typeof situation !== "string") {
        return res.status(400).json({ message: "situation text required" });
      }

      const prompt = `Legal rights advisor for Indian citizens. Analyze situation and respond ONLY with JSON:
{"adhikar":"user's legal right in Hinglish","action":"one immediate action step","section":"relevant Indian law section/act","summary":"one-line category"}
Situation: "${situation}"
Respond ONLY with JSON.`;

      const resultText = await generateText(prompt, { maxTokens: 1024 });
      const text = resultText.trim();
      const jsonMatch = text.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        const solution = JSON.parse(jsonMatch[0]);
        return res.json({
          success: true,
          solution: {
            adhikar: solution.adhikar || "Aapka adhikar surakshit hai.",
            action: solution.action || "Apne nazdeeki vakeel se sampark karein.",
            section: solution.section || "Relevant section ki jankari uplabdh nahi hai.",
            summary: solution.summary || "Legal Query",
          },
          aiUsage: (req as any).aiUsageInfo,
        });
      }

      res.json({
        success: true,
        solution: {
          adhikar: "Aapko kanoon ke tahat suraksha milti hai. Kripya apni situation ki detail de kar vakeel se baat karein.",
          action: "Apne nazdeeki legal aid center ya vakeel se sampark karein.",
          section: "Situation ke hisaab se relevant section apply hoga.",
          summary: "Legal Guidance",
        },
        aiUsage: (req as any).aiUsageInfo,
      });
    } catch (e: any) {
      console.error("[Situation Solver Error]:", e);
      res.status(500).json({ message: e.message });
    }
  });

  // === AI Document Scanner ===
  app.post("/api/ai/document-scan", checkAiUsage, async (req, res) => {
    try {
      const { text } = req.body;
      if (!text || typeof text !== "string") {
        return res.status(400).json({ message: "text required" });
      }

      const prompt = `Analyze this legal document/issue for Indian citizens. Respond in Hinglish with bullet points:
1. Document Type 2. Key Points 3. Relevant Indian Laws/Sections 4. Action Items 5. Risk Level (Low/Medium/High)
End with: "⚠️ AI analysis hai, vakeel se zaroor milein."

Text: ${text.slice(0, 4000)}`;

      const resultText = await generateText(prompt, { maxTokens: 2048 });
      const summary = resultText.trim();
      res.json({ summary: summary || "Document ka analysis nahi ho paya. Kripya dobara try karein.", aiUsage: (req as any).aiUsageInfo });
    } catch (e: any) {
      console.error("[Document Scan Error]:", e?.message || e);
      res.status(500).json({ message: e?.message || "Scan failed" });
    }
  });

  app.post("/api/ai/scan", checkAiUsage, async (req, res) => {
    try {
      const { text } = req.body;
      if (!text || typeof text !== "string") {
        return res.status(400).json({ message: "text required" });
      }

      const prompt = `Analyze this legal document/issue for Indian citizens. Respond in Hinglish with bullet points:
1. Document Type 2. Key Points 3. Relevant Indian Laws/Sections 4. Action Items 5. Risk Level (Low/Medium/High)
End with: "⚠️ AI analysis hai, vakeel se zaroor milein."

Text: ${text.slice(0, 4000)}`;

      const resultText = await generateText(prompt, { maxTokens: 2048 });
      const analysis = resultText.trim();
      res.json({ analysis: analysis || "Document ka analysis nahi ho paya. Kripya dobara try karein.", aiUsage: (req as any).aiUsageInfo });
    } catch (e: any) {
      console.error("[AI Scan Error]:", e?.message || e);
      res.status(500).json({ message: e?.message || "Scan failed" });
    }
  });

  // === KTS Leaderboard ===
  app.get("/api/kts/leaderboard/district", async (req, res) => {
    const district = req.query.district as string;
    const userId = req.query.userId as string;
    if (!district) return res.status(400).json({ error: "District required" });

    try {
      const cacheKey = `leaderboard_district_${JSON.stringify(req.query)}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);

      const advocates = await storage.getTopAdvocatesByDistrict(district, 100);
      
      const results = advocates.map((adv, index) => ({
        id: adv.id,
        displayName: adv.displayName,
        ktsMonthlyScore: adv.ktsMonthlyScore || 0,
        practiceDistrict: adv.practiceDistrict,
        isCurrentUser: adv.id === userId,
        rank: index + 1
      }));

      setCache(cacheKey, results);
      res.json(results);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Internal server error" });
    }
  });

  app.get("/api/news/hindi", async (_req, res) => {
    try {
      const cacheKey = `news_hindi_${JSON.stringify(_req.query)}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);
      const RSSParser = (await import("rss-parser")).default;
      const parser = new RSSParser({
        timeout: 8000,
        headers: {
          "User-Agent": "AasaanKanoon/1.0",
          "Accept": "application/rss+xml, application/xml, text/xml",
        },
      });

      const feeds = [
        "https://www.amarujala.com/rss/breaking-news.xml",
        "https://navbharattimes.indiatimes.com/rssfeedstopstories.cms",
        "https://hindi.oneindia.com/rss/hindi-news.xml",
      ];

      const allItems: Array<{
        title: string;
        summary: string;
        link: string;
        image: string;
        source: string;
        publishedAt: string;
      }> = [];

      const stockImages = [
        "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1551836022-d5d88e9218df?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1532375810709-75b1da00537c?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1532274402911-5a369e4c4bb5?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1514222134-b57cbb8ce073?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop",
      ];

      const results = await Promise.allSettled(
        feeds.map(url => parser.parseURL(url))
      );

      for (const result of results) {
        if (result.status === "fulfilled") {
          const feed = result.value;
          const sourceName = feed.title || "Hindi News";
          for (const item of (feed.items || []).slice(0, 5)) {
            const mediaContent = (item as any)["media:content"];
            const enclosure = item.enclosure;
            let image = "";
            if (mediaContent?.$?.url) image = mediaContent.$.url;
            else if (enclosure?.url) image = enclosure.url;
            else if (item.content) {
              const imgMatch = item.content.match(/<img[^>]+src="([^"]+)"/);
              if (imgMatch) image = imgMatch[1];
            }
            if (!image) {
              image = stockImages[allItems.length % stockImages.length];
            }

            const cleanTitle = (item.title || "").replace(/<[^>]*>/g, "").trim();
            const cleanSummary = (item.contentSnippet || item.content || "").replace(/<[^>]*>/g, "").trim().slice(0, 200);
            if (!cleanTitle || !item.link) continue;

            allItems.push({
              title: cleanTitle,
              summary: cleanSummary || cleanTitle,
              link: item.link,
              image,
              source: sourceName,
              publishedAt: item.pubDate || item.isoDate || new Date().toISOString(),
            });
          }
        }
      }

      if (allItems.length === 0) {
        const fallbackNews = [
          { title: "Supreme Court ne Digital Privacy par naya aadesh diya", summary: "Bharat ke Supreme Court ne nagrik ke digital privacy ke adhikar par mahatvapoorn faisla sunaya hai. Ab sarkar ko kisi bhi digital data access karne se pehle court se anumati leni hogi.", link: "https://www.amarujala.com", image: stockImages[0], source: "Amar Ujala", publishedAt: new Date().toISOString() },
          { title: "Naye Shram Kanoon 2026 se majdooron ko milegi badi rahat", summary: "Kendriya sarkar ne naye shram kanoon laagu kiye hain jisme minimum wages mein badhaut aur kaam ke ghanton mein kami ki gayi hai.", link: "https://navbharattimes.indiatimes.com", image: stockImages[1], source: "NavBharat Times", publishedAt: new Date().toISOString() },
          { title: "Cyber Crime ke against naya kanoon: Online fraud par sakht kaarvaahi", summary: "Sarkar ne cyber crime ke khilaf naya kanoon paas kiya hai jisme online fraud karne walon ko 7 saal tak ki saza ho sakti hai.", link: "https://hindi.oneindia.com", image: stockImages[2], source: "Hindi Oneindia", publishedAt: new Date().toISOString() },
          { title: "Mahila Suraksha: Domestic Violence Act mein naye provisions", summary: "Domestic Violence Act mein naye amendments kiye gaye hain jisse mahilaon ko aur majboot suraksha milegi.", link: "https://www.amarujala.com", image: stockImages[3], source: "Amar Ujala", publishedAt: new Date().toISOString() },
          { title: "RTI Portal ab puri tarah se digital: Ghar baithe karein apply", summary: "Right to Information ka naya digital portal launch ho gaya hai. Ab koi bhi naagrik apne mobile se RTI file kar sakta hai.", link: "https://navbharattimes.indiatimes.com", image: stockImages[4], source: "NavBharat Times", publishedAt: new Date().toISOString() },
          { title: "Consumer Court ne e-commerce company par lagaya 50 lakh ka jurmana", summary: "National Consumer Commission ne ek badi e-commerce company par nakli saamaan bechne ke liye 50 lakh rupaye ka jurmana lagaya.", link: "https://hindi.oneindia.com", image: stockImages[5], source: "Hindi Oneindia", publishedAt: new Date().toISOString() },
        ];
        const fallbackResult = { articles: fallbackNews, fromCache: true };
        setCache(cacheKey, fallbackResult);
        return res.json(fallbackResult);
      }

      allItems.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
      const result = { articles: allItems.slice(0, 15), fromCache: false };
      setCache(cacheKey, result);
      res.json(result);
    } catch (e: any) {
      console.error("[Hindi News Error]:", e?.message || e);
      res.status(500).json({ message: "News fetch failed" });
    }
  });

  // ========================
  // === ADMIN PANEL ROUTES ===
  // ========================

  const requireSuperAdmin = async (req: any, res: any, next: any) => {
    const adminId = req.headers['x-admin-id'] as string;
    if (!adminId) return res.status(401).json({ message: "Admin authentication required" });
    const admin = await storage.getUser(adminId);
    if (!admin || !admin.isSuperAdmin) return res.status(403).json({ message: "Super admin access required" });
    req.adminUser = admin;
    next();
  };

  app.get("/api/admin/check", async (req, res) => {
    const adminId = req.headers['x-admin-id'] as string;
    if (!adminId) return res.status(401).json({ isAdmin: false });
    const admin = await storage.getUser(adminId);
    res.json({ isAdmin: admin?.isSuperAdmin === true });
  });

  app.get("/api/admin/analytics", requireSuperAdmin, async (_req, res) => {
    try {
      const analytics = await storage.getAnalytics();
      res.json({
        ...analytics,
        topAdvocates: stripUsersForAdmin(analytics.topAdvocates),
        topCustomers: stripUsersForAdmin(analytics.topCustomers),
        recentUsers: stripUsersForAdmin(analytics.recentUsers),
      });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/district-leaderboard", requireSuperAdmin, async (_req, res) => {
    try {
      const allUsers = await storage.getAllUsers({ role: 'advocate' });
      const advocates = allUsers;

      const districtMap: Record<string, { district: string; state: string; advocates: any[]; totalScore: number; avgScore: number }> = {};
      for (const adv of advocates) {
        const district = adv.practiceDistrict || adv.city || 'Unknown';
        const state = adv.practiceState || '';
        if (!districtMap[district]) {
          districtMap[district] = { district, state, advocates: [], totalScore: 0, avgScore: 0 };
        }
        districtMap[district].advocates.push({
          id: adv.id,
          displayName: adv.displayName || adv.username,
          anonId: adv.advocateId || `adv-${adv.id.slice(-3)}`,
          ktsScore: adv.ktsScore || 0,
          ktsMonthlyScore: adv.ktsMonthlyScore || 0,
          verified: adv.barCouncilAuditStatus === 'verified',
          practiceAreas: adv.practiceAreas || '',
        });
        districtMap[district].totalScore += (adv.ktsScore || 0);
      }

      const districts = Object.values(districtMap).map(d => {
        d.avgScore = d.advocates.length > 0 ? Math.round(d.totalScore / d.advocates.length) : 0;
        d.advocates.sort((a, b) => b.ktsScore - a.ktsScore);
        return d;
      }).sort((a, b) => b.totalScore - a.totalScore);

      res.json(districts);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/users", requireSuperAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const search = req.query.search as string | undefined;
      const filters = {
        city: req.query.city as string,
        role: req.query.role as string,
        sort: req.query.sort as string,
      };
      const data = await storage.getAllUsersPaginated(page, limit, search, filters);
      res.json({ users: stripUsersForAdmin(data.users), total: data.total, page, limit, totalPages: Math.ceil(data.total / limit) });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/users/:userId/blacklist", requireSuperAdmin, async (req, res) => {
    try {
      const { blacklisted } = req.body;
      const user = await storage.setUserBlacklist(req.params.userId, blacklisted);
      if (!user) return res.status(404).json({ message: "User not found" });
      res.json(user);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/advocates", requireSuperAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const search = req.query.search as string | undefined;
      const data = await storage.getUnverifiedAdvocatesPaginated(page, limit, search);
      res.json({ advocates: stripUsersForAdmin(data.advocates), total: data.total, page, limit, totalPages: Math.ceil(data.total / limit) });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/verification-requests", requireSuperAdmin, async (req, res) => {
    try {
      const type = (req.query.type as string) === 'user' ? 'user' : 'advocate';
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const data = await storage.getVerificationRequests(type, page, limit);
      res.json({
        requests: stripUsersForAdmin(data.requests),
        total: data.total,
        page,
        limit,
        totalPages: Math.ceil(data.total / limit),
      });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/advocates/:userId/bci-photo", requireSuperAdmin, async (req, res) => {
    try {
      const user = await storage.getUser(req.params.userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      res.json({ bciPhotoUrl: user.bciPhotoUrl || null });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/advocates/:userId/approve", requireSuperAdmin, async (req, res) => {
    try {
      const user = await storage.approveAdvocate(req.params.userId);
      if (!user) return res.status(404).json({ message: "Advocate not found" });
      try {
        await storage.awardKtsEvent(req.params.userId, 'verification', 30, 'Advocate verification approved by admin');
        await storage.addLockedCredits(req.params.userId, 110, 'verification_bonus', 6);
      } catch {}
      try {
        await storage.createNotification(req.params.userId, 'account_verified', 'Account Approved!', 'Your advocate account has been verified. +30 KTS and +110 AK bonus credited!', JSON.stringify({ navigateTo: '/accounts' }));
      } catch {}
      res.json(stripUserForAdmin(user));
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/advocates/:userId/reject", requireSuperAdmin, async (req, res) => {
    try {
      const { reason } = req.body;
      const user = await storage.rejectAdvocate(req.params.userId, reason);
      if (!user) return res.status(404).json({ message: "Advocate not found" });
      try {
        await storage.createNotification(req.params.userId, 'account_rejected', 'Verification Rejected', `Your advocate verification was rejected.${reason ? ' Reason: ' + reason : ''}`, JSON.stringify({ navigateTo: '/accounts' }));
      } catch {}
      res.json(stripUserForAdmin(user));
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/transactions", requireSuperAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const search = req.query.search as string | undefined;
      const statusFilter = req.query.status as string | undefined;
      const data = await storage.getAllTransactionsPaginated(page, limit, search, statusFilter);
      res.json({ transactions: data.transactions, total: data.total, page, limit, totalPages: Math.ceil(data.total / limit) });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/transactions/:id/update-status", requireSuperAdmin, async (req, res) => {
    try {
      const { status, adminNotes } = req.body;
      if (!status || !['success', 'failed', 'pending', 'refunded'].includes(status)) {
        return res.status(400).json({ message: "Invalid status. Must be: success, failed, pending, refunded" });
      }

      const tx = await storage.getTransactionById(req.params.id);
      if (!tx) return res.status(404).json({ message: "Transaction not found" });
      if (!tx.userId) return res.status(400).json({ message: "Transaction has no associated user" });

      const oldStatus = tx.status || 'success';
      if (oldStatus === status) return res.status(400).json({ message: "Status is already " + status });

      const user = await storage.getUser(tx.userId);
      if (!user) return res.status(404).json({ message: "User not found" });

      const absAmount = Math.abs(tx.amount);

      if (oldStatus === 'failed' && status === 'success') {
        await storage.addLockedCredits(tx.userId, absAmount, 'Admin approved transaction');
      } else if (oldStatus === 'success' && status === 'refunded') {
        await storage.debitWalletPriority(tx.userId, absAmount, 'Admin refunded transaction');
      } else if (oldStatus === 'pending' && status === 'success') {
        await storage.addLockedCredits(tx.userId, absAmount, 'Admin approved pending transaction');
      } else if (oldStatus === 'pending' && status === 'failed') {
      }

      const adminUser = (req as any).session?.userId || 'admin';
      const noteWithTimestamp = `[${new Date().toISOString()}] Status changed: ${oldStatus} → ${status} by admin (${adminUser})${adminNotes ? '. Note: ' + adminNotes : ''}`;
      const existingNotes = tx.adminNotes || '';
      const fullNotes = existingNotes ? existingNotes + '\n' + noteWithTimestamp : noteWithTimestamp;

      const updated = await storage.updateTransactionStatus(req.params.id, status, fullNotes);

      await storage.createNotification(
        tx.userId,
        'transaction_update',
        'Transaction Updated',
        `Your transaction ${tx.txnId || tx.id} status changed to ${status.toUpperCase()}.`,
        JSON.stringify({ navigateTo: '/wallet', txnId: tx.txnId })
      );

      res.json(updated);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/withdrawals", requireSuperAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const search = req.query.search as string | undefined;
      const status = req.query.status as string | undefined;
      const data = await storage.getWithdrawalRequestsPaginated(page, limit, search, status);
      res.json({ withdrawals: data.withdrawals, total: data.total, page, limit, totalPages: Math.ceil(data.total / limit) });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/withdrawals/:id/process", requireSuperAdmin, async (req, res) => {
    try {
      const { status, reason } = req.body;
      const request = await storage.processWithdrawalRequest(req.params.id, status, reason);
      if (!request) return res.status(404).json({ message: "Request not found" });
      res.json(request);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/referrals/leaderboard", requireSuperAdmin, async (req, res) => {
    try {
      const range = (req.query.range as string) || 'all';
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const data = await storage.getReferralLeaderboard(range, page, limit);
      res.json(data);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/referrals/user/:userId", requireSuperAdmin, async (req, res) => {
    try {
      const refs = await storage.getReferralsByReferrer(req.params.userId);
      const fraudFlags = await storage.getReferralFraudFlags(req.params.userId);
      res.json({ referrals: refs, fraudFlags });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/withdrawals/verification", requireSuperAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const data = await storage.getWithdrawalVerificationData(page, limit);
      res.json(data);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/config", requireSuperAdmin, async (_req, res) => {
    try {
      const configs = await storage.getSystemConfigs();
      res.json(configs);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/config", requireSuperAdmin, async (req, res) => {
    try {
      const { key, value, label, category } = req.body;
      if (!key || value === undefined) return res.status(400).json({ message: "Key and value required" });
      const config = await storage.setSystemConfig(key, String(value), label, category);
      res.json(config);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/reports", requireSuperAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const search = req.query.search as string | undefined;
      const status = req.query.status as string | undefined;
      const data = await storage.getReportsPaginated(page, limit, search, status);
      res.json({ reports: data.reports, total: data.total, page, limit, totalPages: Math.ceil(data.total / limit) });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/reports/:id/process", requireSuperAdmin, async (req, res) => {
    try {
      const { status, isFake, moderatorNote } = req.body;
      const report = await storage.processReport(req.params.id, status, isFake || false, moderatorNote);
      if (!report) return res.status(404).json({ message: "Report not found" });
      res.json(report);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.delete("/api/admin/posts/:postId", requireSuperAdmin, async (req, res) => {
    try {
      const deleted = await storage.deleteForumPost(req.params.postId);
      if (!deleted) return res.status(404).json({ message: "Post not found" });
      invalidateCache('forum_posts_');
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/forum/posts", requireSuperAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const filter = req.query.filter as string;
      const data = await storage.getAllForumPostsAdmin(page, limit, filter);
      res.json({ ...data, page, limit, totalPages: Math.ceil(data.total / limit) });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/forum/posts/:postId/replies", requireSuperAdmin, async (req, res) => {
    try {
      const replies = await storage.getForumReplies(req.params.postId);
      const userIds = Array.from(new Set(replies.map(r => r.userId).filter(Boolean))) as string[];
      const allUsers = userIds.length > 0 ? await Promise.all(userIds.map(id => storage.getUser(id))) : [];
      const userMap = new Map(allUsers.filter(Boolean).map(u => [u!.id, u!]));
      const repliesWithUser = replies.map(r => {
        const u = r.userId ? userMap.get(r.userId) : undefined;
        return { ...r, author: u ? { id: u.id, displayName: u.displayName, isShadowBanned: u.isShadowBanned } : null };
      });
      res.json(repliesWithUser);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.delete("/api/admin/forum/replies/:replyId", requireSuperAdmin, async (req, res) => {
    try {
      const deleted = await storage.deleteForumReply(req.params.replyId);
      if (!deleted) return res.status(404).json({ message: "Reply not found" });
      invalidateCache('forum_replies_');
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/forum/warn/:userId", requireSuperAdmin, async (req, res) => {
    try {
      const { postId, reason } = req.body;
      const user = await storage.getUser(req.params.userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      await storage.createNotification(
        req.params.userId,
        'warning',
        'Content Warning',
        reason || 'Your post/reply has been flagged for inappropriate content. Repeated violations may lead to account restrictions.',
        JSON.stringify({ navigateTo: '/forum', postId })
      );
      res.json({ success: true, message: 'Warning notification sent' });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/forum/shadow-ban/:userId", requireSuperAdmin, async (req, res) => {
    try {
      const user = await storage.setShadowBan(req.params.userId, true);
      if (!user) return res.status(404).json({ message: "User not found" });
      invalidateCache('forum_posts_');
      invalidateCache(`user_profile_${req.params.userId}`);
      res.json({ success: true, user: { id: user.id, displayName: user.displayName, isShadowBanned: user.isShadowBanned } });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/forum/shadow-unban/:userId", requireSuperAdmin, async (req, res) => {
    try {
      const user = await storage.setShadowBan(req.params.userId, false);
      if (!user) return res.status(404).json({ message: "User not found" });
      invalidateCache('forum_posts_');
      invalidateCache(`user_profile_${req.params.userId}`);
      await storage.createNotification(
        req.params.userId,
        'account_review',
        'Account Reviewed',
        'Your account has been reviewed and cleared.',
        JSON.stringify({ navigateTo: '/accounts' })
      );
      res.json({ success: true, notificationSent: true, user: { id: user.id, displayName: user.displayName, isShadowBanned: user.isShadowBanned } });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/forum/shadow-banned", requireSuperAdmin, async (_req, res) => {
    try {
      const users = await storage.getShadowBannedUsers();
      res.json(users.map(u => ({ id: u.id, displayName: u.displayName, phone: u.phone, role: u.role, createdAt: u.createdAt, isShadowBanned: u.isShadowBanned })));
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/badges", requireSuperAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const search = req.query.search as string | undefined;
      const status = req.query.status as string | undefined;
      const data = await storage.getBadgeRequestsPaginated(page, limit, search, status);
      res.json({ badges: data.badges, total: data.total, page, limit, totalPages: Math.ceil(data.total / limit) });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/badges/:id/process", requireSuperAdmin, async (req, res) => {
    try {
      const { status } = req.body;
      const badge = await storage.processBadgeRequest(req.params.id, status);
      if (!badge) return res.status(404).json({ message: "Badge request not found" });
      res.json(badge);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/kts/:userId", requireSuperAdmin, async (req, res) => {
    try {
      const { score } = req.body;
      if (score === undefined) return res.status(400).json({ message: "Score required" });
      const user = await storage.setKtsScore(req.params.userId, Number(score));
      if (!user) return res.status(404).json({ message: "User not found" });
      res.json(user);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/seed", async (req, res) => {
    if (process.env.NODE_ENV !== 'development') {
      return res.status(403).json({ message: "Seed only available in development mode" });
    }
    try {
      const { userId } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      const user = await storage.setUserSuperAdmin(userId, true);
      if (!user) return res.status(404).json({ message: "User not found" });

      const defaultConfigs = [
        { key: 'new_user_reward', value: '50', label: 'New User Signup Reward (AK Credits)', category: 'rewards' },
        { key: 'referral_bonus', value: '40', label: 'Referral Bonus (AK Credits)', category: 'rewards' },
        { key: 'universal_referral_code', value: 'KANOON40', label: 'Universal Referral Code (gives 40 AK)', category: 'rewards' },
        { key: 'login_streak_bonus', value: '5', label: 'Daily Login Streak Bonus (AK Credits)', category: 'rewards' },
        { key: 'guest_max_actions', value: '10', label: 'Guest Max Actions Per Day', category: 'limits' },
        { key: 'min_withdrawal', value: '500', label: 'Minimum Withdrawal Amount (AK)', category: 'finance' },
        { key: 'kts_gold_threshold', value: '100', label: 'KTS Gold Rank Threshold', category: 'kts' },
        { key: 'kts_silver_threshold', value: '50', label: 'KTS Silver Rank Threshold', category: 'kts' },
        { key: 'chat_credit_cost', value: '15', label: 'Chat Unlock Credit Cost', category: 'finance' },
        { key: 'advocate_verify_bonus', value: '50', label: 'Advocate Verification Bonus (AK)', category: 'rewards' },
        { key: 'guest_ai_limit', value: '50', label: 'Guest AI Lifetime Limit', category: 'limits' },
        { key: 'member_daily_limit', value: '20', label: 'Member Daily AI Limit', category: 'limits' },
        { key: 'theme_light_bg', value: '#FFFFFF', label: 'Light Mode — Background', category: 'theme' },
        { key: 'theme_light_text', value: '#1A2B47', label: 'Light Mode — Text', category: 'theme' },
        { key: 'theme_light_card', value: '#FFFFFF', label: 'Light Mode — Card', category: 'theme' },
        { key: 'theme_light_accent', value: '#C5A059', label: 'Light Mode — Accent', category: 'theme' },
        { key: 'theme_light_border', value: '#E5E7EB', label: 'Light Mode — Border', category: 'theme' },
        { key: 'theme_dark_bg', value: '#121212', label: 'Dark Mode — Background', category: 'theme' },
        { key: 'theme_dark_text', value: '#F2F2F2', label: 'Dark Mode — Text', category: 'theme' },
        { key: 'theme_dark_card', value: '#1A2B47', label: 'Dark Mode — Card', category: 'theme' },
        { key: 'theme_dark_accent', value: '#C5A059', label: 'Dark Mode — Accent', category: 'theme' },
        { key: 'theme_dark_border', value: '#2A3F5F', label: 'Dark Mode — Border', category: 'theme' },
      ];
      for (const cfg of defaultConfigs) {
        await storage.setSystemConfig(cfg.key, cfg.value, cfg.label, cfg.category);
      }

      // Seed realistic forum posts
      const topics = [
        { q: "Property dispute with siblings over ancestral land in UP, what are my legal rights?", c: "Civil" },
        { q: "Employer in Noida SEZ not paying salary for 3 months. How to file a labor court complaint?", c: "Labour" },
        { q: "Received a fake income tax notice from a suspicious email. How to verify and report?", c: "Criminal" },
        { q: "Divorce procedure in Delhi for mutual consent - what is the minimum separation period?", c: "Family" },
        { q: "Bought a faulty laptop from Amazon, company refusing refund. Consumer court process?", c: "Consumer" },
        { q: "Police in Mumbai refused to file an FIR for mobile snatching. What are my legal options?", c: "Criminal" },
        { q: "Tenant in Bangalore not vacating property after 11-month lease expiry. Legal steps?", c: "Civil" },
        { q: "Child custody laws for fathers in India - can a father get full custody?", c: "Family" },
        { q: "Sexual harassment at workplace by senior manager. Internal Complaints Committee (ICC) process?", c: "Labour" },
        { q: "Online credit card fraud of 75k. Cyber cell reporting process in Hyderabad?", c: "Criminal" },
        { q: "Inheritance rights of daughters in Hindu Undivided Family (HUF) after 2005?", c: "Civil" },
        { q: "Maintenance rights for elderly parents from NRI children under Indian law?", c: "Family" },
        { q: "Termination without notice period in a private firm. Is it a breach of contract?", c: "Labour" },
        { q: "Medical negligence during surgery at a private hospital. How to claim compensation?", c: "Consumer" },
        { q: "Violation of Right to Education (RTE) by a local private school. Writ petition?", c: "Constitutional" },
        { q: "Defamation on Instagram by a fake account. Can I file a criminal defamation case?", c: "Criminal" },
        { q: "Cheque bounce case under Section 138 of NI Act. What is the notice period?", c: "Criminal" },
        { q: "Legal process for child adoption by a single male in India?", c: "Family" },
        { q: "Gratuity eligibility if I worked for 4 years and 7 months. Am I eligible?", c: "Labour" },
        { q: "Misleading '100% money back' ad by a coaching institute. Consumer court help?", c: "Consumer" },
        { q: "Using RTI to get details of a government road construction project in my village.", c: "Constitutional" },
        { q: "Domestic violence protection order - how fast can I get one from the court?", c: "Family" },
        { q: "Gift deed vs Will for ancestral house in Kolkata. Which is more secure?", c: "Civil" },
        { q: "PF withdrawal rejected due to name mismatch in Aadhaar. How to fix?", c: "Labour" },
        { q: "Health insurance claim rejected citing 'lifestyle disease'. What are my rights?", c: "Consumer" },
        { q: "Anticipatory bail process for a false 498A case filed by wife's family?", c: "Criminal" },
        { q: "Privacy rights against CCTV cameras installed by neighbor facing my balcony.", c: "Constitutional" },
        { q: "Minimum wage violation by a security agency. Where to file a complaint?", c: "Labour" },
        { q: "Zomato delivery of stale food causing illness. Can I sue for damages?", c: "Consumer" },
        { q: "PIL for waste management issues in my municipality. How to draft?", c: "Constitutional" },
        { q: "Procedure to get a legal heir certificate for a deceased bank employee.", c: "Civil" },
        { q: "Cyberstalking on LinkedIn - what are the legal remedies for professionals?", c: "Criminal" },
        { q: "Dispute over land acquisition by NHAI for highway expansion. Compensation rights?", c: "Civil" },
        { q: "Custodial torture by local police. Human Rights Commission complaint process?", c: "Criminal" },
        { q: "Hidden processing fees charged by a private bank on a personal loan. Illegal?", c: "Consumer" },
      ];

      for (const topic of topics) {
        if (!topic.q || !topic.c) continue;
        const post = await storage.createForumPost(user.id, topic.q, true, undefined, topic.c);

        await storage.createForumReply(post.id, user.id, "You should definitely consult a lawyer specializing in " + topic.c + " law. Make sure to keep all your documents ready.", true);

        if (Math.random() > 0.4) {
          await storage.createForumReply(post.id, user.id, "I had a similar experience last year. The legal process is slow but you will get justice if your evidence is strong.", false);
        }
      }

      // Seed realistic advocates
      const advocateData = [
        { name: "Adv. Rajesh Khanna", city: "Delhi", phone: "9812345670", id: "D/5421/2008" },
        { name: "Adv. Sunita Deshmukh", city: "Mumbai", phone: "9823456781", id: "MAH/9876/2012" },
        { name: "Adv. Arjun Malhotra", city: "Chandigarh", phone: "9834567892", id: "PH/1234/2015" },
        { name: "Adv. Meenakshi Iyer", city: "Chennai", phone: "9845678903", id: "TN/4567/2010" },
        { name: "Adv. Vikram Singh", city: "Jaipur", phone: "9856789014", id: "RAJ/2345/2014" },
        { name: "Adv. Ananya Roy", city: "Kolkata", phone: "9867890125", id: "WB/7890/2016" }
      ];

      for (const adv of advocateData) {
        const advUser = await storage.createUser({
          username: `adv_${adv.phone}`,
          password: 'password123',
          displayName: adv.name,
          phone: adv.phone,
          city: adv.city,
          role: 'advocate',
        });
        await storage.updateUser(advUser.id, {
          isAdvocate: true,
          barCouncilId: adv.id,
          ktsScore: Math.floor(Math.random() * 80) + 20,
        });
      }

      res.json({ success: true, message: "Admin seeded with 35+ realistic forum posts, replies, and 6 advocate profiles", user });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === KTS Event System ===
  app.post("/api/kts/daily-login", async (req, res) => {
    try {
      const { userId } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      const claimed = await storage.recordDailyLoginKts(userId);
      if (!claimed) return res.json({ success: false, message: "Already claimed today" });
      res.json({ success: true, message: "+5 KTS for daily login", points: 5 });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/kts/award", async (req, res) => {
    try {
      const { userId, type, points, description, meta } = req.body;
      if (!userId || !type || points === undefined) return res.status(400).json({ message: "userId, type, points required" });
      const event = await storage.awardKtsEvent(userId, type, points, description, meta);
      res.json(event);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/kts/events/:userId", async (req, res) => {
    try {
      const events = await storage.getKtsEvents(req.params.userId);
      res.json(events);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/kts/leaderboard", async (req, res) => {
    try {
      const monthly = req.query.monthly === 'true';
      const leaderboard = await storage.getKtsLeaderboard(monthly);
      res.json(leaderboard);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === KTS Penalty Engine ===
  app.post("/api/kts/case-closure-penalty", async (req, res) => {
    try {
      const { advocateId, caseId, closureType, disputedByUser } = req.body;
      if (!advocateId || !caseId) return res.status(400).json({ message: "advocateId and caseId required" });
      if (!disputedByUser) return res.json({ success: true, penalty: 0, message: "No dispute, no penalty" });

      const advocate = await storage.getUser(advocateId);
      if (!advocate) return res.status(404).json({ message: "Advocate not found" });

      let penalty = 0;
      let description = "";
      if (closureType === "pre_start") {
        penalty = -5;
        description = `Pre-start closure penalty for case ${caseId}`;
      } else if (closureType === "mid_case") {
        penalty = -20;
        description = `Mid-case closure penalty for case ${caseId}`;
      }

      if (penalty !== 0) {
        const newScore = Math.max(0, advocate.ktsScore + penalty);
        await storage.updateUser(advocateId, { ktsScore: newScore });
        await storage.logKtsHistory(advocateId, `closure_penalty_${closureType}`, penalty, description, caseId, undefined, advocate.ktsScore, newScore);
        await storage.createNotification(advocateId, 'kts_penalty', 'KTS Penalty', `${penalty} KTS: ${description}`, JSON.stringify({ caseId }));
      }

      res.json({ success: true, penalty, newScore: Math.max(0, advocate.ktsScore + penalty) });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/kts/late-reply-penalty", async (req, res) => {
    try {
      const { advocateId, caseId } = req.body;
      if (!advocateId) return res.status(400).json({ message: "advocateId required" });
      const advocate = await storage.getUser(advocateId);
      if (!advocate) return res.status(404).json({ message: "Advocate not found" });

      const penalty = -10;
      const newScore = Math.max(0, advocate.ktsScore + penalty);
      await storage.updateUser(advocateId, { ktsScore: newScore });
      await storage.logKtsHistory(advocateId, "late_reply", penalty, `Late reply (>5 min) penalty${caseId ? ` for case ${caseId}` : ''}`, caseId, undefined, advocate.ktsScore, newScore);

      res.json({ success: true, penalty, newScore });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/kts/wrong-category-penalty", async (req, res) => {
    try {
      const { advocateId, caseId } = req.body;
      if (!advocateId) return res.status(400).json({ message: "advocateId required" });
      const advocate = await storage.getUser(advocateId);
      if (!advocate) return res.status(404).json({ message: "Advocate not found" });

      const penalty = -25;
      const newScore = Math.max(0, advocate.ktsScore + penalty);
      await storage.updateUser(advocateId, { ktsScore: newScore });
      await storage.logKtsHistory(advocateId, "wrong_category", penalty, `Wrong category penalty${caseId ? ` for case ${caseId}` : ''}`, caseId, undefined, advocate.ktsScore, newScore);

      const freezeUntil = new Date();
      freezeUntil.setDate(freezeUntil.getDate() + 7);
      await storage.setLeadFreeze(advocateId, freezeUntil);
      await storage.createNotification(advocateId, 'kts_penalty', 'Account Frozen', 'Wrong category detected. -25 KTS and leads frozen for 7 days.', JSON.stringify({ freezeUntil }));

      res.json({ success: true, penalty, newScore, frozenUntil: freezeUntil });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/kts/duplicate-account-penalty", async (req, res) => {
    try {
      const { advocateId } = req.body;
      if (!advocateId) return res.status(400).json({ message: "advocateId required" });
      const advocate = await storage.getUser(advocateId);
      if (!advocate) return res.status(404).json({ message: "Advocate not found" });

      const penalty = -50;
      const newScore = Math.max(0, advocate.ktsScore + penalty);
      await storage.updateUser(advocateId, { ktsScore: newScore });
      await storage.logKtsHistory(advocateId, "duplicate_account", penalty, "Duplicate account detected", undefined, undefined, advocate.ktsScore, newScore);

      const freezeUntil = new Date();
      freezeUntil.setDate(freezeUntil.getDate() + 30);
      await storage.setLeadFreeze(advocateId, freezeUntil);
      await storage.createNotification(advocateId, 'kts_penalty', 'Severe Penalty', 'Duplicate account detected. -50 KTS and leads frozen for 30 days.', JSON.stringify({ freezeUntil }));

      res.json({ success: true, penalty, newScore, frozenUntil: freezeUntil });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === KTS Feedback Reward ===
  app.post("/api/kts/case-feedback", async (req, res) => {
    try {
      const { advocateId, caseId, ratings } = req.body;
      if (!advocateId || !caseId || !ratings) return res.status(400).json({ message: "advocateId, caseId, ratings required" });

      const advocate = await storage.getUser(advocateId);
      if (!advocate) return res.status(404).json({ message: "Advocate not found" });

      const totalStars = Object.values(ratings as Record<string, number>).reduce((sum: number, r) => sum + (r as number), 0);
      const ktsReward = totalStars * 2;

      const newScore = advocate.ktsScore + ktsReward;
      await storage.updateUser(advocateId, { ktsScore: newScore });
      await storage.logKtsHistory(advocateId, "case_feedback", ktsReward, `Feedback reward: ${totalStars} stars = +${ktsReward} KTS for case ${caseId}`, caseId, undefined, advocate.ktsScore, newScore);
      await storage.createNotification(advocateId, 'kts_reward', 'Feedback Reward!', `+${ktsReward} KTS earned from client feedback on case ${caseId}`, JSON.stringify({ caseId }));

      res.json({ success: true, ktsReward, newScore });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === Online/Offline Toggle ===
  app.post("/api/advocate/toggle-online", async (req, res) => {
    try {
      const { userId, isOnline } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      await storage.updateUser(userId, { isOnline: !!isOnline, lastActiveAt: new Date() });
      try { const ioInstance = getIO(); ioInstance.emit("advocate_status_change", { advocateId: userId, isOnline: !!isOnline }); } catch {}
      res.json({ success: true, isOnline: !!isOnline });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/advocate/heartbeat", async (req, res) => {
    try {
      const { userId } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      await storage.updateUser(userId, { lastActiveAt: new Date() });
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === KTS History ===
  app.get("/api/kts/history/:userId", async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const offset = (page - 1) * limit;
      const { rows, total } = await storage.getKtsHistory(req.params.userId, limit, offset);
      res.json({ rows, total, page, limit });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === Chat Room Status Management ===
  app.patch("/api/chat/room/:roomId/status", async (req, res) => {
    try {
      const { status, userId } = req.body;
      const validStatuses = ["case_running", "completed", "mutual_settlement", "mutual_closure", "documentation_pending", "under_legal_review", "fees_dispute", "inactive"];
      if (!validStatuses.includes(status)) return res.status(400).json({ message: "Invalid status" });
      const room = await storage.getChatRoom(req.params.roomId);
      if (!room) return res.status(404).json({ message: "Room not found" });
      if (room.customerId !== userId && room.advocateId !== userId) return res.status(403).json({ message: "Not authorized" });

      await storage.updateChatRoomStatus(req.params.roomId, status);

      if (["completed", "mutual_settlement", "mutual_closure"].includes(status)) {
        const advocate = await storage.getUser(room.advocateId);
        if (advocate) {
          const closedBy = userId === room.advocateId ? "advocate" : "customer";
          await storage.logKtsHistory(room.advocateId, "case_" + status, 0, `Case ${room.caseId} ${status.replace(/_/g, ' ')}`, room.caseId, room.customerId, advocate.ktsScore, advocate.ktsScore);
        }
      }

      try { const ioInstance = getIO(); ioInstance.to(`room:${req.params.roomId}`).emit("room_status_changed", { roomId: req.params.roomId, status }); } catch {}
      res.json({ success: true, status });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === Dual Wallet System ===
  app.get("/api/wallet/:userId", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      const lockedEntries = await storage.getActiveLockedEntries(req.params.userId);
      res.json({
        lockedCredits: user.lockedCredits,
        withdrawableBalance: user.withdrawableBalance,
        totalBalance: user.lockedCredits + user.withdrawableBalance,
        lockedEntries: lockedEntries.map(e => ({
          id: e.id,
          amount: e.remainingAmount,
          source: e.source,
          expiresAt: e.expiresAt,
        })),
      });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/wallet/add-locked", async (req, res) => {
    try {
      const { userId, amount, source, expiryMonths } = req.body;
      if (!userId || !amount) return res.status(400).json({ message: "userId, amount required" });
      const entry = await storage.addLockedCredits(userId, amount, source || 'purchase', expiryMonths);
      res.json(entry);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/wallet/spend", async (req, res) => {
    try {
      const { userId, amount, description } = req.body;
      if (!userId || !amount) return res.status(400).json({ message: "userId, amount required" });
      const result = await storage.debitWalletPriority(userId, amount, description || 'Credit spend');
      if (!result.success) return res.status(400).json(result);
      res.json(result);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/wallet/purchase", async (req, res) => {
    try {
      const { userId, pack } = req.body;
      if (!userId || typeof userId !== 'string') return res.status(400).json({ message: "Valid userId required" });
      if (!pack || !['customer', 'advocate'].includes(pack)) return res.status(400).json({ message: "Pack must be 'customer' or 'advocate'" });
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      if (user.isBlacklisted) return res.status(403).json({ message: "Account suspended" });

      let amount = 0;
      let price = 0;
      if (pack === 'customer') {
        amount = 150;
        price = 29;
      } else if (pack === 'advocate') {
        amount = 599;
        price = 249;
      } else {
        return res.status(400).json({ message: "Invalid pack type" });
      }

      await storage.addLockedCredits(userId, amount, `purchase_${pack}`, 6);
      await storage.createTransaction(userId, "purchase", amount, `₹${price} recharge - ${amount} AK Credits (${pack} pack)`);

      try {
        await storage.createNotification(userId, 'credits_added', 'Credits Added!', `${amount} AK Credits have been added to your wallet.`, JSON.stringify({ navigateTo: '/wallet' }));
      } catch {}

      const updatedUser = await storage.getUser(userId);
      res.json({
        success: true,
        message: `${amount} AK Credits added successfully!`,
        lockedCredits: updatedUser?.lockedCredits,
        withdrawableBalance: updatedUser?.withdrawableBalance,
      });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/wallet/withdraw", async (req, res) => {
    try {
      const { userId, amount, upiId } = req.body;
      if (!userId || typeof userId !== 'string') return res.status(400).json({ message: "Valid userId required" });
      if (!amount || typeof amount !== 'number' || amount <= 0) return res.status(400).json({ message: "Valid positive amount required" });
      if (!upiId || typeof upiId !== 'string' || upiId.trim().length < 3) return res.status(400).json({ message: "Valid UPI ID or bank details required" });
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      if (user.isBlacklisted) return res.status(403).json({ message: "Account suspended" });
      if (user.withdrawableBalance < 500) return res.status(400).json({ message: "Minimum 500 AK required for withdrawal" });
      if (amount > user.withdrawableBalance) return res.status(400).json({ message: "Insufficient withdrawable balance" });

      await storage.createWithdrawalRequest(userId, amount);
      await storage.updateUserCredits(userId, user.lockedCredits, user.withdrawableBalance - amount);
      await storage.createTransaction(userId, "withdrawal", -amount, `Withdrawal request - ₹${Math.floor(amount / 5)} to ${upiId}`);

      res.json({ success: true, message: "Withdrawal request submitted. Processing in 2-3 business days." });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === Referral System (Unified: accepts referral code OR universal code) ===
  app.post("/api/referral/apply", async (req, res) => {
    try {
      const { referralCode, refereeId } = req.body;
      if (!referralCode || !refereeId) return res.status(400).json({ message: "referralCode, refereeId required" });

      const user = await storage.getUser(refereeId);
      if (!user) return res.status(404).json({ message: "User not found" });

      const existingReferral = await storage.getReferralByReferee(refereeId);
      const universalRedeemKey = `universal_code_redeemed_${refereeId}`;
      const alreadyRedeemedUniversal = await storage.getSystemConfig(universalRedeemKey);
      if (existingReferral || alreadyRedeemedUniversal) {
        return res.status(400).json({ message: "Aap pehle se ek code use kar chuke hain. Ek user sirf ek baar code redeem kar sakta hai." });
      }

      const codeUpper = referralCode.toUpperCase().trim();

      const universalCode = await storage.getSystemConfig('universal_referral_code');
      if (universalCode && codeUpper === universalCode.toUpperCase().trim()) {
        await storage.addLockedCredits(refereeId, 40, 'universal_referral', 6);
        await storage.setSystemConfig(universalRedeemKey, 'true', `Universal code redeemed by ${refereeId}`, 'redemptions');
        await storage.createTransaction(refereeId, 'universal_referral', 40, 'Universal Referral Code Bonus — 40 AK (Locked)');
        await storage.createNotification(refereeId, 'credits_added', 'Code Redeemed!', '40 AK Credits aapke Locked Wallet mein add ho gaye!', JSON.stringify({ navigateTo: '/wallet' }));
        return res.json({ success: true, type: 'universal', message: "40 AK Credits aapke locked wallet mein add ho gaye!" });
      }

      const referrer = await storage.getUserByReferralCode(codeUpper);
      if (!referrer) return res.status(404).json({ message: "Yeh code valid nahi hai. Sahi referral ya universal code dalein." });
      if (referrer.id === refereeId) return res.status(400).json({ message: "Apna khud ka code use nahi kar sakte." });

      const clientDeviceId = req.body.deviceId || undefined;
      const clientIp = req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || req.socket.remoteAddress || undefined;
      const referral = await storage.createReferral(referrer.id, refereeId, clientDeviceId, clientIp);

      await storage.addLockedCredits(refereeId, 40, 'referral_bonus', 6);
      await storage.createTransaction(refereeId, 'referral_bonus', 40, 'Referral Code Bonus — 40 AK (Locked)');
      await storage.createNotification(refereeId, 'credits_added', 'Referral Bonus!', '40 AK Credits aapke Locked Wallet mein add ho gaye referral se!', JSON.stringify({ navigateTo: '/wallet' }));

      await storage.addWithdrawableCredits(referrer.id, 40);
      await storage.createTransaction(referrer.id, 'referral_reward', 40, 'Referral Reward — Kisi ne aapka code use kiya! +40 AK (Withdrawable)');
      await storage.createNotification(referrer.id, 'credits_added', 'Referral Reward!', 'Kisi ne aapka referral code use kiya! 40 AK aapke Withdrawable Wallet mein add ho gaye!', JSON.stringify({ navigateTo: '/wallet' }));

      await storage.markReferralBonusesGranted(referral.id);

      res.json({ success: true, type: 'referral', message: "40 AK Credits aapke locked wallet mein add ho gaye! Referrer ko bhi 40 AK milenge." });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/referral/redeem-universal", async (req, res) => {
    try {
      const { userId, code } = req.body;
      if (!userId || !code) return res.status(400).json({ message: "userId and code required" });
      const { referralCode, refereeId } = { referralCode: code, refereeId: userId };

      const user = await storage.getUser(refereeId);
      if (!user) return res.status(404).json({ message: "User not found" });

      const existingReferral = await storage.getReferralByReferee(refereeId);
      const universalRedeemKey = `universal_code_redeemed_${refereeId}`;
      const alreadyRedeemedUniversal = await storage.getSystemConfig(universalRedeemKey);
      if (existingReferral || alreadyRedeemedUniversal) {
        return res.status(400).json({ message: "Aap pehle se ek code use kar chuke hain." });
      }

      const codeUpper = referralCode.toUpperCase().trim();
      const universalCode = await storage.getSystemConfig('universal_referral_code');
      if (universalCode && codeUpper === universalCode.toUpperCase().trim()) {
        await storage.addLockedCredits(refereeId, 40, 'universal_referral', 6);
        await storage.setSystemConfig(universalRedeemKey, 'true', `Universal code redeemed by ${refereeId}`, 'redemptions');
        await storage.createTransaction(refereeId, 'universal_referral', 40, 'Universal Referral Code Bonus — 40 AK (Locked)');
        await storage.createNotification(refereeId, 'credits_added', 'Code Redeemed!', '40 AK Credits aapke Locked Wallet mein add ho gaye!', JSON.stringify({ navigateTo: '/wallet' }));
        return res.json({ success: true, message: "40 AK Credits aapke locked wallet mein add ho gaye!" });
      }

      const referrer = await storage.getUserByReferralCode(codeUpper);
      if (!referrer) return res.status(404).json({ message: "Yeh code valid nahi hai." });
      if (referrer.id === refereeId) return res.status(400).json({ message: "Apna khud ka code use nahi kar sakte." });

      const clientDeviceId2 = req.body.deviceId || undefined;
      const clientIp2 = req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || req.socket.remoteAddress || undefined;
      const referral = await storage.createReferral(referrer.id, refereeId, clientDeviceId2, clientIp2);
      await storage.addLockedCredits(refereeId, 40, 'referral_bonus', 6);
      await storage.createTransaction(refereeId, 'referral_bonus', 40, 'Referral Code Bonus — 40 AK (Locked)');
      await storage.createNotification(refereeId, 'credits_added', 'Referral Bonus!', '40 AK Credits aapke Locked Wallet mein add ho gaye!', JSON.stringify({ navigateTo: '/wallet' }));
      await storage.addWithdrawableCredits(referrer.id, 40);
      await storage.createTransaction(referrer.id, 'referral_reward', 40, 'Referral Reward — +40 AK (Withdrawable)');
      await storage.createNotification(referrer.id, 'credits_added', 'Referral Reward!', 'Kisi ne aapka referral code use kiya! 40 AK aapke Withdrawable Wallet mein add ho gaye!', JSON.stringify({ navigateTo: '/wallet' }));
      await storage.markReferralBonusesGranted(referral.id);
      res.json({ success: true, message: "40 AK Credits aapke locked wallet mein add ho gaye!" });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/referral/recharge-extend", async (req, res) => {
    try {
      const { refereeId } = req.body;
      if (!refereeId) return res.status(400).json({ message: "refereeId required" });
      const referral = await storage.getReferralByReferee(refereeId);
      if (!referral) return res.json({ success: false, message: "No referral found" });
      if (referral.validityExtended) return res.json({ success: false, message: "Validity already extended" });
      await storage.extendReferrerValidity(referral.id, 30);
      res.json({ success: true, message: "Referrer validity extended by 30 days" });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === Advocate-Customer Connection Flow ===

  const LEGAL_CATEGORIES = ['Civil', 'Criminal', 'Family', 'Labour', 'Consumer', 'Constitutional', 'Property', 'Corporate'];

  const CATEGORY_KEYWORDS: Record<string, string[]> = {
    'Criminal': ['murder', 'theft', 'robbery', 'assault', 'FIR', 'police', 'bail', 'arrest', 'crime', 'fraud', 'cheating', 'dacoity', 'kidnapping', 'चोरी', 'हत्या', 'गिरफ्तारी', 'जमानत', 'धोखाधड़ी'],
    'Civil': ['property', 'contract', 'agreement', 'dispute', 'damages', 'injunction', 'suit', 'decree', 'civil', 'विवाद', 'अनुबंध', 'संपत्ति'],
    'Family': ['divorce', 'custody', 'maintenance', 'alimony', 'marriage', 'dowry', 'domestic', 'child', 'wife', 'husband', 'तलाक', 'गुजारा', 'दहेज', 'शादी'],
    'Labour': ['salary', 'wages', 'termination', 'employer', 'employee', 'factory', 'compensation', 'provident', 'gratuity', 'वेतन', 'मजदूरी', 'नौकरी'],
    'Consumer': ['product', 'defective', 'service', 'refund', 'warranty', 'consumer', 'complaint', 'shop', 'purchase', 'उपभोक्ता', 'शिकायत', 'वापसी'],
    'Constitutional': ['fundamental', 'rights', 'constitution', 'writ', 'PIL', 'article', 'amendment', 'freedom', 'equality', 'संविधान', 'अधिकार', 'याचिका'],
    'Property': ['land', 'house', 'flat', 'tenant', 'rent', 'registration', 'mutation', 'encroachment', 'जमीन', 'मकान', 'किराया', 'रजिस्ट्री'],
    'Corporate': ['company', 'director', 'shareholder', 'incorporation', 'trademark', 'patent', 'copyright', 'कंपनी', 'ट्रेडमार्क'],
  };

  function matchCategoryByKeywords(query: string): string {
    const lowerQuery = query.toLowerCase();
    let bestMatch = 'Civil';
    let bestCount = 0;
    for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
      const matchCount = keywords.filter(kw => lowerQuery.includes(kw.toLowerCase())).length;
      if (matchCount > bestCount) {
        bestCount = matchCount;
        bestMatch = category;
      }
    }
    return bestMatch;
  }

  app.post("/api/connect/categorize", async (req, res) => {
    try {
      const { query } = req.body;
      if (!query) return res.status(400).json({ message: "query required" });

      const categoryMode = await storage.getSystemConfig('category_logic_mode') || 'system';

      let category = 'Civil';
      let method = 'system';

      if (categoryMode === 'ai') {
        try {
          const aiCategoryText = await generateText(
            `Categorize this Indian legal query into exactly one of these categories: ${LEGAL_CATEGORIES.join(', ')}. Query: "${query}". Reply with only the category name, nothing else.`
          );
          const aiCategory = aiCategoryText?.trim() || '';
          if (LEGAL_CATEGORIES.includes(aiCategory)) {
            category = aiCategory;
            method = 'ai';
          } else {
            category = matchCategoryByKeywords(query);
            method = 'system_fallback';
          }
        } catch (aiError: any) {
          console.error("[connect-categorize] AI error:", aiError?.message || aiError);
          category = matchCategoryByKeywords(query);
          method = 'system_fallback';
        }
      } else {
        category = matchCategoryByKeywords(query);
      }

      res.json({ category, method, categories: LEGAL_CATEGORIES });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/connect/search", async (req, res) => {
    try {
      const { category, city, userId } = req.body;
      if (!category) return res.status(400).json({ message: "category required" });

      const matches = await storage.matchAdvocates(category, city);
      res.json({
        matches: matches.map(m => ({
          anonId: m.anonId || 'adv-???',
          ktsScore: m.ktsScore,
          ktsMonthlyScore: m.ktsMonthlyScore,
          city: m.city,
          category,
        })),
      });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/connect/unlock", async (req, res) => {
    try {
      const { userId, anonId, category, query: userQuery } = req.body;
      if (!userId || !anonId) return res.status(400).json({ message: "userId, anonId required" });

      const anonEntry = await storage.getAnonIdByAnonId(anonId);
      if (!anonEntry) return res.status(404).json({ message: "Advocate not found" });

      const result = await storage.debitWalletPriority(userId, 15, 'Contact unlock - ' + anonId);
      if (!result.success) return res.status(400).json({ message: "Insufficient credits. Need 15 AK." });

      const lead = await storage.createLead(userId, anonEntry.userId, anonId, category || 'Civil', userQuery);
      await storage.unlockLead(lead.id, 'customer');

      try {
        await storage.createNotification(userId, 'credits_deducted', 'Credits Used', '15 AK Credits deducted for advocate contact unlock.', JSON.stringify({ navigateTo: '/wallet' }));
        await storage.createNotification(anonEntry.userId, 'lead_received', 'Someone Unlocked Your Contact', 'A user has unlocked your contact details for a legal query.', JSON.stringify({ navigateTo: '/connect' }));
      } catch {}

      const advocate = await storage.getUser(anonEntry.userId);
      res.json({
        success: true,
        advocateName: advocate?.displayName,
        advocatePhone: advocate?.phone,
        advocateCity: advocate?.city,
        leadId: lead.id,
      });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/connect/acquire-lead", async (req, res) => {
    try {
      const { advocateUserId, leadId } = req.body;
      if (!advocateUserId || !leadId) return res.status(400).json({ message: "advocateUserId, leadId required" });

      const result = await storage.debitWalletPriority(advocateUserId, 30, 'Lead acquisition - ' + leadId);
      if (!result.success) return res.status(400).json({ message: "Insufficient credits. Need 30 AK." });

      const lead = await storage.unlockLead(leadId, 'advocate');
      if (!lead) return res.status(404).json({ message: "Lead not found" });

      try {
        if (lead) {
          await storage.createNotification(advocateUserId, 'credits_deducted', 'Credits Used', '30 AK Credits deducted for lead acquisition.', JSON.stringify({ navigateTo: '/wallet' }));
          await storage.createNotification(lead.customerId, 'lead_accepted', 'Advocate Interested!', 'An advocate has acquired your lead and may contact you soon.', JSON.stringify({ navigateTo: '/connect' }));
        }
      } catch {}

      const customer = await storage.getUser(lead.customerId);
      res.json({
        success: true,
        customerName: customer?.displayName,
        customerPhone: customer?.phone,
        customerCity: customer?.city,
        customerQuery: lead.customerQuery,
        leadId: lead.id,
      });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/connect/leads/:userId", async (req, res) => {
    try {
      const role = (req.query.role as string) === 'advocate' ? 'advocate' : 'customer';
      const leads = await storage.getLeads(req.params.userId, role);
      res.json(leads);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === Document OCR via Gemini ===
  app.post("/api/advocate/ocr-verify", async (req, res) => {
    try {
      const { userId, imageData } = req.body;
      if (!userId || !imageData) return res.status(400).json({ message: "userId, imageData required" });

      let extractedData: any = {};
      try {
        const responseText = await generateText(
          `Extract the following details from this Bar Council ID card image. Return a JSON object with keys: name, enrollmentNumber, year. If you can't find a field, set it to null. Image data: ${imageData.substring(0, 5000)}`
        );
        try {
          const text = responseText || '{}';
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          extractedData = jsonMatch ? JSON.parse(jsonMatch[0]) : {};
        } catch { extractedData = { raw: responseText }; }
      } catch (aiError: any) {
        console.error("[ocr-verify] AI error:", aiError?.message || aiError);
        extractedData = { error: "AI extraction failed, manual review needed" };
      }

      await storage.setBarCouncilAuditStatus(userId, 'pending', JSON.stringify(extractedData));
      res.json({ success: true, status: 'pending', extractedData, message: "Document submitted for admin review" });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === Admin: Audit Queue ===
  app.get("/api/admin/audit-queue", requireSuperAdmin, async (_req, res) => {
    try {
      const queue = await storage.getAuditQueue();
      res.json(stripUsersForAdmin(queue));
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/audit-approve", requireSuperAdmin, async (req, res) => {
    try {
      const { userId } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      await storage.setBarCouncilAuditStatus(userId, 'verified');
      await storage.awardKtsEvent(userId, 'verification', 30, 'Bar Council verification approved by admin');
      await storage.addLockedCredits(userId, 110, 'verification_bonus', 6);
      await storage.approveAdvocate(userId);
      try {
        await storage.createNotification(userId, 'account_verified', 'Bar Council Verified!', 'Your Bar Council ID has been verified. +30 KTS and +110 AK bonus credited!', JSON.stringify({ navigateTo: '/accounts' }));
      } catch {}
      res.json({ success: true, message: "Advocate verified: +30 KTS, +110 AK bonus" });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/audit-reject", requireSuperAdmin, async (req, res) => {
    try {
      const { userId, reason } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      await storage.setBarCouncilAuditStatus(userId, 'rejected', JSON.stringify({ rejectionReason: reason || 'No reason provided' }));
      try {
        await storage.createNotification(userId, 'account_rejected', 'Bar Council Verification Failed', `Your Bar Council verification was rejected.${reason ? ' Reason: ' + reason : ''}`, JSON.stringify({ navigateTo: '/accounts' }));
      } catch {}
      res.json({ success: true, message: "Audit rejected" });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === Admin: Lead Freeze ===
  app.get("/api/admin/lead-frozen", requireSuperAdmin, async (_req, res) => {
    try {
      const frozen = await storage.getLeadFrozenAdvocates();
      res.json(frozen);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/lead-freeze", requireSuperAdmin, async (req, res) => {
    try {
      const { userId, days } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      const freezeUntil = days ? new Date(Date.now() + days * 86400000) : null;
      const user = await storage.setLeadFreeze(userId, freezeUntil);
      res.json({ success: true, user, message: freezeUntil ? `Lead frozen for ${days} days` : 'Lead freeze removed' });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === Admin: Category Logic Switch ===
  app.get("/api/admin/category-mode", requireSuperAdmin, async (_req, res) => {
    try {
      const mode = await storage.getSystemConfig('category_logic_mode') || 'system';
      res.json({ mode });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/category-mode", requireSuperAdmin, async (req, res) => {
    try {
      const { mode } = req.body;
      if (!['system', 'ai'].includes(mode)) return res.status(400).json({ message: "mode must be 'system' or 'ai'" });
      await storage.setSystemConfig('category_logic_mode', mode, 'Category Logic Mode (system/ai)', 'admin');
      res.json({ success: true, mode });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // === TTS (Google Cloud Text-to-Speech) ===
  app.post("/api/tts", async (req, res) => {
    try {
      const { text } = req.body;
      if (!text || typeof text !== 'string') return res.status(400).json({ message: "text required" });

      const apiKey = process.env.GOOGLE_TTS_API_KEY;
      if (!apiKey) return res.status(503).json({ message: "TTS not configured" });

      const cleanText = text.replace(/[*#_⚠️]/g, "").replace(/\n+/g, ". ").slice(0, 800);

      const response = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: { text: cleanText },
          voice: { languageCode: "hi-IN", name: "hi-IN-Neural2-A", ssmlGender: "FEMALE" },
          audioConfig: { audioEncoding: "MP3", speakingRate: 0.95, pitch: 0 },
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        console.error("Google TTS error:", err);
        return res.status(502).json({ message: "TTS failed" });
      }

      const data = await response.json() as { audioContent: string };
      const audioBuffer = Buffer.from(data.audioContent, 'base64');
      res.set({ 'Content-Type': 'audio/mpeg', 'Content-Length': audioBuffer.length.toString() });
      res.send(audioBuffer);
    } catch (e: any) {
      console.error("TTS error:", e.message);
      res.status(500).json({ message: e.message });
    }
  });

  // Pincode lookup API
  app.get("/api/pincode/:pincode", async (req, res) => {
    try {
      const { pincode } = req.params;
      if (!/^\d{6}$/.test(pincode)) {
        return res.status(400).json({ message: "Invalid pincode. Must be 6 digits." });
      }
      const response = await fetch(`https://api.postalpincode.in/pincode/${pincode}`);
      const data = await response.json() as any[];
      if (!data || !data[0] || data[0].Status !== "Success" || !data[0].PostOffice?.length) {
        return res.status(404).json({ message: "Pincode not found" });
      }
      const postOffices = data[0].PostOffice;
      const first = postOffices[0];
      res.json({
        state: first.State,
        district: first.District,
        tehsil: first.Block && first.Block !== "NA" ? first.Block : first.Division,
        postOffices: postOffices.map((po: any) => ({
          name: po.Name,
          block: po.Block,
          division: po.Division,
        })),
      });
    } catch (e: any) {
      console.error("Pincode lookup error:", e.message);
      res.status(500).json({ message: "Pincode lookup failed" });
    }
  });

  // Customer Profile Completion
  app.post("/api/user/:id/complete-profile", async (req, res) => {
    try {
      const userId = req.params.id;
      const existingUser = await storage.getUser(userId);
      if (!existingUser) return res.status(404).json({ message: "User not found" });

      if (existingUser.isAdvocate && existingUser.profileCompleted) {
        const auditStatus = existingUser.barCouncilAuditStatus || 'none';
        if (auditStatus === 'pending') {
          return res.status(403).json({ message: "Profile edit locked — verification review mein hai. Approval ya rejection ke baad edit kar sakte hain." });
        }
        if (auditStatus === 'verified') {
          const unlockUntil = existingUser.profileEditUnlockedUntil;
          if (!unlockUntil || new Date(unlockUntil) < new Date()) {
            return res.status(403).json({ message: "Verified advocate profile cannot be edited directly. Please submit an edit request." });
          }
        }
      }

      const { firstName, fatherName, pincode, village, profileState, profileDistrict, profileTehsil } = req.body;
      if (!firstName || typeof firstName !== 'string' || firstName.trim().length < 2) {
        return res.status(400).json({ message: "First name is required (min 2 chars)" });
      }
      if (!fatherName || typeof fatherName !== 'string' || fatherName.trim().length < 2) {
        return res.status(400).json({ message: "Father's name is required (min 2 chars)" });
      }
      if (!pincode || !/^\d{6}$/.test(pincode)) {
        return res.status(400).json({ message: "Valid 6-digit pincode is required" });
      }
      if (village && (typeof village !== 'string' || village.trim().length < 2)) {
        return res.status(400).json({ message: "Village/Locality must be at least 2 characters if provided" });
      }
      if (!profileState || !profileDistrict) {
        return res.status(400).json({ message: "State and District are required" });
      }

      const user = await storage.completeCustomerProfile(userId, {
        firstName: firstName.trim(),
        fatherName: fatherName.trim(),
        pincode,
        village: village?.trim() || "",
        profileState,
        profileDistrict,
        profileTehsil,
      });
      res.json(user);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // Admin: Delete user
  app.delete("/api/admin/users/:userId", requireSuperAdmin, async (req, res) => {
    try {
      const deleted = await storage.deleteUser(req.params.userId);
      if (!deleted) return res.status(404).json({ message: "User not found" });
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // Admin: Latest registrations
  app.get("/api/admin/latest-registrations", requireSuperAdmin, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const registrations = await storage.getLatestRegistrations(limit);
      res.json(stripUsersForAdmin(registrations));
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/advocates/search", async (req, res) => {
    try {
      const query = req.query.q as string;
      const userPincode = req.query.pincode as string;
      if (!query || query.trim().length < 2) return res.status(400).json({ message: "Query required (min 2 chars)" });
      const advocates = await storage.searchAdvocates(query.trim(), userPincode);
      res.json(advocates);
    } catch (e: any) {
      console.error("Search error:", e);
      res.status(500).json({ message: "Search failed" });
    }
  });

  app.get("/api/notifications/:userId", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const notifs = await storage.getNotifications(req.params.userId, limit);
      res.json(notifs);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/notifications/:userId/unread-count", async (req, res) => {
    try {
      const count = await storage.getUnreadNotificationCount(req.params.userId);
      res.json({ count });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/notifications/:id/read", async (req, res) => {
    try {
      const { userId } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      const notif = await storage.markNotificationRead(req.params.id, userId);
      res.json(notif || { success: true });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/notifications/mark-all-read", async (req, res) => {
    try {
      const { userId } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      await storage.markAllNotificationsRead(userId);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/notifications/clear", async (req, res) => {
    try {
      const { userId } = req.body;
      if (!userId) return res.status(400).json({ message: "userId required" });
      await storage.clearNotifications(userId);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  // Advocate Edit Requests
  app.post("/api/advocate-edit-request", async (req, res) => {
    try {
      const { advocateId, requestText } = req.body;
      if (!advocateId || !requestText?.trim()) {
        return res.status(400).json({ message: "advocateId and requestText required" });
      }
      const request = await storage.createAdvocateEditRequest(advocateId, requestText.trim());
      res.json(request);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/advocate-edit-requests/:advocateId", async (req, res) => {
    try {
      const requests = await storage.getAdvocateEditRequestsByAdvocate(req.params.advocateId);
      res.json(requests);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.get("/api/admin/advocate-edit-requests", requireSuperAdmin, async (req, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 30;
      const search = req.query.search as string | undefined;
      const status = req.query.status as string | undefined;
      const data = await storage.getAdvocateEditRequestsPaginated(page, limit, search, status);
      res.json({ requests: data.requests, total: data.total, page, limit, totalPages: Math.ceil(data.total / limit) });
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  app.post("/api/admin/advocate-edit-requests/:id/process", requireSuperAdmin, async (req, res) => {
    try {
      const { status, adminReason } = req.body;
      if (!status || !['accepted', 'rejected'].includes(status)) {
        return res.status(400).json({ message: "status must be 'accepted' or 'rejected'" });
      }
      const request = await storage.processAdvocateEditRequest(req.params.id, status, adminReason);
      if (!request) return res.status(404).json({ message: "Request not found" });
      
      if (request.advocateId) {
        if (status === 'accepted') {
          await storage.unlockAdvocateProfileEdit(request.advocateId);
        }
        invalidateCache(`user_profile_${request.advocateId}`);

        const statusMsg = status === 'accepted' 
          ? 'Aapki profile edit request accept ho gayi hai. Aap 24 ghante ke liye apni profile edit kar sakte hain.'
          : `Aapki profile edit request reject ho gayi. Reason: ${adminReason || 'N/A'}`;
        await storage.createNotification(
          request.advocateId,
          'advocate_edit_request',
          status === 'accepted' ? 'Edit Request Approved!' : 'Edit Request Rejected',
          statusMsg,
          JSON.stringify({ navigateTo: '/accounts' })
        );
      }
      
      res.json(request);
    } catch (e: any) { res.status(500).json({ message: e.message }); }
  });

  return httpServer;
}

