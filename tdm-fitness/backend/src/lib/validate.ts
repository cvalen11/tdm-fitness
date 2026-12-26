import type { Router } from "express";

/** A real calendar date in YYYY-MM-DD form (rejects e.g. 2026-13-45). */
export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** Answers 400 when one of these route params isn't a positive whole number. */
export function requireIntParams(router: Router, ...names: string[]) {
  for (const name of names) {
    router.param(name, (_req, res, next, value: string) => {
      if (/^\d{1,9}$/.test(value) && Number(value) > 0) return next();
      res.status(400).json({ error: `Invalid ${name}` });
    });
  }
}

/** Error message for a set's weight, or null when it's fine. */
export function weightError(v: unknown): string | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 10000
    ? null
    : "Weight must be a number from 0 to 9999";
}

/** Error message for a set's reps, or null when fine. null reps = not done yet. */
export function repsError(v: unknown): string | null {
  return v === null || (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 999)
    ? null
    : "Reps must be a whole number from 1 to 999, or blank";
}

/** True when a write failed because a value that must be unique is taken. */
export function isUniqueViolation(err: unknown): boolean {
  // Drizzle wraps the database's own error as the cause.
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}
