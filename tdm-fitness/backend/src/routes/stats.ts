import { Router } from "express";
import { db } from "../db/client.js";
import { foodEntries, workouts, weightEntries, workoutExercises, exercises } from "../db/schema.js";
import { and, asc, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { estimateOneRepMax, exerciseBest, setVolume, loggedSets, type ExerciseBest } from "../lib/analytics.js";
import { cardioMetrics, isActivity, ACTIVITIES } from "../lib/cardio.js";
import { loadSessions } from "../lib/history.js";
import { ownWorkoutExercises } from "../lib/ownership.js";
import { liftSeries, summarizeSeries } from "../lib/progressions.js";
import { computeMilestones, upNext, weeklyStreak, weightComparison } from "../lib/progress.js";
import { isIsoDate, requireIntParams } from "../lib/validate.js";
import { loadCardio } from "./cardio.js";
import { loadSettings } from "./settings.js";

export const statsRouter = Router();
requireIntParams(statsRouter, "id", "year");

// GET /api/stats/dashboard?today=YYYY-MM-DD - the home page overview.
// today comes from the client so "this week" and "this month" follow the
// phone's local date, not the server's UTC date.
statsRouter.get("/dashboard", async (req, res) => {
  try {
    const today = req.query.today ?? new Date().toISOString().slice(0, 10);
    if (!isIsoDate(today)) {
      return res.status(400).json({ error: "today must be YYYY-MM-DD" });
    }

    // --- Weight ---
    const weightRows = await db
      .select()
      .from(weightEntries)
      .where(eq(weightEntries.userId, req.user.id))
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
    // Sessions only include workouts with something logged.
    const [sessions, { weeklyGoal }] = await Promise.all([loadSessions(req.user.id), loadSettings(req.user.id)]);
    const month = today.slice(0, 7);
    const streak = weeklyStreak(sessions.map((s) => s.date), weeklyGoal, today);

    const frequencyByType = { Push: 0, Pull: 0, Legs: 0, Upper: 0 } as Record<string, number>;
    for (const s of sessions) frequencyByType[s.workoutType]++;

    const recentWorkoutsSummary = sessions
      .slice(-5)
      .reverse()
      .map((s) => ({
        id: s.id,
        date: s.date,
        workoutType: s.workoutType,
        exerciseNames: s.exercises.map((e) => e.name),
        totalVolume: s.volume,
      }));

    const open = await db.query.workouts.findFirst({
      where: and(eq(workouts.userId, req.user.id), isNull(workouts.finishedAt)),
      orderBy: [desc(workouts.id)],
      with: { workoutExercises: { with: { sets: true } } },
    });

    res.json({
      weight: {
        current: currentWeight ? Number(currentWeight.weight) : null,
        starting: startingWeight ? Number(startingWeight.weight) : null,
        change: weightChange,
        history: weightHistory,
      },
      workouts: {
        total: sessions.length,
        thisWeek: streak.thisWeek,
        thisMonth: sessions.filter((s) => s.date.startsWith(month)).length,
        frequencyByType,
        recent: recentWorkoutsSummary,
        open: open
          ? {
              id: open.id,
              date: open.date,
              workoutType: open.workoutType,
              setsDone: open.workoutExercises.reduce((n, we) => n + loggedSets(we.sets).length, 0),
            }
          : null,
        upNext: upNext(sessions, today),
      },
      streak: { ...streak, weeklyGoal },
    });
  } catch (err) {
    console.error("Failed to build dashboard stats:", err);
    res.status(500).json({ error: "Failed to build dashboard stats" });
  }
});

// GET /api/stats/progress?today=YYYY-MM-DD - streak, milestones, and every
// trained day for the calendar.
statsRouter.get("/progress", async (req, res) => {
  try {
    const today = req.query.today ?? new Date().toISOString().slice(0, 10);
    if (!isIsoDate(today)) return res.status(400).json({ error: "today must be YYYY-MM-DD" });

    const [sessions, { weeklyGoal }] = await Promise.all([loadSessions(req.user.id), loadSettings(req.user.id)]);
    const totalVolume = sessions.reduce((sum, s) => sum + s.volume, 0);

    res.json({
      streak: { ...weeklyStreak(sessions.map((s) => s.date), weeklyGoal, today), weeklyGoal },
      totals: {
        workouts: sessions.length,
        volume: totalVolume,
        comparison: weightComparison(totalVolume),
      },
      days: sessions.map((s) => ({ id: s.id, date: s.date, workoutType: s.workoutType })),
      milestones: computeMilestones(sessions, weeklyGoal),
      years: [...new Set(sessions.map((s) => Number(s.date.slice(0, 4))))].reverse(),
    });
  } catch (err) {
    console.error("Failed to build progress:", err);
    res.status(500).json({ error: "Failed to build progress" });
  }
});

// GET /api/stats/year/2026 - a year in review.
statsRouter.get("/year/:year", async (req, res) => {
  try {
    const year = Number(req.params.year);
    if (year < 1900 || year > 2999) return res.status(400).json({ error: "Invalid year" });
    const from = `${year}-01-01`;
    const to = `${year}-12-31`;

    const [allSessions, { weeklyGoal }, weights, [food]] = await Promise.all([
      loadSessions(req.user.id),
      loadSettings(req.user.id),
      db
        .select({ weight: weightEntries.weight })
        .from(weightEntries)
        .where(
          and(
            eq(weightEntries.userId, req.user.id),
            gte(weightEntries.date, from),
            lte(weightEntries.date, to)
          )
        )
        .orderBy(asc(weightEntries.date), asc(weightEntries.id)),
      db
        .select({ days: sql<number>`count(distinct ${foodEntries.date})::int` })
        .from(foodEntries)
        .where(
          and(eq(foodEntries.userId, req.user.id), gte(foodEntries.date, from), lte(foodEntries.date, to))
        ),
    ]);
    const sessions = allSessions.filter((s) => s.date >= from && s.date <= to);

    const byMonth = Array<number>(12).fill(0);
    const byWeekday = Array<number>(7).fill(0);
    type Lift = { exerciseId: number; name: string; sets: number; first: number; best: ExerciseBest; sessions: number };
    const lifts = new Map<number, Lift>();
    for (const s of sessions) {
      byMonth[Number(s.date.slice(5, 7)) - 1]++;
      byWeekday[new Date(`${s.date}T00:00:00Z`).getUTCDay()]++;
      for (const e of s.exercises) {
        const best = exerciseBest(e.sets)!;
        const lift = lifts.get(e.exerciseId);
        if (!lift) {
          lifts.set(e.exerciseId, {
            exerciseId: e.exerciseId,
            name: e.name,
            sets: e.sets.length,
            first: best.oneRepMax,
            best,
            sessions: 1,
          });
          continue;
        }
        lift.sets += e.sets.length;
        lift.sessions++;
        lift.best = {
          weight: Math.max(lift.best.weight, best.weight),
          oneRepMax: Math.max(lift.best.oneRepMax, best.oneRepMax),
          bodyweightReps: Math.max(lift.best.bodyweightReps, best.bodyweightReps),
        };
      }
    }

    // Session-by-session records, counting history from before the year.
    let prCount = 0;
    const bestSoFar = new Map<number, ExerciseBest>();
    for (const s of allSessions) {
      if (s.date > to) break;
      for (const e of s.exercises) {
        const now = exerciseBest(e.sets)!;
        const before = bestSoFar.get(e.exerciseId);
        if (!before) {
          bestSoFar.set(e.exerciseId, now);
          continue;
        }
        const isPr =
          now.weight > before.weight ||
          now.oneRepMax > before.oneRepMax ||
          (before.bodyweightReps > 0 && now.bodyweightReps > before.bodyweightReps);
        if (isPr && s.date >= from) prCount++;
        bestSoFar.set(e.exerciseId, {
          weight: Math.max(before.weight, now.weight),
          oneRepMax: Math.max(before.oneRepMax, now.oneRepMax),
          bodyweightReps: Math.max(before.bodyweightReps, now.bodyweightReps),
        });
      }
    }

    const all = [...lifts.values()];
    const volume = sessions.reduce((sum, s) => sum + s.volume, 0);
    const favorite = [...all].sort((a, b) => b.sets - a.sets)[0];
    const topDay = byWeekday.indexOf(Math.max(...byWeekday));

    res.json({
      year,
      workouts: sessions.length,
      daysTrained: new Set(sessions.map((s) => s.date)).size,
      sets: sessions.reduce((n, s) => n + s.setCount, 0),
      reps: sessions.reduce((n, s) => n + s.repCount, 0),
      volume,
      comparison: weightComparison(volume),
      prCount,
      byMonth,
      // 0 = Sunday
      topWeekday: sessions.length ? { day: topDay, workouts: byWeekday[topDay] } : null,
      favoriteExercise: favorite ? { name: favorite.name, sets: favorite.sets } : null,
      bestStreakWeeks: weeklyStreak(sessions.map((s) => s.date), weeklyGoal, to).best,
      // Biggest estimated 1RMs, with the gain since that year's first session.
      bestLifts: all
        .filter((l) => l.best.oneRepMax > 0)
        .sort((a, b) => b.best.oneRepMax - a.best.oneRepMax)
        .slice(0, 5)
        .map((l) => ({
          exerciseId: l.exerciseId,
          name: l.name,
          bestWeight: l.best.weight,
          oneRepMax: l.best.oneRepMax,
          gain: Math.round((l.best.oneRepMax - l.first) * 10) / 10,
        })),
      weightChange:
        weights.length > 1
          ? Math.round((Number(weights.at(-1)!.weight) - Number(weights[0].weight)) * 10) / 10
          : null,
      foodDays: food.days,
    });
  } catch (err) {
    console.error("Failed to build year in review:", err);
    res.status(500).json({ error: "Failed to build year in review" });
  }
});

// GET /api/stats/prs - all-time personal records across every exercise
// that has at least one logged set. One query for all history, aggregated
// in JS - cheap at this scale (one person, a few dozen exercises).
statsRouter.get("/prs", async (req, res) => {
  try {
    const history = await db.query.workoutExercises.findMany({
      where: ownWorkoutExercises(req.user.id),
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

// GET /api/stats/progressions?today=YYYY-MM-DD - one line per exercise and
// cardio activity ever logged: first vs latest, and how it's going.
statsRouter.get("/progressions", async (req, res) => {
  try {
    const today = req.query.today ?? new Date().toISOString().slice(0, 10);
    if (!isIsoDate(today)) return res.status(400).json({ error: "today must be YYYY-MM-DD" });

    const [sessions, library, cardio] = await Promise.all([
      loadSessions(req.user.id),
      db
        .select({ id: exercises.id, name: exercises.name, workoutType: exercises.workoutType })
        .from(exercises)
        .where(eq(exercises.userId, req.user.id)),
      loadCardio(req.user.id),
    ]);

    const lifts = library.flatMap((e) => {
      const series = liftSeries(sessions, e.id);
      if (!series) return [];
      const { points, ...metric } = series;
      return [
        {
          id: `lift-${e.id}`,
          exerciseId: e.id,
          activity: null,
          name: e.name,
          group: e.workoutType as string,
          metric,
          ...summarizeSeries(points, false, points.map((p) => p.date), today),
        },
      ];
    });

    const cardioItems = Object.entries(ACTIVITIES).flatMap(([activity, { name }]) => {
      const done = cardio.filter((s) => s.activity === activity);
      if (done.length === 0) return [];
      const { points, ...metric } = cardioMetrics(activity as keyof typeof ACTIVITIES, done)[0];
      return [
        {
          id: `cardio-${activity}`,
          exerciseId: null,
          activity,
          name,
          group: "Cardio",
          metric,
          ...summarizeSeries(points, metric.lowerIsBetter, done.map((s) => s.date), today),
        },
      ];
    });

    res.json([...lifts, ...cardioItems]);
  } catch (err) {
    console.error("Failed to build progressions:", err);
    res.status(500).json({ error: "Failed to build progressions" });
  }
});

// GET /api/stats/cardio/:activity - every way to chart one activity, plus
// its sessions (oldest first).
statsRouter.get("/cardio/:activity", async (req, res) => {
  try {
    const { activity } = req.params;
    if (!isActivity(activity)) return res.status(404).json({ error: "Activity not found" });
    const sessions = (await loadCardio(req.user.id)).filter((s) => s.activity === activity);
    res.json({
      activity,
      name: ACTIVITIES[activity].name,
      metrics: sessions.length > 0 ? cardioMetrics(activity, sessions) : [],
      sessions,
    });
  } catch (err) {
    console.error("Failed to build cardio stats:", err);
    res.status(500).json({ error: "Failed to build cardio stats" });
  }
});

// GET /api/stats/exercise/:id - bests and session-by-session progression
statsRouter.get("/exercise/:id", async (req, res) => {
  try {
    const exerciseId = Number(req.params.id);

    const exercise = await db.query.exercises.findFirst({
      where: and(eq(exercises.id, exerciseId), eq(exercises.userId, req.user.id)),
    });
    if (!exercise) return res.status(404).json({ error: "Exercise not found" });

    // Every workout_exercise entry for this exercise, each with its sets
    // and parent workout date.
    const history = await db.query.workoutExercises.findMany({
      where: and(eq(workoutExercises.exerciseId, exerciseId), ownWorkoutExercises(req.user.id)),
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
