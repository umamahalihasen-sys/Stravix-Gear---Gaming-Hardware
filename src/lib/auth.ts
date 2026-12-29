import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { eq, and, isNull } from "drizzle-orm";
import { db } from "@/db";
import { users, roles, userRoles } from "@/db/schema";
import { getAuthSecret } from "./secrets";
import { canAccess } from "./utils";

const COOKIE = "sg_session";

export type SessionUser = { id: string; fullName: string; email: string; phone: string | null; roles: string[] };

export const hashPassword = (p: string) => bcrypt.hash(p, 12);
export const verifyPassword = (p: string, h: string) => bcrypt.compare(p, h);

export async function createSession(userId: string) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getAuthSecret());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true" || (process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false"),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export const getUserRoles = async (userId: string) =>
  (
    await db
      .select({ name: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(eq(userRoles.userId, userId))
  ).map((r) => r.name);

export const getSession = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getAuthSecret(), { algorithms: ["HS256"] });
    const uid = payload.uid;
    if (typeof uid !== "string" || !/^[0-9a-f-]{36}$/i.test(uid)) return null;
    const [u] = await db.select().from(users).where(and(eq(users.id, uid), isNull(users.deletedAt)));
    if (!u || u.accountStatus !== "active") return null;
    return { id: u.id, fullName: u.fullName, email: u.email, phone: u.phone, roles: await getUserRoles(u.id) };
  } catch {
    return null;
  }
});

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function requireUser() {
  const s = await getSession();
  if (!s) throw new HttpError(401, "Please sign in to continue");
  return s;
}

/** Server-boundary authorization: throws 401/403 unless the user may use the admin section. */
export async function requireSection(section: string) {
  const s = await requireUser();
  if (!canAccess(s.roles, section)) throw new HttpError(403, "You do not have permission for this action");
  return s;
}

export const isStaff = (s: SessionUser | null) => !!s && s.roles.some((r) => r !== "customer");
