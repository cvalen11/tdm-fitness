import { Router } from "express";
import { db } from "../db/client.js";
import { workouts, weightEntries, workoutExercises, exercises } from "../db/schema.js";
import { desc, asc, eq } from "drizzle-orm";
import { estimateOneRepMax, setVolume, loggedSets, startOfWeek } from "../lib/analytics.js";

export const statsRouter = Router();

// GET /api/stats/dashboard?today=YYYY-MM-DD - the home page overview.
// today comes from the client so "this week" and "this month" follow the
// phone's local date, not the server's UTC date.
statsRouter.get("/dashboard", async (req, res) => {
  try {
    const today = req.query.today ?? new Date().toISOString().slice(0, 10);
    if (
      typeof today !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(today) ||
      Number.isNaN(Date.parse(`${today}T00:00:00Z`))
    ) {
      return res.status(400).json({ error: "today must be YYYY-MM-DD" });
    }

    // --- Weight ---
    const weightRows = await db
      .select()
      .from(weightEntries)
      .orderBy(asc(weightEntries.date));

    const currentWeight = weightRows.at(-1) ?? null;
    const startingWeight = weightRows.at(0) ?? null;
    const weightChange =
      currentWeight && startingWeight
        ? Math.round((Number(currentWeight.weight) - Number(startingWeight.weight)) * 100) / 100
        : null;

    // 7-entry rolling average so the graph isn't dominated by daily noise.
    const weightHistory = weightRows.map((row, i) => {
      const windowStart = Math.max(0, i - 6);
      const window = weightRows.slice(windowStart, i + 1);
      const avg = window.reduce((sum, r) => sum + Number(r.weight), 0) / window.length;
      return {
        date: row.date,
        weight: Number(row.weight),
        rollingAverage: Math.round(avg * 100) / 100,
      };
    });

    // --- Workout counts ---
    // Plain YYYY-MM-DD strings, which sort and compare chronologically.
    const weekStart = startOfWeek(today);
    const monthStart = `${today.slice(0, 7)}-01`;

    const allWorkouts = await db
      .select({ id: workouts.id, date: workouts.date, workoutType: workouts.workoutType })
      .from(workouts);

    const totalWorkouts = allWorkouts.length;
    const workoutsThisWeek = allWorkouts.filter((w) => w.date >= weekStart).length;
    const workoutsThisMonth = allWorkouts.filter((w) => w.date >= monthStart).length;

    const frequencyByType = { Push: 0, Pull: 0, Legs: 0, Upper: 0 } as Record<string, number>;
    for (const w of allWorkouts) frequencyByType[w.workoutType]++;

    const recentWorkouts = await db.query.workouts.findMany({
      orderBy: [desc(workouts.date), desc(workouts.id)],
      limit: 5,
      with: { workoutExercises: { with: { exercise: true, sets: true } } },
    });

    const recentWorkoutsSummary = recentWorkouts.map((w) => ({
      id: w.id,
      date: w.date,
      workoutType: w.workoutType,
      exerciseNames: w.workoutExercises.map((we) => we.exercise.name),
      totalVolume: w.workoutExercises.reduce(
        (sum, we) =>
          sum +
          loggedSets(we.sets).reduce((s, set) => s + setVolume(Number(set.weight), set.reps), 0),
        0
      ),
    }));

    res.json({
      weight: {
        current: currentWeight ? Number(currentWeight.weight) : null,
        starting: startingWeight ? Number(startingWeight.weight) : null,
        change: weightChange,
        history: weightHistory,
      },
      workouts: {
        total: totalWorkouts,
        thisWeek: workoutsThisWeek,
        thisMonth: workoutsThisMonth,
        frequencyByType,
        recent: recentWorkoutsSummary,
      },
    });
  } catch (err) {
    console.error("Failed to build dashboard stats:", err);
    res.status(500).json({ error: "Failed to build dashboard stats" });
  }
});

// GET /api/stats/prs - all-time personal records across every exercise
// that has at least one logged set. One query for all history, aggregated
// in JS - cheap at this scale (single user, a few dozen exercises).
statsRouter.get("/prs", async (_req, res) => {
  try {
    const history = await db.query.workoutExercises.findMany({
      with: {
        exercise: true,
        workout: true,
        sets: true,
      },
    });

    type PrRecord = {
      exercise: { id: number; name: string; workoutType: string };
      bestWeight: number;
      bestWeightDate: string;
      bestReps: number;
      bestRepsDate: string;
      bestOneRepMax: number;
      bestOneRepMaxDate: string;
    };

    const prByExerciseId = new Map<number, PrRecord>();

    for (const we of history) {
      const date = we.workout.date;
      for (const s of loggedSets(we.sets)) {
        const weight = Number(s.weight);
        const oneRepMax = estimateOneRepMax(weight, s.reps);
        const existing = prByExerciseId.get(we.exerciseId);

        if (!existing) {
          prByExerciseId.set(we.exerciseId, {
            exercise: {
              id: we.exercise.id,
              name: we.exercise.name,
              workoutType: we.exercise.workoutType,
            },
            bestWeight: weight,
            bestWeightDate: date,
            bestReps: s.reps,
            bestRepsDate: date,
            bestOneRepMax: oneRepMax,
            bestOneRepMaxDate: date,
          });
          continue;
        }

        if (weight > existing.bestWeight) {
          existing.bestWeight = weight;
          existing.bestWeightDate = date;
        }
        if (s.reps > existing.bestReps) {
          existing.bestReps = s.reps;
          existing.bestRepsDate = date;
        }
        if (oneRepMax > existing.bestOneRepMax) {
          existing.bestOneRepMax = oneRepMax;
          existing.bestOneRepMaxDate = date;
        }
      }
    }

    const prs = Array.from(prByExerciseId.values()).sort(
      (a, b) => b.bestOneRepMaxDate.localeCompare(a.bestOneRepMaxDate)
    );

    res.json(prs);
  } catch (err) {
    console.error("Failed to build PR list:", err);
    res.status(500).json({ error: "Failed to build PR list" });
  }
});
statsRouter.get("/exercise/:id", async (req, res) => {
  try {
    const exerciseId = Number(req.params.id);

    const exercise = await db.query.exercises.findFirst({
      where: eq(exercises.id, exerciseId),
    });
    if (!exercise) return res.status(404).json({ error: "Exercise not found" });

    // Every workout_exercise entry for this exercise, each with its sets
    // and parent workout date.
    const history = await db.query.workoutExercises.findMany({
      where: eq(workoutExercises.exerciseId, exerciseId),
      with: {
        workout: true,
        sets: { orderBy: (s, { asc }) => [asc(s.setNumber)] },
      },
      orderBy: (we, { asc }) => [asc(we.id)],
    });

    // Sort by the actual workout date (not insertion order) since imported
    // history can be entered out of chronological order.
    history.sort((a, b) => a.workout.date.localeCompare(b.workout.date));

    // Sessions with no performed sets (e.g. a workout still in progress,
    // with only pre-filled blank-rep sets) don't belong on the chart.
    const performed = history.filter((we) => loggedSets(we.sets).length > 0);

    let bestWeight = 0;
    let bestReps = 0;
    let bestOneRepMax = 0;
    let bestOneRepMaxDate: string | null = null;

    const progression = performed.map((we) => {
      const workoutDate = we.workout.date;
      let sessionVolume = 0;
      let sessionTopWeight = 0;
      let sessionTopReps = 0;
      let sessionBestOneRepMax = 0;

      for (const s of loggedSets(we.sets)) {
        const weight = Number(s.weight);
        sessionVolume += setVolume(weight, s.reps);
        if (weight > sessionTopWeight) sessionTopWeight = weight;
        if (s.reps > sessionTopReps) sessionTopReps = s.reps;

        const oneRepMax = estimateOneRepMax(weight, s.reps);
        if (oneRepMax > sessionBestOneRepMax) sessionBestOneRepMax = oneRepMax;

        if (weight > bestWeight) bestWeight = weight;
        if (s.reps > bestReps) bestReps = s.reps;
        if (oneRepMax > bestOneRepMax) {
          bestOneRepMax = oneRepMax;
          bestOneRepMaxDate = workoutDate;
        }
      }

      return {
        date: workoutDate,
        workoutId: we.workout.id,
        volume: sessionVolume,
        topWeight: sessionTopWeight,
        topReps: sessionTopReps,
        estimatedOneRepMax: sessionBestOneRepMax,
        sets: loggedSets(we.sets).map((s) => ({ weight: Number(s.weight), reps: s.reps })),
      };
    });

    res.json({
      exercise,
      bestWeight,
      bestReps,
      bestOneRepMax,
      bestOneRepMaxDate,
      progression,
    });
  } catch (err) {
    console.error("Failed to build exercise stats:", err);
    res.status(500).json({ error: "Failed to build exercise stats" });
  }
});
