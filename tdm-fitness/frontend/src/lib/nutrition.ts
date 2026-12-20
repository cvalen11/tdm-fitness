import type { AmountUnit, Facts, Food, FoodInput, Meal } from "./types";

export const MEALS: Meal[] = ["breakfast", "lunch", "dinner", "snack"];

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snacks",
};

/** The meal that fits the current time of day. */
export function mealForNow(date = new Date()): Meal {
  const h = date.getHours();
  if (h < 11) return "breakfast";
  if (h < 15) return "lunch";
  if (h < 21) return "dinner";
  return "snack";
}

/** Shift a YYYY-MM-DD date by whole days (no timezone drift). */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function fmt(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined) return "—";
  const f = 10 ** digits;
  const r = Math.round(n * f) / f;
  return digits === 0 ? String(Math.round(r)) : String(r);
}

/** Per-serving facts of a saved food. */
export function foodFacts(f: Food): Facts {
  return {
    calories: Number(f.calories),
    protein: Number(f.protein),
    carbs: Number(f.carbs),
    fat: Number(f.fat),
    fiber: f.fiber === null ? null : Number(f.fiber),
    sugar: f.sugar === null ? null : Number(f.sugar),
  };
}

export function foodToInput(f: Food): FoodInput {
  return {
    ...foodFacts(f),
    name: f.name,
    brand: f.brand,
    barcode: f.barcode,
    source: f.source,
    servingLabel: f.servingLabel,
    servingGrams: f.servingGrams === null ? null : Number(f.servingGrams),
    isFavorite: f.isFavorite,
  };
}

/** Servings for an amount; null if grams are used without a gram weight. */
export function servingsFor(amount: number, unit: AmountUnit, servingGrams: number | null): number | null {
  if (unit === "serving") return amount;
  if (!servingGrams) return null;
  return amount / servingGrams;
}

export function scaleFacts(f: Facts, servings: number): Facts {
  const s = (n: number) => Math.round(n * servings * 10) / 10;
  return {
    calories: s(f.calories),
    protein: s(f.protein),
    carbs: s(f.carbs),
    fat: s(f.fat),
    fiber: f.fiber === null ? null : s(f.fiber),
    sugar: f.sugar === null ? null : s(f.sugar),
  };
}

export function describeAmount(amount: number | string, unit: AmountUnit, servingLabel?: string): string {
  const n = Number(amount);
  const shown = Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
  if (unit === "g") return `${shown} g`;
  const label = servingLabel && servingLabel !== "1 serving" ? ` × ${servingLabel}` : "";
  return n === 1 && !label ? "1 serving" : `${shown} serving${n === 1 ? "" : "s"}${label}`;
}

export function foodTitle(f: { name: string; brand: string | null }): string {
  return f.brand ? `${f.name} · ${f.brand}` : f.name;
}
