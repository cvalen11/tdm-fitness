/**
 * Open Food Facts utility functions
 * These functions handle API calls to Open Food Facts and parsing of responses
 * They don't require database access
 */

/**
 * Helper to fetch from Open Food Facts
 * Note: Open Food Facts uses a specific structure.
 * We map their results to our internal format.
 */
export async function fetchOpenFoodFacts(barcode: string): Promise<{ error: string } | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout

  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`, {
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    // Handle 404 - product not found in Open Food Facts
    if (response.status === 404) {
      return { error: "not_found" };
    }

    // Handle server errors (5xx)
    if (response.status >= 500) {
      return { error: "service_unavailable" };
    }

    // Handle client errors (4xx) other than 404
    if (response.status >= 400 && response.status < 500) {
      return { error: "malformed_response" };
    }

    if (!response.ok) {
      return { error: "service_unavailable" };
    }

    // Parse JSON response
    let data;
    try {
      data = await response.json();
    } catch (parseError) {
      console.error("Open Food Facts JSON parse error:", parseError);
      return { error: "malformed_response" };
    }

    // Validate response structure
    if (!data.ok || !data.product || typeof data.product !== 'object') {
      return { error: "malformed_response" };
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
    } as { error: string; name: string; source: "open_food_facts"; barcode: string; baseUnit: string; servingSize: number; servingDescription: string; calories: number | null; protein: number | null; carbs: number | null; fat: number | null } | null;
  } catch (err) {
    clearTimeout(timeoutId);

    // Handle timeout
    if (err instanceof Error && err.name === 'AbortError') {
      console.error("Open Food Facts timeout:", err);
      return { error: "timeout" };
    }

    // Handle other errors
    console.error("Open Food Facts fetch error:", err);
    return { error: "service_unavailable" };
  }
}

/**
 * Parse a nutrient value from Open Food Facts.
 * Returns null for missing or invalid values.
 */
export function parseNutrientValue(value: string | number | undefined): number | null {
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
export function nutrient_to_kcal(kj: string | number | undefined): number | null {
  const parsed = parseNutrientValue(kj);
  return parsed !== null ? parsed / 4.184 : null;
}