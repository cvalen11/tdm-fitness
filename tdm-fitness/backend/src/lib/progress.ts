// Streaks, milestones and "up next", computed from the session list. Like
// the rest of the analytics these are plain counting rules, not predictions.
import { addDays, startOfWeek } from "./analytics.js";
import type { Session, WorkoutType } from "./history.js";

/**
 * Weeks in a row (Sunday to Saturday) with at least `goal` workouts. The
 * current week adds to the streak once it reaches the goal, but never
 * breaks it while there are still days left.
 */
export function weeklyStreak(dates: string[], goal: number, today: string) {
  const thisWeekStart = startOfWeek(today);
  const perWeek = new Map<string, number>();
  for (const d of dates) {
    const week = startOfWeek(d);
    perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  }

  let current = 0;
  let best = 0;
  const first = [...perWeek.keys()].sort()[0];
  for (let week = first; week && week <= thisWeekStart; week = addDays(week, 7)) {
    if ((perWeek.get(week) ?? 0) >= goal) current++;
    else if (week !== thisWeekStart) current = 0;
    best = Math.max(best, current);
  }
  return { current, best, thisWeek: perWeek.get(thisWeekStart) ?? 0 };
}

/** The recently trained workout type that has rested the longest. */
export function upNext(sessions: Session[], today: string) {
  const recentFrom = addDays(today, -28);
  const candidates = new Set<WorkoutType>();
  const last = new Map<WorkoutType, string>();
  for (const s of sessions) {
    if (s.date >= recentFrom) candidates.add(s.workoutType);
    last.set(s.workoutType, s.date);
    // An Upper session trains both Push and Pull.
    if (s.workoutType === "Upper") {
      last.set("Push", s.date);
      last.set("Pull", s.date);
    }
  }
  const next = [...candidates].sort((a, b) => last.get(a)!.localeCompare(last.get(b)!))[0];
  if (!next) return null;
  const lastDate = last.get(next)!;
  const daysAgo = Math.round((Date.parse(today) - Date.parse(lastDate)) / 86_400_000);
  return { workoutType: next, lastDate, daysAgo: Math.max(0, daysAgo) };
}

// Rough real-world weights in lb, lightest first.
const HEAVY_THINGS = [
  { lb: 4_000, one: "a car", many: "cars" },
  { lb: 13_000, one: "an elephant", many: "elephants" },
  { lb: 25_000, one: "a school bus", many: "school buses" },
  { lb: 80_000, one: "a loaded semi-truck", many: "loaded semi-trucks" },
  { lb: 300_000, one: "a blue whale", many: "blue whales" },
  { lb: 4_400_000, one: "a Space Shuttle on the launch pad", many: "Space Shuttles on the launch pad" },
];

/** "about 3 blue whales", or null below the lightest comparison. */
export function weightComparison(lb: number): string | null {
  const thing = HEAVY_THINGS.filter((t) => lb >= t.lb).at(-1);
  if (!thing) return null;
  const n = Math.round(lb / thing.lb);
  return n === 1 ? `about ${thing.one}` : `about ${n} ${thing.many}`;
}

type Metric = "workouts" | "volume" | "bench" | "squat" | "streak";
type MilestoneDef = { id: string; group: string; title: string; detail: string; metric: Metric; target: number };

const lb = (n: number) => `${n.toLocaleString("en-US")} lb`;

const MILESTONES: MilestoneDef[] = [
  ...[1, 10, 25, 50, 100, 150, 200, 300, 500].map((n) => ({
    id: `workouts-${n}`,
    group: "Workouts",
    title: n === 1 ? "First workout" : `${n} workouts`,
    detail: n === 1 ? "Everyone starts somewhere" : `Log ${n} workouts`,
    metric: "workouts" as const,
    target: n,
  })),
  ...HEAVY_THINGS.map((t) => ({
    id: `volume-${t.lb}`,
    group: "Total weight lifted",
    title: `Lifted ${t.one}`,
    detail: `${lb(t.lb)} in total`,
    metric: "volume" as const,
    target: t.lb,
  })),
  ...[135, 185, 225, 275, 315].map((n) => ({
    id: `bench-${n}`,
    group: "Bench Press",
    title: `${n} bench`,
    detail: `Bench Press ${lb(n)}`,
    metric: "bench" as const,
    target: n,
  })),
  ...[135, 225, 315, 405].map((n) => ({
    id: `squat-${n}`,
    group: "Squat",
    title: `${n} squat`,
    detail: `Squat ${lb(n)}`,
    metric: "squat" as const,
    target: n,
  })),
  ...[2, 4, 8, 12, 26, 52].map((n) => ({
    id: `streak-${n}`,
    group: "Weekly streak",
    title: `${n}-week streak`,
    detail: `Hit your weekly goal ${n} weeks in a row`,
    metric: "streak" as const,
    target: n,
  })),
];

export type Milestone = {
  id: string;
  group: string;
  title: string;
  detail: string;
  target: number;
  progress: number;
  achievedOn: string | null;
  /** The workout that reached it. */
  workoutId: number | null;
};

/** Replays every session in order, noting when each milestone was reached. */
export function computeMilestones(sessions: Session[], weeklyGoal: number): Milestone[] {
  const value: Record<Metric, number> = { workouts: 0, volume: 0, bench: 0, squat: 0, streak: 0 };
  const reached = new Map<string, Session>();
  const weekCounts = new Map<string, number>();
  const streakAtWeek = new Map<string, number>();

  const topWeight = (s: Session, name: string) =>
    Math.max(
      0,
      ...s.exercises.filter((e) => e.name.toLowerCase() === name).flatMap((e) => e.sets.map((x) => x.weight))
    );

  for (const s of sessions) {
    value.workouts++;
    value.volume += s.volume;
    value.bench = Math.max(value.bench, topWeight(s, "bench press"));
    value.squat = Math.max(value.squat, topWeight(s, "squat"));

    const week = startOfWeek(s.date);
    const count = (weekCounts.get(week) ?? 0) + 1;
    weekCounts.set(week, count);
    if (count === weeklyGoal) {
      const streak = (streakAtWeek.get(addDays(week, -7)) ?? 0) + 1;
      streakAtWeek.set(week, streak);
      value.streak = Math.max(value.streak, streak);
    }

    for (const m of MILESTONES) {
      if (!reached.has(m.id) && value[m.metric] >= m.target) reached.set(m.id, s);
    }
  }

  return MILESTONES.map(({ metric, ...m }) => ({
    ...m,
    progress: Math.min(Math.round(value[metric]), m.target),
    achievedOn: reached.get(m.id)?.date ?? null,
    workoutId: reached.get(m.id)?.id ?? null,
  }));
}
