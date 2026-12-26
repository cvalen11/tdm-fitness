import { Router } from "express";
import { db } from "../db/client.js";
import { workouts, workoutExercises, sets, exercises } from "../db/schema.js";
import { and, eq, desc, inArray, isNull, sql } from "drizzle-orm";
import {
  setVolume,
  estimateOneRepMax,
  exerciseBest,
  loggedSets,
  pickLastSession,
  lastSessionRepsNote,
} from "../lib/analytics.js";
import { loadSessions } from "../lib/history.js";
import { ownSets, ownWorkoutExercises } from "../lib/ownership.js";
import { computeMilestones, weeklyStreak } from "../lib/progress.js";
import { isIsoDate, repsError, requireIntParams, weightError } from "../lib/validate.js";
import { loadSettings } from "./settings.js";

export const workoutsRouter = Router();
requireIntParams(workoutsRouter, "id", "workoutExerciseId", "setId");

const WORKOUT_TYPES = ["Push", "Pull", "Legs", "Upper"];

/** A whole number from a query string, kept within min..max. */
function queryInt(v: unknown, fallback: number, min: number, max: number): number {
  const n = Number(v ?? fallback);
  return Number.isInteger(n) ? Math.min(Math.max(n, min), max) : fallback;
}

/** True when every id is an exercise in this user's own library. */
async function ownsExercises(userId: number, ids: unknown[]): Promise<boolean> {
  const unique = [...new Set(ids)];
  if (!unique.every((id): id is number => Number.isInteger(id))) return false;
  if (unique.length === 0) return true;
  const found = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(and(eq(exercises.userId, userId), inArray(exercises.id, unique)));
  return found.length === unique.length;
}

// GET /api/workouts - list workouts, most recent first, with a lightweight
// summary (exercise count, total volume) so the history page doesn't need
// to fetch every set just to render a list.
workoutsRouter.get("/", async (req, res) => {
  try {
    const limit = queryInt(req.query.limit, 50, 1, 200);
    const offset = queryInt(req.query.offset, 0, 0, 1_000_000);

    const rows = await db.query.workouts.findMany({
      where: eq(workouts.userId, req.user.id),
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
        isOpen: w.finishedAt === null,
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
      where: and(eq(workouts.id, id), eq(workouts.userId, req.user.id)),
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

// GET /api/workouts/:id/summary?today=YYYY-MM-DD - what the workout achieved:
// volume against the previous session of the same type, new records,
// milestones it reached, and the weekly streak.
workoutsRouter.get("/:id/summary", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const today = req.query.today ?? new Date().toISOString().slice(0, 10);
    if (!isIsoDate(today)) return res.status(400).json({ error: "today must be YYYY-MM-DD" });

    const workout = await db.query.workouts.findFirst({
      where: and(eq(workouts.id, id), eq(workouts.userId, req.user.id)),
      with: { workoutExercises: { with: { sets: true } } },
    });
    if (!workout) return res.status(404).json({ error: "Workout not found" });

    const [sessions, { weeklyGoal }] = await Promise.all([
      loadSessions(req.user.id),
      loadSettings(req.user.id),
    ]);
    const index = sessions.findIndex((s) => s.id === id);
    const session = index === -1 ? null : sessions[index];
    // Only what came before it, so an old workout's summary never changes
    // because of later ones.
    const earlier = index === -1 ? [] : sessions.slice(0, index);
    const previous = earlier.filter((s) => s.workoutType === workout.workoutType).at(-1) ?? null;

    const prs: { exerciseId: number; name: string; kind: string; value: number; previous: number }[] = [];
    const exerciseSummaries = (session?.exercises ?? []).map((e) => {
      const best = exerciseBest(e.sets)!;
      const before = exerciseBest(
        earlier.flatMap((s) => s.exercises.filter((x) => x.exerciseId === e.exerciseId).flatMap((x) => x.sets))
      );
      if (before) {
        const pr =
          best.weight > before.weight
            ? { kind: "weight", value: best.weight, previous: before.weight }
            : best.oneRepMax > before.oneRepMax
            ? { kind: "oneRepMax", value: best.oneRepMax, previous: before.oneRepMax }
            : before.bodyweightReps > 0 && best.bodyweightReps > before.bodyweightReps
            ? { kind: "reps", value: best.bodyweightReps, previous: before.bodyweightReps }
            : null;
        if (pr) prs.push({ exerciseId: e.exerciseId, name: e.name, ...pr });
      }
      return { exerciseId: e.exerciseId, name: e.name, sets: e.sets, isFirstTime: before === null };
    });

    // Only a believable length is shown: imported and older workouts have
    // finishedAt = createdAt, and one left open overnight would say 14 hours.
    const minutes = workout.finishedAt
      ? Math.round((workout.finishedAt.getTime() - workout.createdAt.getTime()) / 60_000)
      : 0;

    res.json({
      id,
      date: workout.date,
      workoutType: workout.workoutType,
      durationMinutes: minutes >= 5 && minutes <= 300 ? minutes : null,
      setsDone: session?.setCount ?? 0,
      setsPlanned: workout.workoutExercises.reduce((n, we) => n + we.sets.length, 0),
      volume: session?.volume ?? 0,
      previous: previous && { date: previous.date, volume: previous.volume },
      prs,
      exercises: exerciseSummaries,
      milestones: computeMilestones(sessions, weeklyGoal).filter((m) => m.workoutId === id),
      weeklyGoal,
      streak: weeklyStreak(sessions.map((s) => s.date), weeklyGoal, today),
    });
  } catch (err) {
    console.error("Failed to build workout summary:", err);
    res.status(500).json({ error: "Failed to build workout summary" });
  }
});

// POST /api/workouts/:id/finish - close an open workout. Finishing one
// that's already finished changes nothing.
workoutsRouter.post("/:id/finish", async (req, res) => {
  try {
    const [updated] = await db
      .update(workouts)
      .set({ finishedAt: sql`coalesce(${workouts.finishedAt}, now())` })
      .where(and(eq(workouts.id, Number(req.params.id)), eq(workouts.userId, req.user.id)))
      .returning();
    if (!updated) return res.status(404).json({ error: "Workout not found" });
    res.json(updated);
  } catch (err) {
    console.error("Failed to finish workout:", err);
    res.status(500).json({ error: "Failed to finish workout" });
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
// Only one workout is open at a time: starting the same type again on the
// same day returns the open one (200), and any other open workout is
// finished, or removed if nothing was ever logged in it.
workoutsRouter.post("/", async (req, res) => {
  try {
    const { date, workoutType, notes, useDefaults, exercises: exerciseInputs } = req.body;

    if (!isIsoDate(date) || !WORKOUT_TYPES.includes(workoutType)) {
      return res.status(400).json({ error: "date and a valid workoutType are required" });
    }
    if (Array.isArray(exerciseInputs)) {
      for (const set of exerciseInputs.flatMap((e) => (Array.isArray(e?.sets) ? e.sets : []))) {
        const invalid = weightError(set?.weight) ?? repsError(set?.reps);
        if (invalid) return res.status(400).json({ error: invalid });
      }
      if (!(await ownsExercises(req.user.id, exerciseInputs.map((e) => e?.exerciseId)))) {
        return res.status(400).json({ error: "Unknown exercise" });
      }
    }

    const { workout: result, resumed } = await db.transaction(async (tx) => {
      if (useDefaults === true) {
        const open = await tx.query.workouts.findMany({
          where: and(eq(workouts.userId, req.user.id), isNull(workouts.finishedAt)),
          orderBy: [desc(workouts.id)],
          with: { workoutExercises: { with: { sets: true } } },
        });
        const same = open.find((w) => w.date === date && w.workoutType === workoutType);
        for (const w of open) {
          if (w === same) continue;
          const hasLogged = w.workoutExercises.some((we) => loggedSets(we.sets).length > 0);
          if (hasLogged || w.notes) {
            // Real length unknown, so finishedAt = createdAt (see summary).
            await tx.update(workouts).set({ finishedAt: w.createdAt }).where(eq(workouts.id, w.id));
          } else {
            await tx.delete(workouts).where(eq(workouts.id, w.id));
          }
        }
        if (same) {
          const { workoutExercises: _we, ...workout } = same;
          return { workout, resumed: true };
        }
      }

      const [workout] = await tx
        .insert(workouts)
        .values({
          userId: req.user.id,
          date,
          workoutType,
          notes: notes ?? null,
          // Created with its sets already known: nothing left to resume.
          finishedAt: useDefaults === true ? null : new Date(),
        })
        .returning();

      if (useDefaults === true) {
        // Upper = the Push defaults followed by the Pull defaults (enum
        // order puts Push before Pull).
        const exerciseTypes: ("Push" | "Pull" | "Legs")[] =
          workoutType === "Upper" ? ["Push", "Pull"] : [workoutType];
        const defaults = await tx.query.exercises.findMany({
          where: (e, { and, eq, inArray }) =>
            and(
              eq(e.userId, req.user.id),
              inArray(e.workoutType, exerciseTypes),
              eq(e.isDefault, true),
              eq(e.isActive, true)
            ),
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

      return { workout, resumed: false };
    });

    res.status(resumed ? 200 : 201).json(result);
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
    if (date !== undefined && !isIsoDate(date)) {
      return res.status(400).json({ error: "date must be a real date (YYYY-MM-DD)" });
    }
    if (workoutType !== undefined && !WORKOUT_TYPES.includes(workoutType)) {
      return res.status(400).json({ error: "Invalid workoutType" });
    }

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
      .where(and(eq(workouts.id, id), eq(workouts.userId, req.user.id)))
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
    const deleted = await db
      .delete(workouts)
      .where(and(eq(workouts.id, id), eq(workouts.userId, req.user.id)))
      .returning();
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

    const workout = await db.query.workouts.findFirst({
      where: and(eq(workouts.id, workoutId), eq(workouts.userId, req.user.id)),
    });
    if (!workout) return res.status(404).json({ error: "Workout not found" });
    if (!(await ownsExercises(req.user.id, [exerciseId]))) {
      return res.status(400).json({ error: "Unknown exercise" });
    }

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
      .where(and(eq(workoutExercises.id, id), ownWorkoutExercises(req.user.id)))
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
      .where(and(eq(workoutExercises.id, id), ownWorkoutExercises(req.user.id)))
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
    const invalid = weightError(weight) ?? repsError(reps);
    if (invalid) return res.status(400).json({ error: invalid });

    const workoutExercise = await db.query.workoutExercises.findFirst({
      where: and(eq(workoutExercises.id, workoutExerciseId), ownWorkoutExercises(req.user.id)),
    });
    if (!workoutExercise) return res.status(404).json({ error: "Workout exercise not found" });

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
    const invalid =
      (weight !== undefined ? weightError(weight) : null) ?? (reps !== undefined ? repsError(reps) : null);
    if (invalid) return res.status(400).json({ error: invalid });

    const updates: Partial<typeof sets.$inferInsert> = {};
    if (weight !== undefined) updates.weight = String(weight);
    if (reps !== undefined) updates.reps = reps;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    const [updated] = await db
      .update(sets)
      .set(updates)
      .where(and(eq(sets.id, id), ownSets(req.user.id)))
      .returning();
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

    const target = await db.query.sets.findFirst({
      where: and(eq(sets.id, id), ownSets(req.user.id)),
    });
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
