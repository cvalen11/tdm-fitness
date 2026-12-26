// Peptide maths and schedules. Plain rules worked out on read, nothing stored.
import { addDays } from "./analytics.js";
import { round } from "./nutrition.js";
import type { VialComponent } from "../db/schema.js";

/** Syringe units in 1 mL, on a standard U-100 insulin syringe. */
export const UNITS_PER_ML = 100;

/** Each peptide's mg in this many units drawn from a vial. */
export function doseParts(units: number, components: VialComponent[], waterMl: number): VialComponent[] {
  return components.map((c) => ({
    name: c.name,
    mg: round((units / (waterMl * UNITS_PER_ML)) * c.mg, 4),
  }));
}

export function sumMg(parts: VialComponent[]): number {
  return round(parts.reduce((sum, p) => sum + p.mg, 0), 4);
}

export type Schedule = {
  schedule: "none" | "interval" | "weekdays";
  intervalDays: number | null;
  weekdays: number[];
  startDate: string;
  isActive: boolean;
};

export type Plan = {
  /** The next day a dose is due: today if one is late. */
  nextDue: string | null;
  /** How long a dose taken every few days has been waiting. */
  daysLate: number;
  /** Due days from today up to `until`. */
  due: string[];
  /** Due days before today that had no dose. */
  missed: string[];
};

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/**
 * Which days a dose is or was due. "Every N days" counts from the last dose
 * taken, so a late dose moves the following ones; chosen weekdays stay put.
 */
export function planDoses(s: Schedule, doseDates: string[], today: string, until: string): Plan {
  const plan: Plan = { nextDue: null, daysLate: 0, due: [], missed: [] };
  if (!s.isActive || s.schedule === "none") return plan;
  const taken = [...new Set(doseDates)].filter((d) => d >= s.startDate).sort();

  if (s.schedule === "interval") {
    const step = s.intervalDays ?? 1;
    let next = s.startDate;
    const missUntil = (end: string) => {
      for (; next < end; next = addDays(next, step)) plan.missed.push(next);
    };
    for (const date of taken) {
      missUntil(date);
      next = addDays(date, step);
    }
    const expected = next;
    missUntil(today);
    plan.nextDue = expected > today ? expected : today;
    plan.daysLate = step > 1 ? Math.max(0, daysBetween(expected, today)) : 0;
    for (let d = plan.nextDue; d <= until; d = addDays(d, step)) plan.due.push(d);
    return plan;
  }

  const done = new Set(taken);
  const isDue = (d: string) => s.weekdays.includes(new Date(`${d}T00:00:00Z`).getUTCDay()) && !done.has(d);
  for (let d = s.startDate; d < today; d = addDays(d, 1)) if (isDue(d)) plan.missed.push(d);
  const first = s.startDate > today ? s.startDate : today;
  for (let d = first; d <= until; d = addDays(d, 1)) if (isDue(d)) plan.due.push(d);
  // Two weeks always holds another one, even when today's is already taken.
  for (let i = 0; i < 14 && !plan.nextDue; i++) if (isDue(addDays(first, i))) plan.nextDue = addDays(first, i);
  return plan;
}
