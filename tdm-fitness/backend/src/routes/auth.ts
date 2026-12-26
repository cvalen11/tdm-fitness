import { Router } from "express";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "../db/client.js";
import { accountLinks, logins, users } from "../db/schema.js";
import {
  clearFailures,
  countAttempt,
  currentUser,
  endLogin,
  hashPassword,
  hashToken,
  requireUser,
  startLogin,
  tooManyFailures,
  verifyPassword,
} from "../lib/auth.js";
import { addStarterExercises } from "../lib/starterExercises.js";
import { isUniqueViolation } from "../lib/validate.js";

export const authRouter = Router();

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 200;
const NAME_TAKEN = "That username is taken. Pick another one.";
const DEAD_LINK = "This link has expired or was already used. Ask for a new one.";

const cleanUsername = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");

function usernameError(username: string): string | null {
  return /^[a-z0-9._-]{3,30}$/.test(username)
    ? null
    : "Username must be 3 to 30 letters, numbers, dots, dashes or underscores";
}

function passwordError(v: unknown): string | null {
  if (typeof v !== "string" || v.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters`;
  return v.length > MAX_PASSWORD ? `Password must be at most ${MAX_PASSWORD} characters` : null;
}

/** The owner's account until it has a password. Null once it's set up. */
const ownerToSetUp = () =>
  db.query.users.findFirst({ where: and(eq(users.isAdmin, true), isNull(users.passwordHash)) });

// GET /api/auth/me - who is signed in, if anyone.
authRouter.get("/me", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    const user = await currentUser(req, res);
    res.json({ user, needsSetup: !user && (await ownerToSetUp()) !== undefined });
  } catch (err) {
    console.error("Failed to check the login:", err);
    res.status(500).json({ error: "Failed to check the login" });
  }
});

// POST /api/auth/setup { username, password } - the owner's first visit. Only
// works while the owner has no password; it takes over all data logged before
// accounts existed.
authRouter.post("/setup", async (req, res) => {
  try {
    const username = cleanUsername(req.body.username);
    const invalid = usernameError(username) ?? passwordError(req.body.password);
    if (invalid) return res.status(400).json({ error: invalid });
    if (!(await ownerToSetUp())) return res.status(409).json({ error: "This site is already set up. Log in instead." });

    const passwordHash = await hashPassword(req.body.password);
    const owner = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(users)
        .set({ username, passwordHash })
        .where(and(eq(users.isAdmin, true), isNull(users.passwordHash)))
        .returning({ id: users.id });
      if (!updated) return null;
      await tx.delete(logins).where(eq(logins.userId, updated.id));
      await addStarterExercises(tx, updated.id);
      return updated;
    });
    if (!owner) return res.status(409).json({ error: "This site is already set up. Log in instead." });
    await startLogin(req, res, owner.id);
    res.status(204).send();
  } catch (err) {
    if (isUniqueViolation(err)) return res.status(409).json({ error: NAME_TAKEN });
    console.error("Failed to set up the site:", err);
    res.status(500).json({ error: "Failed to set up the site" });
  }
});

// POST /api/auth/login { username, password }
authRouter.post("/login", async (req, res) => {
  try {
    const username = cleanUsername(req.body.username).slice(0, 30);
    const { password } = req.body;
    if (!username || typeof password !== "string" || !password || password.length > MAX_PASSWORD) {
      return res.status(400).json({ error: "Enter your username and password" });
    }
    if (tooManyFailures(username)) {
      return res.status(429).json({ error: "Too many wrong passwords. Wait 15 minutes and try again." });
    }
    countAttempt(username);
    const user = await db.query.users.findFirst({ where: eq(users.username, username) });
    if (!(await verifyPassword(password, user?.passwordHash)) || !user) {
      return res.status(401).json({ error: "Wrong username or password" });
    }
    clearFailures(username);
    await startLogin(req, res, user.id);
    res.status(204).send();
  } catch (err) {
    console.error("Failed to log in:", err);
    res.status(500).json({ error: "Failed to log in" });
  }
});

// POST /api/auth/logout
authRouter.post("/logout", async (req, res) => {
  try {
    await endLogin(req, res);
    res.status(204).send();
  } catch (err) {
    console.error("Failed to log out:", err);
    res.status(500).json({ error: "Failed to log out" });
  }
});

const liveLink = (token: unknown) =>
  and(eq(accountLinks.tokenHash, hashToken(String(token ?? ""))), gt(accountLinks.expiresAt, new Date()));

// POST /api/auth/link { token } - what a link is for. username is null for an
// invite, or the account whose password it resets.
authRouter.post("/link", async (req, res) => {
  try {
    const [link] = await db
      .select({ username: users.username })
      .from(accountLinks)
      .leftJoin(users, eq(accountLinks.userId, users.id))
      .where(liveLink(req.body.token));
    if (!link) return res.status(404).json({ error: DEAD_LINK });
    res.json(link);
  } catch (err) {
    console.error("Failed to check the link:", err);
    res.status(500).json({ error: "Failed to check the link" });
  }
});

// POST /api/auth/link/use { token, username, password } - create the invited
// account, or set a new password (username is then ignored).
authRouter.post("/link/use", async (req, res) => {
  try {
    const username = cleanUsername(req.body.username);
    const badPassword = passwordError(req.body.password);
    if (badPassword) return res.status(400).json({ error: badPassword });
    const link = await db.query.accountLinks.findFirst({ where: liveLink(req.body.token) });
    if (!link) return res.status(404).json({ error: DEAD_LINK });
    if (link.userId === null) {
      const badName = usernameError(username);
      if (badName) return res.status(400).json({ error: badName });
    }

    const passwordHash = await hashPassword(req.body.password);
    const userId = await db.transaction(async (tx) => {
      // Deleting it first means only one of two simultaneous uses gets through.
      // If the username turns out to be taken, this is undone too.
      const [used] = await tx.delete(accountLinks).where(liveLink(req.body.token)).returning();
      if (!used) return null;
      if (used.userId !== null) {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, used.userId));
        await tx.delete(logins).where(eq(logins.userId, used.userId));
        return used.userId;
      }
      const [created] = await tx.insert(users).values({ username, passwordHash }).returning({ id: users.id });
      await addStarterExercises(tx, created.id);
      return created.id;
    });
    if (userId === null) return res.status(404).json({ error: DEAD_LINK });
    await startLogin(req, res, userId);
    res.status(204).send();
  } catch (err) {
    if (isUniqueViolation(err)) return res.status(409).json({ error: NAME_TAKEN });
    console.error("Failed to use the link:", err);
    res.status(500).json({ error: "Failed to use the link" });
  }
});

// POST /api/auth/password { currentPassword, newPassword } - also signs out
// every other device.
authRouter.post("/password", requireUser, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const { id, username } = req.user;
    const invalid = passwordError(newPassword);
    if (invalid) return res.status(400).json({ error: invalid });
    if (tooManyFailures(username)) {
      return res.status(429).json({ error: "Too many wrong passwords. Wait 15 minutes and try again." });
    }
    countAttempt(username);
    const user = await db.query.users.findFirst({ where: eq(users.id, id) });
    const current = typeof currentPassword === "string" ? currentPassword.slice(0, MAX_PASSWORD + 1) : "";
    if (!(await verifyPassword(current, user?.passwordHash))) {
      return res.status(400).json({ error: "Your current password is wrong" });
    }
    clearFailures(username);
    const passwordHash = await hashPassword(newPassword);
    await db.update(users).set({ passwordHash }).where(eq(users.id, id));
    await db.delete(logins).where(eq(logins.userId, id));
    await startLogin(req, res, id);
    res.status(204).send();
  } catch (err) {
    console.error("Failed to change the password:", err);
    res.status(500).json({ error: "Failed to change the password" });
  }
});
