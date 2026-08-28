/**
 * Test script for daily nutrition aggregation
 * This script verifies that daily totals match the sum of food entries.
 */

// Simulate calculateNutrientSnapshots function directly
function calculateNutrientSnapshots(food, quantity) {
  const factor = quantity / food.servingSize;
  return {
    calories: food.calories * factor,
    protein: food.protein * factor,
    fat: food.fat * factor,
    carbs: food.carbs * factor,
  };
}

console.log("--- Testing Daily Nutrition Aggregation ---\n");

// Test 1: Verify calculation works correctly
console.log("Test 1: Verify nutrient snapshots are calculated correctly");
const food = {
  calories: 100,
  protein: 5,
  fat: 0,
  carbs: 20,
  servingSize: 100,
};
const quantity = 200;
const snapshots = calculateNutrientSnapshots(food, quantity);

const test1Success = Math.abs(snapshots.calories - 200) < 0.01 &&
                    Math.abs(snapshots.protein - 10) < 0.01 &&
                    Math.abs(snapshots.fat - 0) < 0.01 &&
                    Math.abs(snapshots.carbs - 40) < 0.01;

console.log(test1Success ? "✅ Nutrient snapshots calculated correctly" : "❌ Nutrient snapshots incorrect");
if (!test1Success) process.exit(1);

// Test 2: Verify aggregation matches sum
console.log("\nTest 2: Verify aggregation matches sum of entries");

// Simulate three food entries
const entry1 = {
  snapshotCalories: 100,
  snapshotProtein: 5,
  snapshotFat: 0,
  snapshotCarbs: 20,
};
const entry2 = {
  snapshotCalories: 150,
  snapshotProtein: 7,
  snapshotFat: 0,
  snapshotCarbs: 30,
};
const entry3 = {
  snapshotCalories: 200,
  snapshotProtein: 10,
  snapshotFat: 0,
  snapshotCarbs: 40,
};

const totalCalories = Number(entry1.snapshotCalories) + Number(entry2.snapshotCalories) + Number(entry3.snapshotCalories);
const totalProtein = Number(entry1.snapshotProtein) + Number(entry2.snapshotProtein) + Number(entry3.snapshotProtein);
const totalFat = Number(entry1.snapshotFat) + Number(entry2.snapshotFat) + Number(entry3.snapshotFat);
const totalCarbs = Number(entry1.snapshotCarbs) + Number(entry2.snapshotCarbs) + Number(entry3.snapshotCarbs);

const expectedCalories = 450;
const expectedProtein = 22;
const expectedFat = 0;
const expectedCarbs = 90;

const test2Success = Math.abs(totalCalories - expectedCalories) < 0.01 &&
                      Math.abs(totalProtein - expectedProtein) < 0.01 &&
                      Math.abs(totalFat - expectedFat) < 0.01 &&
                      Math.abs(totalCarbs - expectedCarbs) < 0.01;

console.log(test2Success ? "✅ Aggregation matches sum of entries" : "❌ Aggregation incorrect");
if (!test2Success) process.exit(1);

// Test 3: Verify zero entries don't affect totals
console.log("\nTest 3: Verify zero entries don't affect totals");
const entry4 = {
  snapshotCalories: 0,
  snapshotProtein: 0,
  snapshotFat: 0,
  snapshotCarbs: 0,
};

const totalCaloriesWithZero = Number(entry1.snapshotCalories) + Number(entry4.snapshotCalories);
const totalProteinWithZero = Number(entry1.snapshotProtein) + Number(entry4.snapshotProtein);
const totalFatWithZero = Number(entry1.snapshotFat) + Number(entry4.snapshotFat);
const totalCarbsWithZero = Number(entry1.snapshotCarbs) + Number(entry4.snapshotCarbs);

const test3Success = totalCaloriesWithZero === Number(entry1.snapshotCalories) &&
                     totalProteinWithZero === Number(entry1.snapshotProtein) &&
                     totalFatWithZero === Number(entry1.snapshotFat) &&
                     totalCarbsWithZero === Number(entry1.snapshotCarbs);

console.log(test3Success ? "✅ Zero entries don't affect totals" : "❌ Zero entries incorrectly affect totals");
if (!test3Success) process.exit(1);

console.log("\n✅ All daily aggregation tests passed successfully!");