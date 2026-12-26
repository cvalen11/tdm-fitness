import { Router } from "express";
import { and, asc, eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { cardioSessions } from "../db/schema.js";
import { ACTIVITIES, isActivity, type CardioSession, type DetailField } from "../lib/cardio.js";
import { isIsoDate, requireIntParams } from "../lib/validate.js";

export const cardioRouter = Router();
requireIntParams(cardioRouter, "id");

type Row = typeof cardioSessions.$inferSelect;
type NewRow = Omit<typeof cardioSessions.$inferInsert, "userId">;

const toNumber = (v: string | null) => (v === null ? null : Number(v));

function toSession({ createdAt: _createdAt, userId: _userId, ...row }: Row): CardioSession {
  return {
    ...row,
    activity: row.activity as CardioSession["activity"],
    distance: toNumber(row.distance),
    level: toNumber(row.level),
    speed: toNumber(row.speed),
    incline: toNumber(row.incline),
    bestSeconds: toNumber(row.bestSeconds),
  };
}

/** Every cardio session of a user, oldest first. */
export async function loadCardio(userId: number): Promise<CardioSession[]> {
  const rows = await db
    .select()
    .from(cardioSessions)
    .where(eq(cardioSessions.userId, userId))
    .orderBy(asc(cardioSessions.date), asc(cardioSessions.id));
  return rows.map(toSession);
}

type NumberField = DetailField | "effort" | "heartRate" | "calories";
const LIMITS: Record<NumberField, { label: string; min: number; max: number; whole: boolean }> = {
  distance: { label: "Distance", min: 0.01, max: 99_999, whole: false },
  level: { label: "Level", min: 0, max: 100, whole: false },
  floors: { label: "Floors", min: 1, max: 9_999, whole: true },
  speed: { label: "Speed", min: 0.1, max: 30, whole: false },
  incline: { label: "Incline", min: 0, max: 50, whole: false },
  rounds: { label: "Rounds", min: 1, max: 999, whole: true },
  workSeconds: { label: "Seconds per sprint", min: 1, max: 3_600, whole: true },
  restSeconds: { label: "Rest", min: 0, max: 3_600, whole: true },
  bestSeconds: { label: "Best time", min: 0.1, max: 3_600, whole: false },
  effort: { label: "Effort", min: 1, max: 4, whole: true },
  heartRate: { label: "Heart rate", min: 30, max: 250, whole: true },
  calories: { label: "Calories", min: 1, max: 9_999, whole: true },
};

/** Checks a whole session. Details that don't fit the activity are dropped. */
function parseSession(body: Record<string, unknown>): { error: string } | { values: NewRow } {
  const { date, activity, durationSeconds, notes } = body;
  if (!isIsoDate(date)) return { error: "date must be a real date (YYYY-MM-DD)" };
  if (!isActivity(activity)) return { error: "Unknown cardio activity" };
  if (!Number.isInteger(durationSeconds) || (durationSeconds as number) < 1 || (durationSeconds as number) > 86_400) {
    return { error: "Time must be between 1 second and 24 hours" };
  }
  if (notes !== undefined && notes !== null && (typeof notes !== "string" || notes.length > 1000)) {
    return { error: "Notes must be text of up to 1000 characters" };
  }

  const allowed: NumberField[] = [...ACTIVITIES[activity].fields, "effort", "heartRate", "calories"];
  const n = {} as Record<NumberField, number | null>;
  for (const key of Object.keys(LIMITS) as NumberField[]) {
    const v = allowed.includes(key) ? body[key] ?? null : null;
    const { label, min, max, whole } = LIMITS[key];
    if (v !== null && !(typeof v === "number" && v >= min && v <= max && (!whole || Number.isInteger(v)))) {
      return { error: `${label} must be a ${whole ? "whole " : ""}number from ${min} to ${max.toLocaleString("en-US")}` };
    }
    n[key] = v as number | null;
  }

  const text = (v: number | null) => (v === null ? null : String(v));
  return {
    values: {
      ...n,
      date,
      activity,
      durationSeconds: durationSeconds as number,
      distance: text(n.distance),
      level: text(n.level),
      speed: text(n.speed),
      incline: text(n.incline),
      bestSeconds: text(n.bestSeconds),
      notes: notes?.trim() || null,
    },
  };
}

// GET /api/cardio - every session, most recent first
cardioRouter.get("/", async (req, res) => {
  try {
    res.json((await loadCardio(req.user.id)).reverse());
  } catch (err) {
    console.error("Failed to fetch cardio:", err);
    res.status(500).json({ error: "Failed to fetch cardio" });
  }
});

// POST /api/cardio - log a session
cardioRouter.post("/", async (req, res) => {
  try {
    const parsed = parseSession(req.body);
    if ("error" in parsed) return res.status(400).json(parsed);
    const [created] = await db
      .insert(cardioSessions)
      .values({ ...parsed.values, userId: req.user.id })
      .returning();
    res.status(201).json(toSession(created));
  } catch (err) {
    console.error("Failed to log cardio:", err);
    res.status(500).json({ error: "Failed to log cardio" });
  }
});

// PUT /api/cardio/:id - replace a session
cardioRouter.put("/:id", async (req, res) => {
  try {
    const parsed = parseSession(req.body);
    if ("error" in parsed) return res.status(400).json(parsed);
    const [updated] = await db
      .update(cardioSessions)
      .set(parsed.values)
      .where(and(eq(cardioSessions.id, Number(req.params.id)), eq(cardioSessions.userId, req.user.id)))
      .returning();
    if (!updated) return res.status(404).json({ error: "Cardio session not found" });
    res.json(toSession(updated));
  } catch (err) {
    console.error("Failed to update cardio:", err);
    res.status(500).json({ error: "Failed to update cardio" });
  }
});

// DELETE /api/cardio/:id
cardioRouter.delete("/:id", async (req, res) => {
  try {
    const deleted = await db
      .delete(cardioSessions)
      .where(and(eq(cardioSessions.id, Number(req.params.id)), eq(cardioSessions.userId, req.user.id)))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: "Cardio session not found" });
    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete cardio:", err);
    res.status(500).json({ error: "Failed to delete cardio" });
  }
});
