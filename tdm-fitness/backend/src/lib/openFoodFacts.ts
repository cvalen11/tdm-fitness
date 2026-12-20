// Open Food Facts client (https://world.openfoodfacts.org), called from the
// server - never the phone. Converts OFF products into a FoodDraft: an
// unsaved food the user reviews and edits before it's stored locally.
//
// OFF asks API clients to send an identifying User-Agent. It deliberately
// carries no personal details.
import { round, type Facts } from "./nutrition.js";

const USER_AGENT = "TDMFitness/0.1 (self-hosted personal app)";
const PRODUCT_URL = "https://world.openfoodfacts.org/api/v2/product";
const SEARCH_URL = "https://search.openfoodfacts.org/search";
const FIELDS =
  "code,product_name,product_name_en,brands,serving_size,serving_quantity,serving_quantity_unit,nutriments";
const TIMEOUT_MS = 10_000;

/** An unsaved food, shaped like the foods table (facts per serving). */
export type FoodDraft = Facts & {
  name: string;
  brand: string | null;
  barcode: string | null;
  source: "open_food_facts";
  servingLabel: string;
  servingGrams: number | null;
  /** True when OFF had no calories - the user must fill facts in. */
  incomplete: boolean;
};

export class OffUnavailableError extends Error {}

type OffProduct = {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string | string[];
  serving_size?: string;
  serving_quantity?: number | string | null;
  serving_quantity_unit?: string | null;
  nutriments?: Record<string, number | string | undefined>;
};

async function offFetch(url: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new OffUnavailableError("Open Food Facts didn't respond. Try again in a moment.");
  }
  if (res.status === 404) return null;
  if (res.status === 429) {
    throw new OffUnavailableError("Too many online lookups - wait a minute and try again.");
  }
  if (!res.ok) throw new OffUnavailableError(`Open Food Facts returned an error (${res.status}).`);
  try {
    return await res.json();
  } catch {
    throw new OffUnavailableError("Open Food Facts sent an unreadable response.");
  }
}

function numberOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Search-a-licious returns brands as ["xx:chobani"]; v2 returns "A, B". */
function cleanBrand(brands: OffProduct["brands"]): string | null {
  const first = Array.isArray(brands) ? brands[0] : brands?.split(",")[0];
  if (!first) return null;
  const name = first.replace(/^[a-z]{2}:/, "").trim();
  if (!name) return null;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Per-100g value for a nutrient, falling back to kJ for energy. */
function per100g(n: OffProduct["nutriments"], key: string): number | null {
  if (!n) return null;
  const v = numberOrNull(n[`${key}_100g`]);
  if (v !== null) return v;
  if (key === "energy-kcal") {
    const kj = numberOrNull(n["energy-kj_100g"]) ?? numberOrNull(n["energy_100g"]);
    return kj === null ? null : kj / 4.184;
  }
  return null;
}

function perServingRaw(n: OffProduct["nutriments"], key: string): number | null {
  return n ? numberOrNull(n[`${key}_serving`]) : null;
}

export function draftFromProduct(p: OffProduct): FoodDraft {
  const n = p.nutriments;
  const grams = numberOrNull(p.serving_quantity);
  const hasServing = grams !== null && grams > 0;

  // Prefer per-100g values scaled to the label serving (consistent units);
  // fall back to OFF's own per-serving values. Without a serving weight,
  // the "serving" is 100 g.
  const factor = hasServing ? grams / 100 : 1;
  const value = (key: string): number | null => {
    const base = per100g(n, key);
    if (base !== null) return round(base * factor);
    const serving = hasServing ? perServingRaw(n, key) : null;
    return serving === null ? null : round(serving);
  };

  const calories = value("energy-kcal");
  const unit = p.serving_quantity_unit && p.serving_quantity_unit !== "g" ? p.serving_quantity_unit : "g";

  return {
    name: (p.product_name_en || p.product_name || "").trim() || "Unnamed product",
    brand: cleanBrand(p.brands),
    barcode: p.code?.trim() || null,
    source: "open_food_facts",
    servingLabel: hasServing
      ? (p.serving_size?.trim() || `${grams} ${unit}`).slice(0, 100)
      : "100 g",
    servingGrams: hasServing ? round(grams, 2) : 100,
    calories: calories ?? 0,
    protein: value("proteins") ?? 0,
    carbs: value("carbohydrates") ?? 0,
    fat: value("fat") ?? 0,
    fiber: value("fiber"),
    sugar: value("sugars"),
    incomplete: calories === null,
  };
}

/** Look up one product by barcode. null = not in Open Food Facts. */
export async function lookupBarcode(barcode: string): Promise<FoodDraft | null> {
  const data = (await offFetch(`${PRODUCT_URL}/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`)) as
    | { status?: number; product?: OffProduct }
    | null;
  if (!data || data.status !== 1 || !data.product) return null;
  const draft = draftFromProduct(data.product);
  draft.barcode = draft.barcode ?? barcode;
  return draft;
}

/** Search products by name. Results without a name or calories are dropped. */
export async function searchProducts(query: string, limit = 20): Promise<FoodDraft[]> {
  const params = new URLSearchParams({
    q: query,
    page_size: String(limit),
    langs: "en",
    fields: FIELDS,
  });
  const data = (await offFetch(`${SEARCH_URL}?${params}`)) as { hits?: OffProduct[] } | null;
  return (data?.hits ?? [])
    .filter((p) => (p.product_name_en || p.product_name)?.trim())
    .map(draftFromProduct)
    .filter((d) => !d.incomplete);
}
