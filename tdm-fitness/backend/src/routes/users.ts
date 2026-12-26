// Managing who has an account. Owner only (see index.ts). Nothing here returns
// what anyone has logged.
import { Router } from "express";
import { and, asc, eq, gt, isNull, lt } from "drizzle-orm";
import { db } from "../db/client.js";
import { accountLinks, users, workouts } from "../db/schema.js";
import { hashToken, newToken } from "../lib/auth.js";
import { requireIntParams } from "../lib/validate.js";

export const usersRouter = Router();
requireIntParams(usersRouter, "id");

const HOUR_MS = 3_600_000;
const INVITE_HOURS = 7 * 24;
const RESET_HOURS = 24;

/** The token is only ever shown here; the database keeps a hash of it. */
async function createLink(userId: number | null, hours: number) {
  await db.delete(accountLinks).where(lt(accountLinks.expiresAt, new Date()));
  const token = newToken();
  const expiresAt = new Date(Date.now() + hours * HOUR_MS);
  await db.insert(accountLinks).values({ tokenHash: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

// GET /api/users - every account, plus invites nobody has used yet.
usersRouter.get("/", async (_req, res) => {
  try {
    const [accounts, invites] = await Promise.all([
      db
        .select({ id: users.id, username: users.username, isAdmin: users.isAdmin, createdAt: users.createdAt })
        .from(users)
        .orderBy(asc(users.id)),
      db
        .select({ id: accountLinks.id, createdAt: accountLinks.createdAt, expiresAt: accountLinks.expiresAt })
        .from(accountLinks)
        .where(and(isNull(accountLinks.userId), gt(accountLinks.expiresAt, new Date())))
        .orderBy(asc(accountLinks.id)),
    ]);
    res.json({ users: accounts, invites });
  } catch (err) {
    console.error("Failed to fetch users:", err);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// POST /api/users/invites - a one-time link to create an account.
usersRouter.post("/invites", async (_req, res) => {
  try {
    res.status(201).json(await createLink(null, INVITE_HOURS));
  } catch (err) {
    console.error("Failed to create an invite:", err);
    res.status(500).json({ error: "Failed to create an invite" });
  }
});

// DELETE /api/users/invites/:id - cancel an unused invite.
usersRouter.delete("/invites/:id", async (req, res) => {
  try {
    const deleted = await db
      .delete(accountLinks)
      .where(and(eq(accountLinks.id, Number(req.params.id)), isNull(accountLinks.userId)))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: "Invite not found" });
    res.status(204).send();
  } catch (err) {
    console.error("Failed to cancel the invite:", err);
    res.status(500).json({ error: "Failed to cancel the invite" });
  }
});

// POST /api/users/:id/reset-link - a one-time link for someone who forgot
// their password. Their old password works until it's used.
usersRouter.post("/:id/reset-link", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const user = await db.query.users.findFirst({ where: eq(users.id, id) });
    if (!user) return res.status(404).json({ error: "User not found" });
    await db.delete(accountLinks).where(eq(accountLinks.userId, id));
    res.status(201).json(await createLink(id, RESET_HOURS));
  } catch (err) {
    console.error("Failed to create a reset link:", err);
    res.status(500).json({ error: "Failed to create a reset link" });
  }
});

// DELETE /api/users/:id - an account and everything it logged.
usersRouter.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id) return res.status(400).json({ error: "You can't remove your own account" });
    const deleted = await db.transaction(async (tx) => {
      // Workouts first: their exercises can't be deleted while in use.
      await tx.delete(workouts).where(eq(workouts.userId, id));
      return tx.delete(users).where(eq(users.id, id)).returning({ id: users.id });
    });
    if (deleted.length === 0) return res.status(404).json({ error: "User not found" });
    res.status(204).send();
  } catch (err) {
    console.error("Failed to remove the user:", err);
    res.status(500).json({ error: "Failed to remove the user" });
  }
});
