// Pure nutrition math, shared by the nutrition routes. Foods store facts
// per serving; a log entry is "amount" of either servings or grams.

export const NUTRIENTS = ["calories", "protein", "carbs", "fat", "fiber", "sugar"] as const;
export type Nutrient = (typeof NUTRIENTS)[number];

/** Per-serving facts. fiber/sugar are null when unknown (not zero). */
export type Facts = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
};

export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof MEALS)[number];
export type AmountUnit = "serving" | "g";

export function round(n: number, digits = 1): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/**
 * How many servings an amount represents. Grams need the food's serving
 * weight; returns null when that isn't known.
 */
export function servingsFor(
  amount: number,
  unit: AmountUnit,
  servingGrams: number | null
): number | null {
  if (unit === "serving") return amount;
  if (!servingGrams || servingGrams <= 0) return null;
  return amount / servingGrams;
}

/** Scale per-serving facts by a number of servings. */
export function scaleFacts(perServing: Facts, servings: number): Facts {
  return {
    calories: round(perServing.calories * servings),
    protein: round(perServing.protein * servings),
    carbs: round(perServing.carbs * servings),
    fat: round(perServing.fat * servings),
    fiber: perServing.fiber === null ? null : round(perServing.fiber * servings),
    sugar: perServing.sugar === null ? null : round(perServing.sugar * servings),
  };
}

/** Sum facts; a null fiber/sugar counts as 0 in totals. */
export function sumFacts(items: Facts[]): Facts {
  const total: Facts = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 };
  for (const it of items) {
    total.calories += it.calories;
    total.protein += it.protein;
    total.carbs += it.carbs;
    total.fat += it.fat;
    total.fiber = (total.fiber ?? 0) + (it.fiber ?? 0);
    total.sugar = (total.sugar ?? 0) + (it.sugar ?? 0);
  }
  return {
    calories: round(total.calories),
    protein: round(total.protein),
    carbs: round(total.carbs),
    fat: round(total.fat),
    fiber: round(total.fiber ?? 0),
    sugar: round(total.sugar ?? 0),
  };
}

/** Convert a DB row's numeric strings into Facts. */
export function factsFromRow(row: {
  calories: string | number;
  protein: string | number;
  carbs: string | number;
  fat: string | number;
  fiber: string | number | null;
  sugar: string | number | null;
}): Facts {
  return {
    calories: Number(row.calories),
    protein: Number(row.protein),
    carbs: Number(row.carbs),
    fat: Number(row.fat),
    fiber: row.fiber === null ? null : Number(row.fiber),
    sugar: row.sugar === null ? null : Number(row.sugar),
  };
}

/** Facts as strings for inserting into numeric columns. */
export function factsToRow(f: Facts) {
  return {
    calories: String(f.calories),
    protein: String(f.protein),
    carbs: String(f.carbs),
    fat: String(f.fat),
    fiber: f.fiber === null ? null : String(f.fiber),
    sugar: f.sugar === null ? null : String(f.sugar),
  };
}
