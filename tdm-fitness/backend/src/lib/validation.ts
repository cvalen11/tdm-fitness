import { z } from "zod";

/**
 * Validates the base unit for a food.
 * Must be 'g' or 'ml'.
 */
export const baseUnitSchema = z.enum(["g", "ml"]);

/**
 * Validates the core food information.
 */
export const foodSchema = z.object({
  name: z.string().min(1, "Name is required"),
  source: z.enum(["custom", "open_food_facts"]).default("custom"),
  barcode: z.string().optional(),
  baseUnit: baseUnitSchema,
  servingSize: z.number().positive("Serving size must be greater than 0").finite(true),
  servingDescription: z.string().optional(),
  // Nutrition per 100 units of base_unit (g or ml)
  calories: z.number().finite(true).min(0).default(0),
  protein: z.number().finite(true).min(0).default(0),
  fat: z.number().finite(true).min(0).default(0),
  carbs: z.number().finite(true).min(0).default(0),
});

/**
 * Validates the input for a new food entry.
 */
export const foodEntrySchema = z.object({
  foodId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  unit: z.string().min(1, "Unit is required"), // e.g., "piece", "gram", "serving"
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack", "other"]).default("other"),
  notes: z.string().optional().nullable(),
});

/**
 * Schema for the nutrition goal configuration.
 */
export const goalsSchema = z.object({
  calories: z.coerce.number().positive(),
  protein: z.coerce.number().positive(),
  fat: z.coerce.number().positive(),
  carbs: z.coerce.number().positive(),
});

export type Food = z.infer<typeof foodSchema>;
export type FoodEntry = z.infer<typeof foodEntrySchema>;
export type NutritionGoals = z.infer<typeof goalsSchema>;
