/**
 * Estimated one-rep max using the Epley formula.
 * This is intentionally simple and transparent, not a "smart" prediction -
 * it's the standard formula lifters already recognize.
 */
export function estimateOneRepMax(weight: number, reps: number): number {
  if (reps <= 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 100) / 100;
}

/**
 * Training volume for a single set: weight x reps.
 */
export function setVolume(weight: number, reps: number): number {
  return weight * reps;
}

export type SetInput = { weight: number; reps: number };

/**
 * A deliberately simple, transparent suggestion for the next workout,
 * based only on the heaviest set from the last time this exercise was
 * performed. This is NOT a real progressive-overload algorithm - it's a
 * starting point the user is always expected to override.
 */
export function suggestNextTarget(lastSets: SetInput[]): {
  basedOn: SetInput;
  suggestion: string;
} | null {
  if (lastSets.length === 0) return null;

  const topSet = [...lastSets].sort((a, b) => b.weight - a.weight)[0];

  return {
    basedOn: topSet,
    suggestion:
      topSet.weight === 0
        ? `Last time: ${topSet.reps} reps. Try ${topSet.reps + 1}.`
        : `Last time: ${topSet.weight} x ${topSet.reps}. Try ${topSet.weight} x ${
            topSet.reps + 1
          }, or add weight if that felt easy.`,
  };
}

/**
 * Sets that were actually performed. A set with null reps is a placeholder
 * pre-filled from last session that hasn't been done yet, so it's left out
 * of volume, PRs, 1RMs and "last session" lookups.
 */
export function loggedSets<T extends { reps: number | null }>(
  sets: T[]
): (T & { reps: number })[] {
  return sets.filter((s): s is T & { reps: number } => s.reps !== null);
}

/**
 * The most recent session (by workout date, then workout id) in which an
 * exercise actually had logged sets, skipping excludeWorkoutId - so the
 * workout currently being edited never counts as its own "last session".
 */
export function pickLastSession<
  T extends { workoutId: number; workout: { id: number; date: string }; sets: { reps: number | null }[] }
>(history: T[], excludeWorkoutId: number | null = null): T | null {
  const candidates = history.filter(
    (we) => we.workoutId !== excludeWorkoutId && loggedSets(we.sets).length > 0
  );
  candidates.sort(
    (a, b) => b.workout.date.localeCompare(a.workout.date) || b.workout.id - a.workout.id
  );
  return candidates[0] ?? null;
}

/**
 * An exercise's all-time bests. Bodyweight sets (weight 0) have no useful
 * weight or 1RM, so their record is reps.
 */
export type ExerciseBest = { weight: number; oneRepMax: number; bodyweightReps: number };

export function exerciseBest(sets: SetInput[]): ExerciseBest | null {
  if (sets.length === 0) return null;
  const best: ExerciseBest = { weight: 0, oneRepMax: 0, bodyweightReps: 0 };
  for (const s of sets) {
    if (s.weight > 0) {
      best.weight = Math.max(best.weight, s.weight);
      best.oneRepMax = Math.max(best.oneRepMax, estimateOneRepMax(s.weight, s.reps));
    } else {
      best.bodyweightReps = Math.max(best.bodyweightReps, s.reps);
    }
  }
  return best;
}

/** Shift a YYYY-MM-DD date by whole days (no timezone drift). */
export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Sunday of the week containing a YYYY-MM-DD date (no timezone drift). */
export function startOfWeek(isoDate: string): string {
  return addDays(isoDate, -new Date(`${isoDate}T00:00:00Z`).getUTCDay());
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Note pre-filled on an exercise when a workout starts, e.g.
 * "Last session (Dec 18): 8, 8, 7 reps". isoDate is a plain YYYY-MM-DD
 * string, formatted by hand to avoid any timezone shift.
 */
export function lastSessionRepsNote(isoDate: string, reps: number[]): string {
  const [, m, d] = isoDate.split("-").map(Number);
  return `Last session (${MONTHS[m - 1]} ${d}): ${reps.join(", ")} reps`;
}
