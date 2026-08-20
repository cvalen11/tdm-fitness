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
    suggestion: `Last time: ${topSet.weight} x ${topSet.reps}. Try ${topSet.weight} x ${
      topSet.reps + 1
    }, or add weight if that felt easy.`,
  };
}
