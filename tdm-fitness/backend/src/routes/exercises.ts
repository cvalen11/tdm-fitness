import { Router } from "express";
import { db } from "../db/client.js";
import { exercises } from "../db/schema.js";
import { and, asc, eq, sql } from "drizzle-orm";
import { suggestNextTarget, estimateOneRepMax, loggedSets, pickLastSession } from "../lib/analytics.js";

export const exercisesRouter = Router();

// GET /api/exercises - list all exercises (active by default), grouped by
// workout type on the frontend. Kept simple for now; filtering/pagination
// isn't needed at this scale (a few dozen rows, single user).
exercisesRouter.get("/", async (req, res) => {
  try {
    const includeInactive = req.query.includeInactive === "true";
    const rows = await db.query.exercises.findMany({
      where: includeInactive ? undefined : (e, { eq }) => eq(e.isActive, true),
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
    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ error: "name is required" });
    }
    if (!["Push", "Pull", "Legs"].includes(workoutType)) {
      return res.status(400).json({ error: "workoutType must be Push, Pull, or Legs" });
    }

    const [created] = await db
      .insert(exercises)
      .values({ name: name.trim(), workoutType })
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
    if (name !== undefined) updates.name = name;
    if (workoutType !== undefined) updates.workoutType = workoutType;
    if (isActive !== undefined) updates.isActive = isActive;
    if (isDefault !== undefined) updates.isDefault = Boolean(isDefault);
    if (defaultOrder !== undefined) updates.defaultOrder = Number(defaultOrder);

    // Newly made default with no explicit position: put it at the end of
    // that workout type's default list.
    if (isDefault === true && defaultOrder === undefined) {
      const current = await db.query.exercises.findFirst({ where: eq(exercises.id, id) });
      if (current && !current.isDefault) {
        const [{ max }] = await db
          .select({ max: sql<number>`coalesce(max(${exercises.defaultOrder}), 0)::int` })
          .from(exercises)
          .where(and(eq(exercises.workoutType, current.workoutType), eq(exercises.isDefault, true)));
        updates.defaultOrder = max + 1;
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    const [updated] = await db
      .update(exercises)
      .set(updates)
      .where(eq(exercises.id, id))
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
      where: (we, { eq }) => eq(we.exerciseId, id),
    });

    if (inUse) {
      return res.status(409).json({
        error:
          "This exercise has workout history and can't be deleted. Deactivate it instead (PATCH isActive: false) to hide it from new workouts without losing history.",
      });
    }

    const deleted = await db.delete(exercises).where(eq(exercises.id, id)).returning();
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
      where: (we, { eq }) => eq(we.exerciseId, id),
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

    let bestWeight = 0;
    let bestOneRepMax = 0;
    for (const we of historyForPr) {
      if (excludeWorkoutId !== null && we.workoutId === excludeWorkoutId) continue;
      for (const s of loggedSets(we.sets)) {
        const weight = Number(s.weight);
        if (weight > bestWeight) bestWeight = weight;
        const oneRepMax = estimateOneRepMax(weight, s.reps);
        if (oneRepMax > bestOneRepMax) bestOneRepMax = oneRepMax;
      }
    }
    const allTimeBest =
      bestWeight > 0 ? { weight: bestWeight, oneRepMax: bestOneRepMax } : null;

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
