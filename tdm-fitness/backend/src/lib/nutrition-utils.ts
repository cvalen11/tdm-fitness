/**
 * Nutrition calculation utilities - standalone for testing.
 * This file contains pure functions that don't require database access.
 */

/**
 * Calculate nutrient snapshots based on food's serving size and consumed quantity.
 * Formula: (food_value / servingSize) * quantity
 * This correctly scales nutrition values based on the food's defined nutritional basis.
 */
export function calculateNutrientSnapshots(
  food: { calories: number; protein: number; fat: number; carbs: number; servingSize: number },
  quantity: number
): { calories: number; protein: number; fat: number; carbs: number } {
  const factor = quantity / food.servingSize;
  return {
    calories: food.calories * factor,
    protein: food.protein * factor,
    fat: food.fat * factor,
    carbs: food.carbs * factor,
  };
}