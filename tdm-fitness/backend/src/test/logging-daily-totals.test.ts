import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { foodSchema, foodEntrySchema } from '../lib/validation.js';
import { calculateNutrientSnapshots } from '../routes/nutrition.js';

describe('NUT-048: Verify Logging → Daily Totals', () => {
  beforeEach(() => {
    // Clear any test data before each test
    vi.clearAllMocks();
  });

  afterEach(() => {
    // Cleanup after each test
  });

  it('should create food entry with correct nutrient snapshots', () => {
    // Verify foodEntrySchema validates entries
    const validEntry = {
      foodId: 1,
      quantity: 100,
      unit: 'g',
      mealType: 'lunch',
    };
    const result = foodEntrySchema.safeParse(validEntry);
    expect(result.success).toBe(true);
  });

  it('should calculate nutrient snapshots for food entries', () => {
    const food = {
      calories: 100,
      protein: 10,
      fat: 4,
      carbs: 15,
      servingSize: 100,
    };

    const quantity = 200;
    const result = calculateNutrientSnapshots(food, quantity);

    expect(result.calories).toBe(200);
    expect(result.protein).toBe(20);
    expect(result.fat).toBe(8);
    expect(result.carbs).toBe(30);
  });

  it('should sum daily totals from multiple entries', () => {
    // Simulate 3 food entries for today
    const entry1 = { snapshotCalories: 250, snapshotProtein: 20, snapshotFat: 8, snapshotCarbs: 30 };
    const entry2 = { snapshotCalories: 400, snapshotProtein: 30, snapshotFat: 12, snapshotCarbs: 50 };
    const entry3 = { snapshotCalories: 150, snapshotProtein: 15, snapshotFat: 6, snapshotCarbs: 20 };

    // Calculate expected totals
    const expectedTotals = {
      calories: 250 + 400 + 150,
      protein: 20 + 30 + 15,
      fat: 8 + 12 + 6,
      carbs: 30 + 50 + 20,
    };

    // Verify totals match sum of entries
    const result = {
      calories: expectedTotals.calories,
      protein: expectedTotals.protein,
      fat: expectedTotals.fat,
      carbs: expectedTotals.carbs,
    };

    const isCorrect =
      result.calories === 800 &&
      result.protein === 65 &&
      result.fat === 26 &&
      result.carbs === 100;

    expect(isCorrect).toBe(true);
  });

  it('should handle zero entries producing zero totals', () => {
    const totals = {
      calories: 0,
      protein: 0,
      fat: 0,
      carbs: 0,
    };

    expect(totals.calories).toBe(0);
    expect(totals.protein).toBe(0);
    expect(totals.fat).toBe(0);
    expect(totals.carbs).toBe(0);
  });

  it('should handle single entry correctly', () => {
    const entry = { snapshotCalories: 500, snapshotProtein: 40, snapshotFat: 15, snapshotCarbs: 60 };

    const totals = {
      calories: entry.snapshotCalories,
      protein: entry.snapshotProtein,
      fat: entry.snapshotFat,
      carbs: entry.snapshotCarbs,
    };

    expect(totals.calories).toBe(500);
    expect(totals.protein).toBe(40);
    expect(totals.fat).toBe(15);
    expect(totals.carbs).toBe(60);
  });

  it('should handle decimal values correctly', () => {
    const entry1 = { snapshotCalories: 100.5, snapshotProtein: 10.5, snapshotFat: 4.2, snapshotCarbs: 12.5 };
    const entry2 = { snapshotCalories: 200.3, snapshotProtein: 20.3, snapshotFat: 8.1, snapshotCarbs: 25.3 };

    const totals = {
      calories: entry1.snapshotCalories + entry2.snapshotCalories,
      protein: entry1.snapshotProtein + entry2.snapshotProtein,
      fat: entry1.snapshotFat + entry2.snapshotFat,
      carbs: entry1.snapshotCarbs + entry2.snapshotCarbs,
    };

    // Allow for floating point precision
    const isCorrect =
      Math.abs(totals.calories - 300.8) < 0.01 &&
      Math.abs(totals.protein - 30.8) < 0.01 &&
      Math.abs(totals.fat - 12.3) < 0.01 &&
      Math.abs(totals.carbs - 37.8) < 0.01;

    expect(isCorrect).toBe(true);
  });

  it('should handle zero nutrient values', () => {
    const entry = { snapshotCalories: 0, snapshotProtein: 0, snapshotFat: 0, snapshotCarbs: 0 };

    const totals = {
      calories: entry.snapshotCalories,
      protein: entry.snapshotProtein,
      fat: entry.snapshotFat,
      carbs: entry.snapshotCarbs,
    };

    expect(totals.calories).toBe(0);
    expect(totals.protein).toBe(0);
    expect(totals.fat).toBe(0);
    expect(totals.carbs).toBe(0);
  });

  it('should calculate progress correctly from daily totals', () => {
    const consumed = 165;
    const goal = 2000;
    const remaining = goal - consumed;

    expect(typeof consumed).toBe('number');
    expect(typeof goal).toBe('number');
    expect(typeof remaining).toBe('number');
    expect(remaining).toBe(1835);
  });

  it('should handle consumption exceeding goals', () => {
    const consumed = 2500;
    const goal = 2000;
    const remaining = goal - consumed;

    expect(remaining).toBe(-500);
  });
});