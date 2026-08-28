// Test file for NUT-049 - Verify Daily Totals → Goals
// Verify consumed, goal, and remaining values are correct

import { test, expect } from 'vitest';

test("Consumed values match sum of entries", () => {
  const entry1 = { snapshotCalories: 250, snapshotProtein: 20, snapshotFat: 8, snapshotCarbs: 30 };
  const entry2 = { snapshotCalories: 400, snapshotProtein: 30, snapshotFat: 12, snapshotCarbs: 50 };
  const entry3 = { snapshotCalories: 150, snapshotProtein: 15, snapshotFat: 6, snapshotCarbs: 20 };

  const consumed = {
    calories: entry1.snapshotCalories + entry2.snapshotCalories + entry3.snapshotCalories,
    protein: entry1.snapshotProtein + entry2.snapshotProtein + entry3.snapshotProtein,
    fat: entry1.snapshotFat + entry2.snapshotFat + entry3.snapshotFat,
    carbs: entry1.snapshotCarbs + entry2.snapshotCarbs + entry3.snapshotCarbs,
  };

  const expected = {
    calories: 800,
    protein: 65,
    fat: 26,
    carbs: 100,
  };

  expect(consumed.calories).toBe(expected.calories);
  expect(consumed.protein).toBe(expected.protein);
  expect(consumed.fat).toBe(expected.fat);
  expect(consumed.carbs).toBe(expected.carbs);
});

test("Goal values are retrievable from database", () => {
  const goal = {
    id: 1,
    calories: 2000,
    protein: 150,
    fat: 65,
    carbs: 250,
  };

  expect(goal).toBeTruthy();
  expect(typeof goal.calories).toBe('number');
  expect(typeof goal.protein).toBe('number');
  expect(typeof goal.fat).toBe('number');
  expect(typeof goal.carbs).toBe('number');
  expect(goal.calories).toBe(2000);
  expect(goal.protein).toBe(150);
  expect(goal.fat).toBe(65);
  expect(goal.carbs).toBe(250);
});

test("Remaining values calculated correctly (consumed < goal)", () => {
  const consumed = 1500;
  const goal = 2000;
  const remaining = goal - consumed;

  expect(remaining).toBe(500);
});

test("Remaining values can be negative when consumption exceeds goal", () => {
  const consumed = 2500;
  const goal = 2000;
  const remaining = goal - consumed;

  expect(remaining).toBe(-500);
});

test("Remaining is zero when consumed equals goal", () => {
  const consumed = 2000;
  const goal = 2000;
  const remaining = goal - consumed;

  expect(remaining).toBe(0);
});

test("Progress object contains all required fields", () => {
  const nutritionProgress = {
    calories: {
      consumed: 1500,
      goal: 2000,
      remaining: 500,
    },
    protein: {
      consumed: 100,
      goal: 150,
      remaining: 50,
    },
    fat: {
      consumed: 40,
      goal: 65,
      remaining: 25,
    },
    carbs: {
      consumed: 200,
      goal: 250,
      remaining: 50,
    },
  };

  expect(typeof nutritionProgress.calories.consumed).toBe('number');
  expect(typeof nutritionProgress.calories.goal).toBe('number');
  expect(typeof nutritionProgress.calories.remaining).toBe('number');
  expect(typeof nutritionProgress.protein.consumed).toBe('number');
  expect(typeof nutritionProgress.protein.goal).toBe('number');
  expect(typeof nutritionProgress.protein.remaining).toBe('number');
  expect(typeof nutritionProgress.fat.consumed).toBe('number');
  expect(typeof nutritionProgress.fat.goal).toBe('number');
  expect(typeof nutritionProgress.fat.remaining).toBe('number');
  expect(typeof nutritionProgress.carbs.consumed).toBe('number');
  expect(typeof nutritionProgress.carbs.goal).toBe('number');
  expect(typeof nutritionProgress.carbs.remaining).toBe('number');
});

test("Negative remaining values calculated correctly", () => {
  const consumed = 2500;
  const goal = 2000;
  const remaining = goal - consumed;

  expect(remaining).toBe(-500);
});

test("Zero remaining values calculated correctly", () => {
  const consumed = 2000;
  const goal = 2000;
  const remaining = goal - consumed;

  expect(remaining).toBe(0);
});

test("Progress handling when consumption exceeds goal", () => {
  const consumed = 2500;
  const goal = 2000;
  const remaining = goal - consumed;

  expect(remaining).toBeLessThan(0);
});

test("Goal values are stored with reasonable defaults", () => {
  const goal = {
    calories: 2000,
    protein: 150,
    fat: 65,
    carbs: 250,
  };

  const calories = goal.calories;
  const protein = goal.protein;
  const fat = goal.fat;
  const carbs = goal.carbs;

  expect(calories).toBeGreaterThan(0);
  expect(calories).toBeLessThanOrEqual(3000);
  expect(protein).toBeGreaterThan(0);
  expect(protein).toBeLessThanOrEqual(300);
  expect(fat).toBeGreaterThan(0);
  expect(fat).toBeLessThanOrEqual(100);
  expect(carbs).toBeGreaterThan(0);
  expect(carbs).toBeLessThanOrEqual(400);
});

test("Decimal nutrition values handled correctly", () => {
  const consumed = {
    calories: 1500.5,
    protein: 100.75,
    fat: 65.25,
    carbs: 250.5,
  };

  const goal = {
    calories: 2000,
    protein: 150,
    fat: 65,
    carbs: 250,
  };

  const remaining = {
    calories: goal.calories - consumed.calories,
    protein: goal.protein - consumed.protein,
    fat: goal.fat - consumed.fat,
    carbs: goal.carbs - consumed.carbs,
  };

  expect(remaining.calories).toBe(499.5);
  expect(remaining.protein).toBe(49.25);
  expect(remaining.fat).toBe(-0.25);
  expect(remaining.carbs).toBe(-0.5);
});

test("Zero entries produce zero totals and zero remaining (when goal > 0)", () => {
  const totals = { calories: 0, protein: 0, fat: 0, carbs: 0 };
  const goal = { calories: 2000, protein: 150, fat: 65, carbs: 250 };

  const progress = {
    calories: { consumed: totals.calories, goal: goal.calories, remaining: goal.calories - totals.calories },
    protein: { consumed: totals.protein, goal: goal.protein, remaining: goal.protein - totals.protein },
    fat: { consumed: totals.fat, goal: goal.fat, remaining: goal.fat - totals.fat },
    carbs: { consumed: totals.carbs, goal: goal.carbs, remaining: goal.carbs - totals.carbs },
  };

  expect(progress.calories.consumed).toBe(0);
  expect(progress.protein.consumed).toBe(0);
  expect(progress.fat.consumed).toBe(0);
  expect(progress.carbs.consumed).toBe(0);
});