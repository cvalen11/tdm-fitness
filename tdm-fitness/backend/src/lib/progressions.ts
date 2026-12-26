// How each lift or cardio activity is going, by simple rules on dates and
// bests (see summarizeSeries). Nothing here predicts anything.
import { addDays, exerciseBest } from "./analytics.js";
import type { MetricSeries, Point } from "./cardio.js";
import type { Session } from "./history.js";

/**
 * One value per session for a lift: estimated 1RM, or most reps for an
 * exercise that has only ever been done with bodyweight. Null when the
 * exercise has never been done.
 */
export function liftSeries(sessions: Session[], exerciseId: number): MetricSeries | null {
  const done = sessions.flatMap((s) =>
    s.exercises
      .filter((e) => e.exerciseId === exerciseId)
      .map((e) => ({ id: s.id, date: s.date, best: exerciseBest(e.sets)! }))
  );
  if (done.length === 0) return null;
  const weighted = done.filter((d) => d.best.oneRepMax > 0);
  return weighted.length > 0
    ? {
        key: "oneRepMax",
        label: "Strength",
        unit: "lb est. max",
        format: "number",
        lowerIsBetter: false,
        points: weighted.map((d) => ({ id: d.id, date: d.date, value: d.best.oneRepMax })),
      }
    : {
        key: "reps",
        label: "Reps",
        unit: "reps",
        format: "number",
        lowerIsBetter: false,
        points: done.map((d) => ({ id: d.id, date: d.date, value: d.best.bodyweightReps })),
      };
}

/**
 * - new: fewer than 3 sessions, too early to say
 * - paused: not done in the last 4 weeks
 * - climbing: a new best within 2 weeks of the latest session
 * - stalled: 4+ weeks and 3+ sessions without a new best
 * - steady: anything in between
 */
export type ProgressStatus = "new" | "paused" | "climbing" | "steady" | "stalled";

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** points: oldest first, never empty. lastDone: latest session of any kind. */
export function summarizeSeries(points: Point[], lowerIsBetter: boolean, lastDone: string, today: string) {
  const first = points[0].value;
  const latest = points.at(-1)!;

  let bestIndex = 0;
  points.forEach((p, i) => {
    const best = points[bestIndex].value;
    if (lowerIsBetter ? p.value < best : p.value > best) bestIndex = i;
  });
  const daysSinceBest = daysBetween(points[bestIndex].date, latest.date);
  const sessionsSinceBest = points.length - 1 - bestIndex;

  let status: ProgressStatus = "steady";
  if (lastDone < addDays(today, -28)) status = "paused";
  else if (points.length < 3) status = "new";
  else if (bestIndex > 0 && daysSinceBest <= 14) status = "climbing";
  else if (daysSinceBest >= 28 && sessionsSinceBest >= 3) status = "stalled";

  // Positive = better, also when lower values are better.
  const change = lowerIsBetter ? first - latest.value : latest.value - first;
  return {
    first,
    latest: latest.value,
    best: points[bestIndex].value,
    percent: points.length > 1 && first > 0 ? Math.round((change / first) * 1000) / 10 : null,
    status,
    weeksSinceBest: Math.floor(daysSinceBest / 7),
    lastDone,
    values: points.map((p) => p.value),
  };
}
