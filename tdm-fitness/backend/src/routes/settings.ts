import { Router } from "express";
import { eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { appSettings } from "../db/schema.js";

export const settingsRouter = Router();

export type Settings = { weeklyGoal: number; restSeconds: number; barWeight: number };

const DEFAULTS: Settings = { weeklyGoal: 3, restSeconds: 120, barWeight: 45 };

const LIMITS: Record<keyof Settings, { min: number; max: number; label: string }> = {
  weeklyGoal: { min: 1, max: 14, label: "Weekly goal" },
  restSeconds: { min: 0, max: 900, label: "Rest time" },
  barWeight: { min: 0, max: 200, label: "Bar weight" },
};

/** The user's settings, or the defaults until something is saved. */
export async function loadSettings(userId: number): Promise<Settings> {
  const row = await db.query.appSettings.findFirst({ where: eq(appSettings.userId, userId) });
  if (!row) return DEFAULTS;
  return { weeklyGoal: row.weeklyGoal, restSeconds: row.restSeconds, barWeight: row.barWeight };
}

// GET /api/settings
settingsRouter.get("/", async (req, res) => {
  try {
    res.json(await loadSettings(req.user.id));
  } catch (err) {
    console.error("Failed to fetch settings:", err);
    res.status(500).json({ error: "Failed to fetch settings" });
  }
});

// PUT /api/settings { weeklyGoal, restSeconds, barWeight } - whole numbers.
// restSeconds 0 turns the rest timer off.
settingsRouter.put("/", async (req, res) => {
  try {
    const values = { ...DEFAULTS };
    for (const key of Object.keys(LIMITS) as (keyof Settings)[]) {
      const { min, max, label } = LIMITS[key];
      const v = req.body?.[key];
      if (!Number.isInteger(v) || v < min || v > max) {
        return res.status(400).json({ error: `${label} must be a whole number from ${min} to ${max}` });
      }
      values[key] = v;
    }
    await db
      .insert(appSettings)
      .values({ userId: req.user.id, ...values })
      .onConflictDoUpdate({ target: appSettings.userId, set: { ...values, updatedAt: new Date() } });
    res.json(values);
  } catch (err) {
    console.error("Failed to save settings:", err);
    res.status(500).json({ error: "Failed to save settings" });
  }
});
