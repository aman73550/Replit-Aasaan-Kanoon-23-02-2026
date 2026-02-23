import { users, type User, type UpsertUser } from "@shared/models/auth";
import { db } from "../../db";
import { eq } from "drizzle-orm";

export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        id: userData.id,
        email: userData.email ?? null,
        firstName: userData.firstName ?? null,
        displayName: [userData.firstName, userData.lastName].filter(Boolean).join(" ") || null,
        profileImageUrl: userData.profileImageUrl ?? null,
        username: userData.email || `replit_${userData.id}`,
        password: "replit_auth",
        role: "customer",
      })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: userData.email ?? undefined,
          firstName: userData.firstName ?? undefined,
          displayName: [userData.firstName, userData.lastName].filter(Boolean).join(" ") || undefined,
          profileImageUrl: userData.profileImageUrl ?? undefined,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }
}

export const authStorage = new AuthStorage();
