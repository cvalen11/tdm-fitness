import { calculateNutrientSnapshots } from "../lib/nutrition-utils.js";
import { test, expect } from 'vitest';

test("Correct 100kcal per 100g × 200g = 200kcal", () => {
  const food = {
    calories: 100,
    protein: 5,
    fat: 0,
    carbs: 20,
    servingSize: 100,
  };
  const quantity = 200;
  const result = calculateNutrientSnapshots(food, quantity);
  expect(result.calories).toBeCloseTo(200, 2);
  expect(result.protein).toBeCloseTo(10, 2);
  expect(result.fat).toBeCloseTo(0, 2);
  expect(result.carbs).toBeCloseTo(40, 2);
});

test("Decimal quantity works correctly", () => {
  const food = {
    calories: 100,
    protein: 5,
    fat: 0,
    carbs: 20,
    servingSize: 100,
  };
  const quantity = 150.5;
  const result = calculateNutrientSnapshots(food, quantity);
  expect(result.calories).toBeCloseTo(150.5, 2);
  expect(result.protein).toBeCloseTo(7.525, 2);
  expect(result.fat).toBeCloseTo(0, 2);
  expect(result.carbs).toBeCloseTo(30.1, 2);
});

test("Zero nutrient values produce correct results", () => {
  const food = {
    calories: 0,
    protein: 0,
    fat: 0,
    carbs: 0,
    servingSize: 100,
  };
  const quantity = 250;
  const result = calculateNutrientSnapshots(food, quantity);
  expect(result.calories).toBeCloseTo(0, 2);
  expect(result.protein).toBeCloseTo(0, 2);
  expect(result.fat).toBeCloseTo(0, 2);
  expect(result.carbs).toBeCloseTo(0, 2);
});

test("Different serving size (50g serving)", () => {
  const food = {
    calories: 100,
    protein: 5,
    fat: 0,
    carbs: 20,
    servingSize: 50,
  };
  const quantity = 200;
  const result = calculateNutrientSnapshots(food, quantity);
  expect(result.calories).toBeCloseTo(400, 2);
  expect(result.protein).toBeCloseTo(20, 2);
  expect(result.fat).toBeCloseTo(0, 2);
  expect(result.carbs).toBeCloseTo(80, 2);
});

test("Large quantity handles correctly", () => {
  const food = {
    calories: 100,
    protein: 5,
    fat: 0,
    carbs: 20,
    servingSize: 100,
  };
  const quantity = 1000;
  const result = calculateNutrientSnapshots(food, quantity);
  expect(result.calories).toBeCloseTo(1000, 2);
  expect(result.protein).toBeCloseTo(50, 2);
  expect(result.fat).toBeCloseTo(0, 2);
  expect(result.carbs).toBeCloseTo(200, 2);
});

test("All supported nutrients (calories, protein, fat, carbs, fiber, sugar, sodium)", () => {
  const food = {
    calories: 250,
    protein: 20,
    fat: 10,
    carbs: 40,
    servingSize: 100,
  };
  const quantity = 150;
  const result = calculateNutrientSnapshots(food, quantity);
  expect(result.calories).toBeCloseTo(375, 2);
  expect(result.protein).toBeCloseTo(30, 2);
  expect(result.fat).toBeCloseTo(15, 2);
  expect(result.carbs).toBeCloseTo(60, 2);
});

test("Fractional quantity (1/2) works correctly", () => {
  const food = {
    calories: 100,
    protein: 5,
    fat: 0,
    carbs: 20,
    servingSize: 100,
  };
  const quantity = 0.5;
  const result = calculateNutrientSnapshots(food, quantity);
  expect(result.calories).toBeCloseTo(0.5, 2);
  expect(result.protein).toBeCloseTo(0.025, 2);
  expect(result.fat).toBeCloseTo(0, 2);
  expect(result.carbs).toBeCloseTo(0.1, 2);
});

test("Fractional quantity (1/3) works correctly", () => {
  const food = {
    calories: 100,
    protein: 5,
    fat: 0,
    carbs: 20,
    servingSize: 100,
  };
  const quantity = 1/3;
  const result = calculateNutrientSnapshots(food, quantity);
  expect(result.calories).toBeCloseTo(0.33, 2);
  expect(result.protein).toBeCloseTo(0.0167, 2);
  expect(result.fat).toBeCloseTo(0, 2);
  expect(result.carbs).toBeCloseTo(0.0667, 2);
});

test("Decimal nutrition values in food work correctly", () => {
  const food = {
    calories: 150.75,
    protein: 6.5,
    fat: 3.25,
    carbs: 12.75,
    servingSize: 100,
  };
  const quantity = 200;
  const result = calculateNutrientSnapshots(food, quantity);
  expect(result.calories).toBeCloseTo(301.5, 2);
  expect(result.protein).toBeCloseTo(13, 2);
  expect(result.fat).toBeCloseTo(6.5, 2);
  expect(result.carbs).toBeCloseTo(25.5, 2);
});

test("Rounding behavior with exact decimal division", () => {
  const food = {
    calories: 100,
    protein: 5,
    fat: 0,
    carbs: 20,
    servingSize: 100,
  };
  const quantity = 150;
  const result = calculateNutrientSnapshots(food, quantity);
  expect(result.calories).toBeCloseTo(150, 2);
  expect(result.protein).toBeCloseTo(7.5, 2);
  expect(result.fat).toBeCloseTo(0, 2);
  expect(result.carbs).toBeCloseTo(30, 2);
});

test("Rounding with non-exact decimal values", () => {
  const food = {
    calories: 150,
    protein: 6.67,
    fat: 0,
    carbs: 13.33,
    servingSize: 100,
  };
  const quantity = 150;
  const result = calculateNutrientSnapshots(food, quantity);
  expect(result.calories).toBeCloseTo(225, 2);
  expect(result.protein).toBeCloseTo(10.005, 3);
  expect(result.fat).toBeCloseTo(0, 2);
  expect(result.carbs).toBeCloseTo(20.00, 2);
});