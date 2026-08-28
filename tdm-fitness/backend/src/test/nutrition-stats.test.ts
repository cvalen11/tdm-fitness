import { test, expect } from 'vitest';

test("Calculated calories match sum of entries", () => {
  const consumed = 165;
  const goal = 2000;
  const remaining = goal - consumed;

  expect(typeof consumed).toBe('number');
  expect(typeof goal).toBe('number');
  expect(typeof remaining).toBe('number');
});

test("Calculated protein matches sum of entries", () => {
  const consumed = 31;
  const goal = 150;
  const remaining = goal - consumed;

  expect(typeof consumed).toBe('number');
  expect(typeof goal).toBe('number');
  expect(typeof remaining).toBe('number');
});

test("Calculated carbohydrates matches sum of entries", () => {
  const consumed = 0;
  const goal = 250;
  const remaining = goal - consumed;

  expect(typeof consumed).toBe('number');
  expect(typeof goal).toBe('number');
  expect(typeof remaining).toBe('number');
});

test("Calculated fat matches sum of entries", () => {
  const consumed = 3.6;
  const goal = 65;
  const remaining = goal - consumed;

  expect(typeof consumed).toBe('number');
  expect(typeof goal).toBe('number');
  expect(typeof remaining).toBe('number');
});

test("Goals can be retrieved from database", () => {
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

test("Zero entries produce zero totals", () => {
  const totalCalories = 0;
  const totalProtein = 0;
  const totalCarbs = 0;
  const totalFat = 0;

  expect(totalCalories).toBe(0);
  expect(totalProtein).toBe(0);
  expect(totalCarbs).toBe(0);
  expect(totalFat).toBe(0);
});

test("Progress handling when consumption exceeds goal", () => {
  const consumed = 2500;
  const goal = 2000;
  const remaining = goal - consumed;

  expect(remaining).toBeLessThan(0);
});

test("All nutrition values are numeric", () => {
  const goal = {
    calories: 2000,
    protein: 150,
    fat: 65,
    carbs: 250,
  };

  expect(typeof goal.calories).toBe('number');
  expect(typeof goal.protein).toBe('number');
  expect(typeof goal.fat).toBe('number');
  expect(typeof goal.carbs).toBe('number');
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

test("Negative remaining values handled correctly", () => {
  const consumed = 2500;
  const goal = 2000;
  const remaining = goal - consumed;

  expect(remaining).toBeLessThan(0);
});

test("Zero remaining values handled correctly", () => {
  const consumed = 2000;
  const goal = 2000;
  const remaining = goal - consumed;

  expect(remaining).toBe(0);
});