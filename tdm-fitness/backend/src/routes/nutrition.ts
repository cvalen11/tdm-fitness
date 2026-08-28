import { Router } from "express";
import { db } from "../db/client.js";
import { foods, foodEntries, goals } from "../db/schema.js";
import { foodSchema, foodEntrySchema, goalsSchema } from "../lib/validation.js";
import { calculateNutrientSnapshots } from "../lib/nutrition-utils.js";
import { z, ZodError } from "zod";
import { eq, ilike } from "drizzle-orm";

// Re-export for tests and external use
export { z, ZodError as ZodErrorType, calculateNutrientSnapshots };

// Export utility functions for testing
export { fetchOpenFoodFacts, nutrient_to_kcal, parseNutrientValue };

export const nutritionRouter = Router();

/**
 * Helper to fetch from Open Food Facts
 * Note: Open Food Facts uses a specific structure.
 * We map their results to our internal format.
 */
async function fetchOpenFoodFacts(barcode: string): Promise<{ error: string; name: string; source: "open_food_facts"; barcode: string; baseUnit: string; servingSize: number; servingDescription: string; calories: number | null; protein: number | null; carbs: number | null; fat: number | null } | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout

  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`, {
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    // Handle 404 - product not found in Open Food Facts
    if (response.status === 404) {
      return { error: "not_found", name: "", source: "open_food_facts", barcode, baseUnit: "g", servingSize: 100, servingDescription: "", calories: null, protein: null, carbs: null, fat: null };
    }

    // Handle server errors (5xx)
    if (response.status >= 500) {
      return { error: "service_unavailable", name: "", source: "open_food_facts", barcode, baseUnit: "g", servingSize: 100, servingDescription: "", calories: null, protein: null, carbs: null, fat: null };
    }

    // Handle client errors (4xx) other than 404
    if (response.status >= 400 && response.status < 500) {
      return { error: "malformed_response", name: "", source: "open_food_facts", barcode, baseUnit: "g", servingSize: 100, servingDescription: "", calories: null, protein: null, carbs: null, fat: null };
    }

    if (!response.ok) {
      return { error: "service_unavailable", name: "", source: "open_food_facts", barcode, baseUnit: "g", servingSize: 100, servingDescription: "", calories: null, protein: null, carbs: null, fat: null };
    }

    // Parse JSON response
    let data;
    try {
      data = await response.json();
    } catch (parseError) {
      console.error("Open Food Facts JSON parse error:", parseError);
      return { error: "malformed_response", name: "", source: "open_food_facts", barcode, baseUnit: "g", servingSize: 100, servingDescription: "", calories: null, protein: null, carbs: null, fat: null };
    }

    // Validate response structure
    if (!data.ok || !data.product || typeof data.product !== 'object') {
      return { error: "malformed_response", name: "", source: "open_food_facts", barcode, baseUnit: "g", servingSize: 100, servingDescription: "", calories: null, protein: null, carbs: null, fat: null };
    }

    const product = data.product;
    const nutrients = product.nutriments || {};

    // Validate product name exists
    if (!product.product_name || typeof product.product_name !== 'string' || product.product_name.trim() === '') {
      return null;
    }

    // Parse and validate serving information
    const servingSize = Number(product.serving_size);
    if (isNaN(servingSize) || servingSize <= 0) {
      return null;
    }

    // Parse nutritional values - convert to numbers and validate they are valid numbers
    const calories = nutrient_to_kcal(nutrients.energy_100g_kj);
    const protein = parseNutrientValue(nutrients.protein_100g);
    const carbs = parseNutrientValue(nutrients.carbohydrates_100g);
    const fat = parseNutrientValue(nutrients.fat_100g);

    // Only return the food if we have valid data
    // Missing nutritional values must be null (unavailable), not 0
    return {
      error: "" as const,
      name: product.product_name.trim(),
      source: "open_food_facts" as const,
      barcode: barcode,
      baseUnit: "g",
      servingSize: servingSize,
      servingDescription: `${servingSize}g`,
      calories: calories,
      protein: protein,
      carbs: carbs,
      fat: fat,
    };
  } catch (err) {
    clearTimeout(timeoutId);

    // Handle timeout
    if (err instanceof Error && err.name === 'AbortError') {
      console.error("Open Food Facts timeout:", err);
      return { error: "timeout", name: "", source: "open_food_facts", barcode, baseUnit: "g", servingSize: 100, servingDescription: "", calories: null, protein: null, carbs: null, fat: null };
    }

    // Handle other errors
    console.error("Open Food Facts fetch error:", err);
    return { error: "service_unavailable", name: "", source: "open_food_facts", barcode, baseUnit: "g", servingSize: 100, servingDescription: "", calories: null, protein: null, carbs: null, fat: null };
  }
}

/**
 * Parse a nutrient value from Open Food Facts.
 * Returns null for missing or invalid values.
 */
function parseNutrientValue(value: string | number | undefined): number | null {
  if (value === undefined || value === null) {
    return null;
  }

  const numValue = Number(value);
  if (isNaN(numValue)) {
    return null;
  }

  return numValue;
}

/**
 * Convert kJ to kcal (divide by 4.184).
 * Returns null for missing or invalid values.
 */
function nutrient_to_kcal(kj: string | number | undefined): number | null {
  const parsed = parseNutrientValue(kj);
  return parsed !== null ? parsed / 4.184 : null;
}

/**
 * GET /api/nutrition/foods/:id
 * Retrieve a single food by ID.
 */
nutritionRouter.get("/foods/:id", async (req, res) => {
  try {
    const foodId = parseInt(req.params.id, 10);

    // Validate ID is a positive integer
    if (isNaN(foodId) || foodId <= 0) {
      return res.status(400).json({ error: "Invalid food ID" });
    }

    const food = await db.query.foods.findFirst({
      where: (foods, { eq }) => eq(foods.id, foodId),
    });

    if (!food) {
      return res.status(404).json({ error: "Food not found" });
    }

    res.json(food);
  } catch (err) {
    console.error("Failed to fetch food:", err);
    res.status(500).json({ error: "Failed to fetch food" });
  }
});

/**
 * GET /api/nutrition/foods
 * List all foods in the local library.
 */
nutritionRouter.get("/foods", async (req, res) => {
  try {
    const allFoods = await db.select().from(foods);
    res.json(allFoods);
  } catch (err) {
    console.error("Failed to fetch foods:", err);
    res.status(500).json({ error: "Failed to fetch food library" });
  }
});

/**
 * POST /api/nutrition/foods
 * Create a new food in the library.
 */
nutritionRouter.post("/foods", async (req, res) => {
  try {
    const parsedData = foodSchema.parse(req.body);
    // Convert numeric values to strings for database
    const newFood = await db.insert(foods).values({
      name: parsedData.name,
      source: parsedData.source as "custom" | "open_food_facts",
      barcode: parsedData.barcode,
      baseUnit: parsedData.baseUnit,
      servingSize: String(parsedData.servingSize),
      servingDescription: parsedData.servingDescription,
      calories: String(parsedData.calories),
      protein: String(parsedData.protein),
      fat: String(parsedData.fat),
      carbs: String(parsedData.carbs),
    }).returning();
    res.json(newFood[0]);
  } catch (err) {
    // Handle Zod validation errors
    if (err instanceof ZodError) {
      console.error("Validation error creating food:", err);
      return res.status(400).json({ error: "Invalid food data", details: err.issues });
    }
    console.error("Failed to create food:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /api/nutrition/barcode/:barcode
 * Check local DB first, then Open Food Facts.
 */
nutritionRouter.get("/barcode/:barcode", async (req, res) => {
  const { barcode } = req.params;

  try {
    // Validate barcode format
    if (!barcode || typeof barcode !== 'string' || barcode.trim() === '') {
      return res.status(400).json({ error: "Invalid barcode: barcode must be a non-empty string" });
    }

    // Check barcode length (Open Food Facts expects reasonable length)
    if (barcode.length > 50) {
      return res.status(400).json({ error: "Invalid barcode: barcode too long" });
    }

    // Validate barcode contains only valid characters (numbers and letters)
    const barcodeRegex = /^[a-zA-Z0-9-]+$/;
    if (!barcodeRegex.test(barcode)) {
      return res.status(400).json({ error: "Invalid barcode: barcode contains invalid characters" });
    }

    // 1. Check Local DB
    const localFood = await db.query.foods.findFirst({
      where: (foods, { ilike: ilike }) => ilike(foods.barcode, barcode),
    });

    if (localFood) {
      return res.json({ source: "local", data: localFood });
    }

    // 2. Check Open Food Facts
    const offFood = await fetchOpenFoodFacts(barcode);

    // Check if fetch returned an error object
    if (offFood && typeof offFood === 'object' && 'error' in offFood) {
      switch (offFood.error) {
        case 'not_found':
          return res.status(404).json({ error: "Product not found in Open Food Facts" });
        case 'timeout':
          return res.status(503).json({ error: "Open Food Facts request timed out" });
        case 'malformed_response':
          return res.status(503).json({ error: "Invalid response from Open Food Facts" });
        case 'service_unavailable':
          return res.status(503).json({ error: "Open Food Facts service is currently unavailable" });
      }
    }

    // Auto-persist Open Food Facts product to database
    if (offFood && typeof offFood === 'object') {
      try {
        const persistedFood = await db.insert(foods).values({
          name: (offFood as any).name,
          source: (offFood as any).source,
          barcode: (offFood as any).barcode,
          baseUnit: (offFood as any).baseUnit,
          servingSize: String((offFood as any).servingSize),
          servingDescription: (offFood as any).servingDescription,
          calories: String((offFood as any).calories),
          protein: String((offFood as any).protein),
          fat: String((offFood as any).fat),
          carbs: String((offFood as any).carbs),
        }).returning();

        return res.json({ source: "open_food_facts", data: persistedFood[0] });
      } catch (persistErr) {
        console.error("Failed to persist Open Food Facts food:", persistErr);
        // Don't fail the response if persistence fails
        return res.json({ source: "open_food_facts", data: offFood, persisted: false });
      }
    }

    // Fallback for local DB only
    res.status(404).json({ message: "Food not found in local database or online" });
  } catch (err) {
    console.error("Barcode lookup error:", err);
    res.status(500).json({ error: "Error during barcode lookup" });
  }

});

/**
 * GET /api/nutrition/entries
 * List all food entries.
 */
nutritionRouter.get("/entries", async (req, res) => {
  try {
    const entries = await db.select().from(foodEntries);
    res.json(entries);
  } catch (err) {
    console.error("Failed to fetch food entries:", err);
    res.status(500).json({ error: "Failed to fetch food entries" });
  }
});

/**
 * GET /api/nutrition/goals
 * Retrieve nutrition goals.
 */
nutritionRouter.get("/goals", async (_req, res) => {
  try {
    const goal = await db.query.goals.findFirst({
      where: (goals, { eq }) => eq(goals.id, 1),
    });

    // If no goal exists, return default goals
    const goals = goal || {
      id: 1,
      calories: 2000,
      protein: 150,
      fat: 65,
      carbs: 250,
    };

    res.json(goals);
  } catch (err) {
    console.error("Failed to fetch goals:", err);
    res.status(500).json({ error: "Failed to fetch goals" });
  }
});

/**
 * GET /api/nutrition/daily/:date
 * Retrieve daily nutrition totals and progress against goals.
 */
nutritionRouter.get("/daily/:date", async (req, res) => {
  try {
    const { date } = req.params;

    // Validate date format (YYYY-MM-DD)
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: "Invalid date format. Use YYYY-MM-DD." });
    }

    // Parse the date and normalize to midnight local time
    const dateObj = new Date(date);
    const dateStr = dateObj.toISOString().split('T')[0];
    const dateNormalized = new Date(date);
    dateNormalized.setHours(0, 0, 0, 0);

    // Verify the parsed date is valid
    if (isNaN(dateNormalized.getTime())) {
      return res.status(400).json({ error: "Invalid date. Could not parse correctly." });
    }

    // Get all food entries for this date (using date normalization for comparison)
    const entries = await db.query.foodEntries.findMany({
      where: eq(foodEntries.timestamp, dateNormalized),
    });

    // Calculate totals from entries
    const totals = entries.reduce(
      (acc, entry) => ({
        calories: acc.calories + (Number(entry.snapshotCalories) || 0),
        protein: acc.protein + (Number(entry.snapshotProtein) || 0),
        fat: acc.fat + (Number(entry.snapshotFat) || 0),
        carbs: acc.carbs + (Number(entry.snapshotCarbs) || 0),
      }),
      { calories: 0, protein: 0, fat: 0, carbs: 0 }
    );

    // Get nutrition goals
    const goal = await db.query.goals.findFirst({
      where: (goals, { eq }) => eq(goals.id, 1),
    });

    // If no goal exists, use defaults
    const goals = goal || {
      id: 1,
      calories: 2000,
      protein: 150,
      fat: 65,
      carbs: 250,
    };

    // Calculate progress and remaining values
    const progress = {
      calories: {
        consumed: totals.calories,
        goal: Number(goals.calories),
        remaining: Number(goals.calories) - totals.calories,
      },
      protein: {
        consumed: totals.protein,
        goal: Number(goals.protein),
        remaining: Number(goals.protein) - totals.protein,
      },
      fat: {
        consumed: totals.fat,
        goal: Number(goals.fat),
        remaining: Number(goals.fat) - totals.fat,
      },
      carbs: {
        consumed: totals.carbs,
        goal: Number(goals.carbs),
        remaining: Number(goals.carbs) - totals.carbs,
      },
    };

    res.json({
      date: dateStr,
      totals,
      goals,
      progress,
      entryCount: entries.length,
    });
  } catch (err) {
    console.error("Failed to fetch daily nutrition:", err);
    res.status(500).json({ error: "Failed to fetch daily nutrition" });
  }
});

/**
 * POST /api/nutrition/entries
 * Create a new food entry for a specific meal.
 */
nutritionRouter.post("/entries", async (req, res) => {
  try {
    const parsedData = foodEntrySchema.parse(req.body);

    // Query the food to get its nutrition data
    const food = await db.query.foods.findFirst({
      where: (foods, { eq }) => eq(foods.id, parsedData.foodId),
    });

    if (!food) {
      return res.status(404).json({ error: "Food not found" });
    }

    // Check for duplicate entry before inserting
    const existingEntry = await db.query.foodEntries.findFirst({
      where: (foodEntries, { and, eq }) =>
        and(
          eq(foodEntries.foodId, parsedData.foodId),
          eq(foodEntries.quantity, String(parsedData.quantity)),
          eq(foodEntries.unit, parsedData.unit),
          eq(foodEntries.mealType, parsedData.mealType),
        ),
    });

    // If duplicate exists, return error
    if (existingEntry) {
      return res.status(400).json({ error: "Duplicate food entry already exists" });
    }

    // Calculate nutrient snapshots based on quantity and serving size
    // Convert database numeric values (stored as strings) to numbers
    const foodWithNumbers = {
      ...food,
      calories: Number(food.calories),
      protein: Number(food.protein),
      fat: Number(food.fat),
      carbs: Number(food.carbs),
      servingSize: Number(food.servingSize),
    };
    const snapshots = calculateNutrientSnapshots(foodWithNumbers, parsedData.quantity);

    // Insert the entry with calculated snapshots
    // Convert numeric values to strings for database
    const newEntry = await db.insert(foodEntries).values({
      foodId: parsedData.foodId,
      quantity: String(parsedData.quantity),
      unit: parsedData.unit,
      mealType: parsedData.mealType,
      notes: parsedData.notes,
      snapshotCalories: String(snapshots.calories),
      snapshotProtein: String(snapshots.protein),
      snapshotFat: String(snapshots.fat),
      snapshotCarbs: String(snapshots.carbs),
      timestamp: new Date(),
    }).returning();

    res.json(newEntry[0]);
  } catch (err) {
    // Handle Zod validation errors
    if (err instanceof ZodError) {
      console.error("Validation error creating food entry:", err);
      return res.status(400).json({ error: "Invalid food entry data", details: err.issues });
    }
    // Handle specific error: food not found
    if (err instanceof Error && err.message.includes("not found")) {
      res.status(404).json({ error: "Food not found" });
    } else {
      console.error("Failed to create food entry:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

