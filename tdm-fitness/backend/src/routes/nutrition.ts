import { Router } = require("express");
import { db } from "../db/client.js";
import { foods, foodEntries, goals } from "../db/schema.js";
import { foodSchema, foodEntrySchema, goalsSchema } = require("../lib/validation.js");
import { z } from "zod";

const nutritionRouter = Router();

/**
 * Helper to fetch from Open Food Facts
 * Note: Open Food Facts uses a specific structure.
 * We map their results to our internal format.
 */
async function fetchOpenFoodFacts(barcode: string) {
  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`);

    if (response.status === 404) {
      return { error: "not_found" };
    }

    if (!response.ok) {
      return { error: "service_unavailable" };
    }

    const data = await response.json();
    if (!data.ok || !data.product) {
      return null;
    }

    const product = data.product;
    const nutrients = product.nutriments || {};

    return {
      name: product.product_name || "Unknown Product",
      source: "open_food_facts" as const,
      barcode: barcode,
      baseUnit: "g",
      servingSize: 100,
      servingDescription: "100g",
      calories: nutrient_to_kcal(nutrients.energy_100g_kj),
      protein: Number(nutrients.protein_100g) || 0,
      fat: Number(nutrients.fat_100g) || 0,
      carbs: Number(nutrients.carbohydrates_100g) || 0,
    };
  } catch (err) {
    console.error("Open Food Facts fetch error:", err);
    return { error: "service_unavailable" };
  }
}

function nutrient_to_kcal(kj: string | number | undefined): number {
  if (!kj) return 0;
  return Number(kj) / 4.184;
}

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
    const { data } = foodSchema.parse(req.body);
    const newFood = await db.insert(foods).values(data).returning();
    res.json(newFood[0]);
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors });
    } else {
      console.error("Failed to create food:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

/**
 * GET /api/nutrition/barcode/:barcode
 * Check local DB first, then Open Food Facts.
 */
nutritionRouter.get("/barcode/:barcode", async (req, res) => {
  const { barcode } = req.params;

  try {
    // 1. Check Local DB
    const localFood = await db.query.foods().findFirst({
      where: (foods, { ilike: ilike }) => ilike(foods.barcode, barcode),
    });

    if (localFood) {
      return res.json({ source: "local", data: localFood });
    }

    // 2. Check Open Food Facts
    const offFood = await fetchOpenFoodFacts(barcode);

    if (offFood && !offFood.error) {
      return res.json({ source: "open_food_facts", data: offFood });
    }

    if (offFood && offFood.error === 'service_unavailable') {
      return res.status(503).json({ error: "Open Food Facts service is currently unavailable" });
    }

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
 * POST /api/nutrition/entries
 * Create a new food entry for a specific meal.
 */
nutritionRouter.post("/entries", async (req, res) => {
  try {
    const { data } = foodEntrySchema.parse(req.body);
    const newEntry = await db.insert(foodEntries).values(data).returning();
    res.json(newEntry[0]);
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: err.errors });
    } else {
      console.error("Failed to create food entry:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

export const nutritionRouter = nutritionRouter;
