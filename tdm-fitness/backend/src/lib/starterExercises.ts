import { eq } from "drizzle-orm";
import type { Tx } from "../db/client.js";
import { exercises } from "../db/schema.js";

// The exercise library a new account starts with. Exercises in `defaults` are
// auto-added, in this order, when a workout of that type is started.
const STARTER = {
  Push: {
    defaults: ["Bench Press", "Incline Press", "Shoulder Press", "Tricep Extensions", "Lateral Raises"],
    others: [],
  },
  Pull: {
    defaults: ["Pulldowns", "Low Row", "High Row", "Curls", "Face Pulls"],
    others: ["Weighted Pull Ups", "Bent Over Rows", "Dumbbell Rows"],
  },
  Legs: {
    defaults: ["Squat", "RDL", "Hip Thrust", "Leg Extension", "Hamstring Curls"],
    others: [],
  },
};

/** Gives a user the starter exercises, leaving alone any names they already have. */
export async function addStarterExercises(tx: Tx, userId: number) {
  const existing = await tx.select({ name: exercises.name }).from(exercises).where(eq(exercises.userId, userId));
  const taken = new Set(existing.map((e) => e.name.toLowerCase()));

  const rows = (["Push", "Pull", "Legs"] as const).flatMap((workoutType) => [
    ...STARTER[workoutType].defaults.map((name, i) => ({
      userId,
      name,
      workoutType,
      isDefault: true,
      defaultOrder: i + 1,
    })),
    ...STARTER[workoutType].others.map((name) => ({ userId, name, workoutType })),
  ]);
  const missing = rows.filter((r) => !taken.has(r.name.toLowerCase()));
  if (missing.length) await tx.insert(exercises).values(missing);
}
