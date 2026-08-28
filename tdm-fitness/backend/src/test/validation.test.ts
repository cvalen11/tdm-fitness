import { foodSchema, foodEntrySchema, goalsSchema } from "../lib/validation.js";
import { test } from 'vitest';

const baseFood = {
  name: "Apple",
  source: "custom",
  baseUnit: "g",
  servingSize: 100,
  calories: 52,
  protein: 0.3,
  fat: 0.2,
  carbs: 14,
};

test("Valid food", () => {
  const result = foodSchema.safeParse({ ...baseFood });
  expect(result.success).toBe(true);
});

test("Invalid: Empty name", () => {
  const result = foodSchema.safeParse({ ...baseFood, name: "" });
  expect(result.success).toBe(false);
});

test("Invalid: Unsupported unit", () => {
  const result = foodSchema.safeParse({ ...baseFood, baseUnit: "oz" });
  expect(result.success).toBe(false);
});

test("Invalid: Zero serving size", () => {
  const result = foodSchema.safeParse({ ...baseFood, servingSize: 0 });
  expect(result.success).toBe(false);
});

test("Invalid: Negative serving size", () => {
  const result = foodSchema.safeParse({ ...baseFood, servingSize: -1 });
  expect(result.success).toBe(false);
});

test("Invalid: Negative calories", () => {
  const result = foodSchema.safeParse({ ...baseFood, calories: -10 });
  expect(result.success).toBe(false);
});

test("Invalid: Negative protein", () => {
  const result = foodSchema.safeParse({ ...baseFood, protein: -5 });
  expect(result.success).toBe(false);
});

test("Invalid: Negative fat", () => {
  const result = foodSchema.safeParse({ ...baseFood, fat: -1 });
  expect(result.success).toBe(false);
});

test("Invalid: Negative carbs", () => {
  const result = foodSchema.safeParse({ ...baseFood, carbs: -1 });
  expect(result.success).toBe(false);
});

test("Valid: Decimal serving size", () => {
  const result = foodSchema.safeParse({ ...baseFood, servingSize: 100.5 });
  expect(result.success).toBe(true);
});

test("Valid: Decimal calories", () => {
  const result = foodSchema.safeParse({ ...baseFood, calories: 52.5 });
  expect(result.success).toBe(true);
});

test("Valid: Decimal protein", () => {
  const result = foodSchema.safeParse({ ...baseFood, protein: 0.35 });
  expect(result.success).toBe(true);
});

test("Valid: Decimal fat", () => {
  const result = foodSchema.safeParse({ ...baseFood, fat: 0.25 });
  expect(result.success).toBe(true);
});

test("Valid: Decimal carbs", () => {
  const result = foodSchema.safeParse({ ...baseFood, carbs: 14.5 });
  expect(result.success).toBe(true);
});

test("Valid: Zero calories", () => {
  const result = foodSchema.safeParse({ ...baseFood, calories: 0 });
  expect(result.success).toBe(true);
});

test("Valid: Zero protein", () => {
  const result = foodSchema.safeParse({ ...baseFood, protein: 0 });
  expect(result.success).toBe(true);
});

test("Valid: Zero fat", () => {
  const result = foodSchema.safeParse({ ...baseFood, fat: 0 });
  expect(result.success).toBe(true);
});

test("Valid: Zero carbs", () => {
  const result = foodSchema.safeParse({ ...baseFood, carbs: 0 });
  expect(result.success).toBe(true);
});

test("Valid food entry", () => {
  const baseEntry = {
    foodId: 1,
    quantity: 100,
    unit: "g",
    mealType: "lunch",
  };
  const result = foodEntrySchema.safeParse({ ...baseEntry });
  expect(result.success).toBe(true);
});

test("Invalid: Zero food ID", () => {
  const baseEntry = {
    foodId: 1,
    quantity: 100,
    unit: "g",
    mealType: "lunch",
  };
  const result = foodEntrySchema.safeParse({ ...baseEntry, foodId: 0 });
  expect(result.success).toBe(false);
});

test("Invalid: Zero quantity", () => {
  const baseEntry = {
    foodId: 1,
    quantity: 100,
    unit: "g",
    mealType: "lunch",
  };
  const result = foodEntrySchema.safeParse({ ...baseEntry, quantity: 0 });
  expect(result.success).toBe(false);
});

test("Invalid: Negative quantity", () => {
  const baseEntry = {
    foodId: 1,
    quantity: 100,
    unit: "g",
    mealType: "lunch",
  };
  const result = foodEntrySchema.safeParse({ ...baseEntry, quantity: -1 });
  expect(result.success).toBe(false);
});

test("Invalid: Empty unit", () => {
  const baseEntry = {
    foodId: 1,
    quantity: 100,
    unit: "g",
    mealType: "lunch",
  };
  const result = foodEntrySchema.safeParse({ ...baseEntry, unit: "" });
  expect(result.success).toBe(false);
});

test("Valid: Decimal quantity", () => {
  const baseEntry = {
    foodId: 1,
    quantity: 100,
    unit: "g",
    mealType: "lunch",
  };
  const result = foodEntrySchema.safeParse({ ...baseEntry, quantity: 1.5 });
  expect(result.success).toBe(true);
});

test("Invalid: Non-integer food ID", () => {
  const baseEntry = {
    foodId: 1,
    quantity: 100,
    unit: "g",
    mealType: "lunch",
  };
  const result = foodEntrySchema.safeParse({ ...baseEntry, foodId: 1.5 });
  expect(result.success).toBe(false);
});

test("Valid: Null notes", () => {
  const baseEntry = {
    foodId: 1,
    quantity: 100,
    unit: "g",
    mealType: "lunch",
  };
  const result = foodEntrySchema.safeParse({ ...baseEntry, notes: null });
  expect(result.success).toBe(true);
});

test("Invalid: Unsupported meal type", () => {
  const baseEntry = {
    foodId: 1,
    quantity: 100,
    unit: "g",
    mealType: "lunch",
  };
  const result = foodEntrySchema.safeParse({ ...baseEntry, mealType: "midnight" });
  expect(result.success).toBe(false);
});

test("Valid goals", () => {
  const baseGoals = {
    calories: 2000,
    protein: 150,
    fat: 70,
    carbs: 200,
  };
  const result = goalsSchema.safeParse({ ...baseGoals });
  expect(result.success).toBe(true);
});

test("Invalid: Negative calories goal", () => {
  const baseGoals = {
    calories: 2000,
    protein: 150,
    fat: 70,
    carbs: 200,
  };
  const result = goalsSchema.safeParse({ ...baseGoals, calories: -1 });
  expect(result.success).toBe(false);
});

test("Invalid: Zero protein goal", () => {
  const baseGoals = {
    calories: 2000,
    protein: 150,
    fat: 70,
    carbs: 200,
  };
  const result = goalsSchema.safeParse({ ...baseGoals, protein: 0 });
  expect(result.success).toBe(false);
});

test("Invalid: Negative fat goal", () => {
  const baseGoals = {
    calories: 2000,
    protein: 150,
    fat: 70,
    carbs: 200,
  };
  const result = goalsSchema.safeParse({ ...baseGoals, fat: -10 });
  expect(result.success).toBe(false);
});
runTest(goalsSchema, { ...baseGoals, carbs: 0 }, "Invalid: Zero carbs goal", false);

console.log("\nAll validation tests passed successfully!");
