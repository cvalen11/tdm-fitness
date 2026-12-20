import { Router } from "express";
import { db } from "../db/client.js";
import { workouts, workoutExercises, sets, exercises } from "../db/schema.js";
import { eq, desc, sql } from "drizzle-orm";
import {
  setVolume,
  estimateOneRepMax,
  loggedSets,
  pickLastSession,
  lastSessionRepsNote,
} from "../lib/analytics.js";

export const workoutsRouter = Router();

// GET /api/workouts - list workouts, most recent first, with a lightweight
// summary (exercise count, total volume) so the history page doesn't need
// to fetch every set just to render a list.
workoutsRouter.get("/", async (req, res) => {
  try {
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    const offset = req.query.offset ? Number(req.query.offset) : 0;

    const rows = await db.query.workouts.findMany({
      orderBy: [desc(workouts.date), desc(workouts.id)],
      limit,
      offset,
      with: {
        workoutExercises: {
          with: { exercise: true, sets: true },
        },
      },
    });

    const summarized = rows.map((w) => {
      const totalVolume = w.workoutExercises.reduce(
        (sum, we) =>
          sum +
          loggedSets(we.sets).reduce((s, set) => s + setVolume(Number(set.weight), set.reps), 0),
        0
      );
      return {
        id: w.id,
        date: w.date,
        workoutType: w.workoutType,
        notes: w.notes,
        exerciseCount: w.workoutExercises.length,
        setCount: w.workoutExercises.reduce((n, we) => n + loggedSets(we.sets).length, 0),
        totalVolume,
        exerciseNames: w.workoutExercises.map((we) => we.exercise.name),
      };
    });

    res.json(summarized);
  } catch (err) {
    console.error("Failed to fetch workouts:", err);
    res.status(500).json({ error: "Failed to fetch workouts" });
  }
});

// GET /api/workouts/:id - full detail: every exercise and every set.
// Each set includes a backend-computed estimatedOneRepMax so the frontend
// never needs its own copy of the 1RM formula.
workoutsRouter.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const workout = await db.query.workouts.findFirst({
      where: eq(workouts.id, id),
      with: {
        workoutExercises: {
          orderBy: (we, { asc }) => [asc(we.orderIndex)],
          with: {
            exercise: true,
            sets: { orderBy: (s, { asc }) => [asc(s.setNumber)] },
          },
        },
      },
    });

    if (!workout) return res.status(404).json({ error: "Workout not found" });

    const withComputedSets = {
      ...workout,
      workoutExercises: workout.workoutExercises.map((we) => ({
        ...we,
        sets: we.sets.map((s) => ({
          ...s,
          estimatedOneRepMax: s.reps === null ? null : estimateOneRepMax(Number(s.weight), s.reps),
        })),
      })),
    };

    res.json(withComputedSets);
  } catch (err) {
    console.error("Failed to fetch workout:", err);
    res.status(500).json({ error: "Failed to fetch workout" });
  }
});

// POST /api/workouts - create a workout, optionally with nested exercises
// and sets in one call. Runs in a transaction so a partial failure can't
// leave an orphaned workout with no exercises.
//
// Body: { date, workoutType, notes?, useDefaults?, exercises?: [{ exerciseId, sets: [{weight, reps}] }] }
//
// useDefaults: add the workout type's default exercises (Library "default"
// toggle, in default order). Each one copies last session's sets - same
// set count and weights, reps left blank - and gets a note with last
// session's reps. An exercise never done before is added with no sets.
workoutsRouter.post("/", async (req, res) => {
  try {
    const { date, workoutType, notes, useDefaults, exercises: exerciseInputs } = req.body;

    if (!date || !["Push", "Pull", "Legs", "Upper"].includes(workoutType)) {
      return res.status(400).json({ error: "date and a valid workoutType are required" });
    }

    const result = await db.transaction(async (tx) => {
      const [workout] = await tx
        .insert(workouts)
        .values({ date, workoutType, notes: notes ?? null })
        .returning();

      if (useDefaults === true) {
        // Upper = the Push defaults followed by the Pull defaults (enum
        // order puts Push before Pull).
        const exerciseTypes: ("Push" | "Pull" | "Legs")[] =
          workoutType === "Upper" ? ["Push", "Pull"] : [workoutType];
        const defaults = await tx.query.exercises.findMany({
          where: (e, { and, eq, inArray }) =>
            and(inArray(e.workoutType, exerciseTypes), eq(e.isDefault, true), eq(e.isActive, true)),
          orderBy: (e, { asc }) => [asc(e.workoutType), asc(e.defaultOrder), asc(e.name)],
        });

        for (let i = 0; i < defaults.length; i++) {
          const history = await tx.query.workoutExercises.findMany({
            where: (we, { eq }) => eq(we.exerciseId, defaults[i].id),
            with: {
              workout: true,
              sets: { orderBy: (s, { asc }) => [asc(s.setNumber)] },
            },
          });
          const last = pickLastSession(history, workout.id);
          const lastSets = last ? loggedSets(last.sets) : [];

          const [we] = await tx
            .insert(workoutExercises)
            .values({
              workoutId: workout.id,
              exerciseId: defaults[i].id,
              orderIndex: i,
              notes: last ? lastSessionRepsNote(last.workout.date, lastSets.map((s) => s.reps)) : null,
            })
            .returning();

          for (let s = 0; s < lastSets.length; s++) {
            await tx.insert(sets).values({
              workoutExerciseId: we.id,
              setNumber: s + 1,
              weight: lastSets[s].weight,
              reps: null,
            });
          }
        }
      }

      if (Array.isArray(exerciseInputs)) {
        for (let i = 0; i < exerciseInputs.length; i++) {
          const input = exerciseInputs[i];
          const [we] = await tx
            .insert(workoutExercises)
            .values({
              workoutId: workout.id,
              exerciseId: input.exerciseId,
              orderIndex: i,
            })
            .returning();

          if (Array.isArray(input.sets)) {
            for (let s = 0; s < input.sets.length; s++) {
              await tx.insert(sets).values({
                workoutExerciseId: we.id,
                setNumber: s + 1,
                weight: String(input.sets[s].weight),
                reps: input.sets[s].reps,
              });
            }
          }
        }
      }

      return workout;
    });

    res.status(201).json(result);
  } catch (err) {
    console.error("Failed to create workout:", err);
    res.status(500).json({ error: "Failed to create workout" });
  }
});

// PATCH /api/workouts/:id - edit date/workoutType/notes (not exercises/sets -
// those are managed through their own endpoints below)
workoutsRouter.patch("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { date, workoutType, notes } = req.body;

    const updates: Partial<typeof workouts.$inferInsert> = {};
    if (date !== undefined) updates.date = date;
    if (workoutType !== undefined) updates.workoutType = workoutType;
    if (notes !== undefined) updates.notes = notes;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    const [updated] = await db
      .update(workouts)
      .set(updates)
      .where(eq(workouts.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: "Workout not found" });
    res.json(updated);
  } catch (err) {
    console.error("Failed to update workout:", err);
    res.status(500).json({ error: "Failed to update workout" });
  }
});

// DELETE /api/workouts/:id - cascades to workout_exercises and sets
// automatically via the FK "on delete cascade" defined in the schema.
workoutsRouter.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const deleted = await db.delete(workouts).where(eq(workouts.id, id)).returning();
    if (deleted.length === 0) return res.status(404).json({ error: "Workout not found" });
    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete workout:", err);
    res.status(500).json({ error: "Failed to delete workout" });
  }
});

// POST /api/workouts/:id/exercises - add an exercise to an existing workout
workoutsRouter.post("/:id/exercises", async (req, res) => {
  try {
    const workoutId = Number(req.params.id);
    const { exerciseId } = req.body;

    const workout = await db.query.workouts.findFirst({ where: eq(workouts.id, workoutId) });
    if (!workout) return res.status(404).json({ error: "Workout not found" });

    const existingCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(workoutExercises)
      .where(eq(workoutExercises.workoutId, workoutId));

    const [we] = await db
      .insert(workoutExercises)
      .values({ workoutId, exerciseId, orderIndex: existingCount[0].count })
      .returning();

    res.status(201).json(we);
  } catch (err) {
    console.error("Failed to add exercise to workout:", err);
    res.status(500).json({ error: "Failed to add exercise to workout" });
  }
});

// DELETE /api/workouts/exercises/:workoutExerciseId - remove an exercise
// from a workout (cascades to its sets)
workoutsRouter.delete("/exercises/:workoutExerciseId", async (req, res) => {
  try {
    const id = Number(req.params.workoutExerciseId);
    const deleted = await db
      .delete(workoutExercises)
      .where(eq(workoutExercises.id, id))
      .returning();
    if (deleted.length === 0)
      return res.status(404).json({ error: "Workout exercise not found" });
    res.status(204).send();
  } catch (err) {
    console.error("Failed to remove exercise from workout:", err);
    res.status(500).json({ error: "Failed to remove exercise from workout" });
  }
});

// PATCH /api/workouts/exercises/:workoutExerciseId - edit an exercise's
// per-workout notes
workoutsRouter.patch("/exercises/:workoutExerciseId", async (req, res) => {
  try {
    const id = Number(req.params.workoutExerciseId);
    const { notes } = req.body;
    if (notes !== null && typeof notes !== "string") {
      return res.status(400).json({ error: "notes must be a string or null" });
    }

    const [updated] = await db
      .update(workoutExercises)
      .set({ notes: notes?.trim() ? notes : null })
      .where(eq(workoutExercises.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: "Workout exercise not found" });
    res.json(updated);
  } catch (err) {
    console.error("Failed to update workout exercise:", err);
    res.status(500).json({ error: "Failed to update workout exercise" });
  }
});

// POST /api/workouts/exercises/:workoutExerciseId/sets - add a set,
// auto-numbered as the next set for this exercise in this workout
workoutsRouter.post("/exercises/:workoutExerciseId/sets", async (req, res) => {
  try {
    const workoutExerciseId = Number(req.params.workoutExerciseId);
    const { weight, reps } = req.body;

    // reps may be null (set not done yet), but must be sent explicitly.
    if (weight === undefined || reps === undefined) {
      return res.status(400).json({ error: "weight and reps are required" });
    }

    const existing = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(sets)
      .where(eq(sets.workoutExerciseId, workoutExerciseId));

    const [created] = await db
      .insert(sets)
      .values({
        workoutExerciseId,
        setNumber: existing[0].count + 1,
        weight: String(weight),
        reps,
      })
      .returning();

    res.status(201).json(created);
  } catch (err) {
    console.error("Failed to add set:", err);
    res.status(500).json({ error: "Failed to add set" });
  }
});

// PATCH /api/workouts/sets/:setId - edit a set's weight/reps
workoutsRouter.patch("/sets/:setId", async (req, res) => {
  try {
    const id = Number(req.params.setId);
    const { weight, reps } = req.body;

    const updates: Partial<typeof sets.$inferInsert> = {};
    if (weight !== undefined) updates.weight = String(weight);
    if (reps !== undefined) updates.reps = reps;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    const [updated] = await db.update(sets).set(updates).where(eq(sets.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Set not found" });
    res.json(updated);
  } catch (err) {
    console.error("Failed to update set:", err);
    res.status(500).json({ error: "Failed to update set" });
  }
});

// DELETE /api/workouts/sets/:setId - delete a set and renumber the
// remaining sets for that exercise so numbering stays contiguous (1, 2, 3...)
workoutsRouter.delete("/sets/:setId", async (req, res) => {
  try {
    const id = Number(req.params.setId);

    const target = await db.query.sets.findFirst({ where: eq(sets.id, id) });
    if (!target) return res.status(404).json({ error: "Set not found" });

    await db.transaction(async (tx) => {
      await tx.delete(sets).where(eq(sets.id, id));

      const remaining = await tx.query.sets.findMany({
        where: eq(sets.workoutExerciseId, target.workoutExerciseId),
        orderBy: (s, { asc }) => [asc(s.setNumber)],
      });

      for (let i = 0; i < remaining.length; i++) {
        if (remaining[i].setNumber !== i + 1) {
          await tx.update(sets).set({ setNumber: i + 1 }).where(eq(sets.id, remaining[i].id));
        }
      }
    });

    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete set:", err);
    res.status(500).json({ error: "Failed to delete set" });
  }
});
