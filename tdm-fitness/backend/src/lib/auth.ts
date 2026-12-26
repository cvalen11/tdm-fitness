// Passwords, login cookies and one-time links. Everything uses Node's built-in
// crypto, so there are no extra dependencies.
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { CookieOptions, Request, RequestHandler, Response } from "express";
import { and, eq, gt, lt } from "drizzle-orm";
import { db } from "../db/client.js";
import { logins, users } from "../db/schema.js";

export type User = { id: number; username: string; isAdmin: boolean };

declare global {
  namespace Express {
    interface Request {
      /** The signed-in user. Set by requireUser, so only on routes behind it. */
      user: User;
    }
  }
}

// --- Passwords ---

// OWASP's scrypt setting with the least memory (16 MB a time), to fit the
// container's limit.
const SCRYPT = { N: 2 ** 14, r: 8, p: 5 };
const KEY_BYTES = 32;

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    // normalize: the same accented letter can be typed as different bytes.
    scrypt(password.normalize("NFKC"), salt, KEY_BYTES, SCRYPT, (err, key) => (err ? reject(err) : resolve(key)))
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}:${(await derive(password, salt)).toString("base64")}`;
}

/** Takes as long with no stored hash, so timing doesn't reveal who has an account. */
export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const [salt, key] = (stored ?? ":").split(":").map((part) => Buffer.from(part, "base64"));
  const actual = await derive(password, salt);
  return key.length === KEY_BYTES && timingSafeEqual(actual, key);
}

// --- Random tokens ---

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

// --- Logins ---

const DAY_MS = 86_400_000;
const LOGIN_DAYS = 90;

// The site is reachable over both http://:4000 and https://:4443, and browsers
// share cookies between ports. A Secure cookie can't be replaced over http, so
// each needs its own name or signing in over http would silently fail.
const cookieName = (req: Request) => (req.secure ? "__Host-tdm_login" : "tdm_login");
const cookieOptions = (req: Request): CookieOptions => ({
  httpOnly: true,
  sameSite: "lax",
  secure: req.secure,
  path: "/",
});

function readToken(req: Request): string | null {
  const prefix = `${cookieName(req)}=`;
  const cookie = req.headers.cookie?.split("; ").find((c) => c.startsWith(prefix));
  return cookie ? cookie.slice(prefix.length) : null;
}

const newExpiry = () => new Date(Date.now() + LOGIN_DAYS * DAY_MS);

function sendCookie(req: Request, res: Response, token: string) {
  res.cookie(cookieName(req), token, { ...cookieOptions(req), maxAge: LOGIN_DAYS * DAY_MS });
}

async function forgetLogin(req: Request) {
  const token = readToken(req);
  if (token) await db.delete(logins).where(eq(logins.tokenHash, hashToken(token)));
}

/** Signs this browser in, in place of whoever was signed in on it. */
export async function startLogin(req: Request, res: Response, userId: number) {
  await forgetLogin(req);
  await db.delete(logins).where(lt(logins.expiresAt, new Date()));
  const token = newToken();
  await db.insert(logins).values({ tokenHash: hashToken(token), userId, expiresAt: newExpiry() });
  sendCookie(req, res, token);
}

export async function endLogin(req: Request, res: Response) {
  await forgetLogin(req);
  res.clearCookie(cookieName(req), cookieOptions(req));
}

/** Who this browser is signed in as. Using the app keeps extending the login. */
export async function currentUser(req: Request, res: Response): Promise<User | null> {
  const token = readToken(req);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const [row] = await db
    .select({ id: users.id, username: users.username, isAdmin: users.isAdmin, expiresAt: logins.expiresAt })
    .from(logins)
    .innerJoin(users, eq(logins.userId, users.id))
    .where(and(eq(logins.tokenHash, tokenHash), gt(logins.expiresAt, new Date())));
  if (!row) return null;

  const { expiresAt, ...user } = row;
  if (expiresAt.getTime() < Date.now() + (LOGIN_DAYS - 1) * DAY_MS) {
    await db.update(logins).set({ expiresAt: newExpiry() }).where(eq(logins.tokenHash, tokenHash));
    sendCookie(req, res, token);
  }
  return user;
}

export const requireUser: RequestHandler = async (req, res, next) => {
  try {
    const user = await currentUser(req, res);
    if (!user) return res.status(401).json({ error: "Please log in again." });
    req.user = user;
    // Browsers must check back with the server before reusing an answer, since
    // someone else may be signed in by then.
    res.set("Cache-Control", "private, no-cache");
    next();
  } catch (err) {
    next(err);
  }
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (req.user.isAdmin) return next();
  res.status(403).json({ error: "Only the site's owner can do this." });
};

// --- Slowing down password guessing ---

const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60_000;
const failures = new Map<string, { count: number; until: number }>();

/** Per username, since everyone looks alike from behind the HTTPS proxy. */
export function tooManyFailures(username: string): boolean {
  const f = failures.get(username);
  return f !== undefined && f.until > Date.now() && f.count >= MAX_FAILURES;
}

/** Counted before the password is checked, so parallel guesses count too. */
export function countAttempt(username: string) {
  const now = Date.now();
  for (const [name, f] of failures) if (f.until <= now) failures.delete(name);
  const f = failures.get(username);
  if (f) f.count++;
  else failures.set(username, { count: 1, until: now + WINDOW_MS });
}

export const clearFailures = (username: string) => failures.delete(username);
