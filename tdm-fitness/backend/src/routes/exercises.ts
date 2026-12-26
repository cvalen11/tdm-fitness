import { Router } from "express";
import { db } from "../db/client.js";
import { exercises, workoutExercises } from "../db/schema.js";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { requireIntParams } from "../lib/validate.js";
import { ownWorkoutExercises } from "../lib/ownership.js";
import { suggestNextTarget, exerciseBest, loggedSets, pickLastSession } from "../lib/analytics.js";

export const exercisesRouter = Router();
requireIntParams(exercisesRouter, "id");

/**
 * Error for a new exercise name, or null when it's free. A user's names are
 * unique ignoring case and type, because CSV import matches exercises by name.
 */
async function nameError(userId: number, name: unknown, exceptId = 0): Promise<string | null> {
  if (typeof name !== "string" || !name.trim()) return "name is required";
  if (name.trim().length > 100) return "name must be at most 100 characters";
  const [taken] = await db
    .select({ name: exercises.name, isActive: exercises.isActive })
    .from(exercises)
    .where(
      and(
        eq(exercises.userId, userId),
        sql`lower(${exercises.name}) = ${name.trim().toLowerCase()}`,
        ne(exercises.id, exceptId)
      )
    )
    .limit(1);
  if (!taken) return null;
  return `"${taken.name}" is already in the library${taken.isActive ? "" : " (deactivated)"}.`;
}

// GET /api/exercises - list all exercises (active by default), grouped by
// workout type on the frontend. Kept simple for now; filtering/pagination
// isn't needed at this scale (a few dozen rows per user).
exercisesRouter.get("/", async (req, res) => {
  try {
    const includeInactive = req.query.includeInactive === "true";
    const rows = await db.query.exercises.findMany({
      where: and(eq(exercises.userId, req.user.id), includeInactive ? undefined : eq(exercises.isActive, true)),
      orderBy: [asc(exercises.workoutType), asc(exercises.name)],
    });
    res.json(rows);
  } catch (err) {
    console.error("Failed to fetch exercises:", err);
    res.status(500).json({ error: "Failed to fetch exercises" });
  }
});

// POST /api/exercises - add a new exercise to the library
exercisesRouter.post("/", async (req, res) => {
  try {
    const { name, workoutType } = req.body;
    const invalid = await nameError(req.user.id, name);
    if (invalid) return res.status(400).json({ error: invalid });
    if (!["Push", "Pull", "Legs"].includes(workoutType)) {
      return res.status(400).json({ error: "workoutType must be Push, Pull, or Legs" });
    }

    const [created] = await db
      .insert(exercises)
      .values({ userId: req.user.id, name: name.trim(), workoutType })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    console.error("Failed to create exercise:", err);
    res.status(500).json({ error: "Failed to create exercise" });
  }
});

// PATCH /api/exercises/:id - edit name/workoutType, or deactivate/reactivate
exercisesRouter.patch("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, workoutType, isActive, isDefault, defaultOrder } = req.body;

    const updates: Partial<typeof exercises.$inferInsert> = {};
    if (name !== undefined) {
      const invalid = await nameError(req.user.id, name, id);
      if (invalid) return res.status(400).json({ error: invalid });
      updates.name = name.trim();
    }
    if (workoutType !== undefined) {
      if (!["Push", "Pull", "Legs"].includes(workoutType)) {
        return res.status(400).json({ error: "workoutType must be Push, Pull, or Legs" });
      }
      updates.workoutType = workoutType;
    }
    if (isActive !== undefined) updates.isActive = isActive;
    if (isDefault !== undefined) updates.isDefault = Boolean(isDefault);
    if (defaultOrder !== undefined) updates.defaultOrder = Number(defaultOrder);

    // Newly made default with no explicit position: put it at the end of
    // that workout type's default list.
    if (isDefault === true && defaultOrder === undefined) {
      const current = await db.query.exercises.findFirst({
        where: and(eq(exercises.id, id), eq(exercises.userId, req.user.id)),
      });
      if (current && !current.isDefault) {
        const [{ max }] = await db
          .select({ max: sql<number>`coalesce(max(${exercises.defaultOrder}), 0)::int` })
          .from(exercises)
          .where(
            and(
              eq(exercises.userId, req.user.id),
              eq(exercises.workoutType, current.workoutType),
              eq(exercises.isDefault, true)
            )
          );
        updates.defaultOrder = max + 1;
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    const [updated] = await db
      .update(exercises)
      .set(updates)
      .where(and(eq(exercises.id, id), eq(exercises.userId, req.user.id)))
      .returning();

    if (!updated) return res.status(404).json({ error: "Exercise not found" });
    res.json(updated);
  } catch (err) {
    console.error("Failed to update exercise:", err);
    res.status(500).json({ error: "Failed to update exercise" });
  }
});

// DELETE /api/exercises/:id - hard delete only if no workout history
// references it. Otherwise, the caller should deactivate it instead
// (PATCH isActive: false) to preserve historical set data.
exercisesRouter.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    const inUse = await db.query.workoutExercises.findFirst({
      where: and(eq(workoutExercises.exerciseId, id), ownWorkoutExercises(req.user.id)),
    });

    if (inUse) {
      return res.status(409).json({
        error:
          "This exercise has workout history and can't be deleted. Deactivate it instead (PATCH isActive: false) to hide it from new workouts without losing history.",
      });
    }

    const deleted = await db
      .delete(exercises)
      .where(and(eq(exercises.id, id), eq(exercises.userId, req.user.id)))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: "Exercise not found" });
    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete exercise:", err);
    res.status(500).json({ error: "Failed to delete exercise" });
  }
});

// GET /api/exercises/:id/last-performance?excludeWorkoutId=123 - the most
// recent workout's sets for this exercise, a simple suggestion for next
// time, and the all-time best weight/1RM (excluding the workout currently
// being edited, so a set doesn't get flagged as a "PR" just because it's
// being compared against itself). Powers both the "Last time: 185 x 8"
// prompt and the new-PR badge shown during workout entry.
exercisesRouter.get("/:id/last-performance", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const excludeWorkoutId = req.query.excludeWorkoutId
      ? Number(req.query.excludeWorkoutId)
      : null;

    const historyForPr = await db.query.workoutExercises.findMany({
      where: and(eq(workoutExercises.exerciseId, id), ownWorkoutExercises(req.user.id)),
      with: {
        workout: true,
        sets: { orderBy: (s, { asc }) => [asc(s.setNumber)] },
      },
    });

    // Most recent *other* session with performed sets - never the workout
    // being edited, whose pre-filled sets would otherwise show as "last time".
    const lastWorkoutExercise = pickLastSession(historyForPr, excludeWorkoutId);

    // All-time best, computed from every set ever logged for this
    // exercise except the workout currently being edited.
    const allTimeBest = exerciseBest(
      historyForPr
        .filter((we) => we.workoutId !== excludeWorkoutId)
        .flatMap((we) => loggedSets(we.sets))
        .map((s) => ({ weight: Number(s.weight), reps: s.reps }))
    );

    if (!lastWorkoutExercise) {
      return res.json({ lastWorkout: null, suggestion: null, allTimeBest });
    }

    const lastSets = loggedSets(lastWorkoutExercise.sets);
    const setInputs = lastSets.map((s) => ({
      weight: Number(s.weight),
      reps: s.reps,
    }));

    res.json({
      lastWorkout: {
        date: lastWorkoutExercise.workout.date,
        sets: lastSets,
      },
      suggestion: suggestNextTarget(setInputs),
      allTimeBest,
    });
  } catch (err) {
    console.error("Failed to fetch last performance:", err);
    res.status(500).json({ error: "Failed to fetch last performance" });
  }
});
