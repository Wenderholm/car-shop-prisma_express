import type { Request, Response } from "express";
import type { User } from "../shared/types.js";
import { getUserById } from "./db.js";

const AUTH_COOKIE_NAME = "auth_token";

export function generateToken(userId: number): string {
  return Buffer.from(String(userId), "utf8").toString("base64url");
}

export function getUserIdFromToken(token: string): number | null {
  try {
    const userId = Buffer.from(token, "base64url").toString("utf8");
    return userId ? Number(userId) : null;
  } catch {
    return null;
  }
}

export function setAuthCookie(res: Response, token: string): void {
  res.setHeader(
    "Set-Cookie",
    `${AUTH_COOKIE_NAME}=${token}; HttpOnly; Path=/; Max-Age=86400; SameSite=Lax`,
  );
}

export function clearAuthCookie(res: Response): void {
  res.setHeader(
    "Set-Cookie",
    `${AUTH_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`,
  );
}

export function parseCookies(req: Request): Record<string, string> {
  const cookieHeader = req.headers.cookie;
  const cookies: Record<string, string> = {};

  if (!cookieHeader) {
    return cookies;
  }

  const cookiePairs = cookieHeader.split("; ");
  for (const pair of cookiePairs) {
    const separatorIndex = pair.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = pair.slice(0, separatorIndex);
    const value = pair.slice(separatorIndex + 1);
    cookies[key] = value;
  }

  return cookies;
}

export function getAuthCookieName(): string {
  return AUTH_COOKIE_NAME;
}

export async function getCurrentUser(req: Request): Promise<User | null> {
  const cookies = parseCookies(req);
  const token = cookies[getAuthCookieName()];
  if (!token) {
    return null;
  }

  const userId = getUserIdFromToken(token);
  if (!userId) {
    return null;
  }
  return await getUserById(userId);
}

export async function requireAuth(
  req: Request,
  res: Response,
): Promise<User | null> {
  const currentUser = await getCurrentUser(req);

  if (!currentUser) {
    res.status(401).json({
      error: "Brak autoryzacji",
    });

    return null;
  }

  return currentUser;
}
