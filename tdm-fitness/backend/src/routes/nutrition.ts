import { Router, type Response } from "express";
import { and, asc, desc, eq, gte, ilike, inArray, isNotNull, lt, lte, or, sql } from "drizzle-orm";
import { db } from "../db/client.js";
import {
  foods,
  foodEntries,
  nutritionGoals,
  photoUsage,
  savedMeals,
  savedMealItems,
  weightEntries,
} from "../db/schema.js";
import {
  MEALS,
  type Meal,
  type AmountUnit,
  type Facts,
  factsFromRow,
  factsToRow,
  round,
  scaleFacts,
  servingsFor,
  sumFacts,
} from "../lib/nutrition.js";
import { addDays } from "../lib/analytics.js";
import { isIsoDate, isUniqueViolation, requireIntParams } from "../lib/validate.js";
import { lookupBarcode, searchProducts, OffUnavailableError } from "../lib/openFoodFacts.js";
import { estimateMeal, MealPhotoError } from "../lib/mealPhoto.js";

export const nutritionRouter = Router();
requireIntParams(nutritionRouter, "id");

const BARCODE_RE = /^\d{6,32}$/;

// --- Validation helpers (hand-rolled, like the rest of the API) ---

class ValidationError extends Error {}

function fail(message: string): never {
  throw new ValidationError(message);
}

function handleError(res: Response, err: unknown, what: string) {
  if (err instanceof ValidationError) return res.status(400).json({ error: err.message });
  if (err instanceof OffUnavailableError) return res.status(503).json({ error: err.message });
  if (err instanceof MealPhotoError) return res.status(err.status).json({ error: err.message });
  console.error(`Failed to ${what}:`, err);
  res.status(500).json({ error: `Failed to ${what}` });
}

function optionalNumber(v: unknown, field: string): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) fail(`${field} must be a number of 0 or more`);
  return n;
}

function requiredNumber(v: unknown, field: string): number {
  const n = optionalNumber(v, field);
  if (n === null) fail(`${field} is required`);
  return n;
}

function optionalText(v: unknown, field: string, max: number): string | null {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") fail(`${field} must be text`);
  const t = v.trim();
  if (t.length > max) fail(`${field} must be at most ${max} characters`);
  return t || null;
}

function parseDate(v: unknown, field = "date"): string {
  if (!isIsoDate(v)) fail(`${field} must be a real date (YYYY-MM-DD)`);
  return v;
}

function parseMeal(v: unknown): Meal {
  if (!MEALS.includes(v as Meal)) fail(`meal must be one of ${MEALS.join(", ")}`);
  return v as Meal;
}

function parseUnit(v: unknown): AmountUnit {
  if (v !== "serving" && v !== "g") fail('unit must be "serving" or "g"');
  return v;
}

function parseAmount(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) fail("amount must be more than 0");
  return n;
}

/** Validates a food body. partial = PATCH (only fields present). */
function parseFoodInput(body: Record<string, unknown>, partial: boolean) {
  const out: Partial<typeof foods.$inferInsert> = {};
  const has = (k: string) => body[k] !== undefined;

  if (!partial || has("name")) {
    const name = optionalText(body.name, "name", 200);
    if (!name) fail("name is required");
    out.name = name;
  }
  if (has("brand")) out.brand = optionalText(body.brand, "brand", 200);
  if (has("barcode")) {
    const barcode = optionalText(body.barcode, "barcode", 32);
    if (barcode !== null && !BARCODE_RE.test(barcode)) fail("barcode must be 6-32 digits");
    out.barcode = barcode;
  }
  if (has("source")) {
    if (body.source !== "manual" && body.source !== "open_food_facts") fail("invalid source");
    out.source = body.source;
  }
  if (has("servingLabel")) out.servingLabel = optionalText(body.servingLabel, "servingLabel", 100) ?? "1 serving";
  if (has("servingGrams")) {
    const g = optionalNumber(body.servingGrams, "servingGrams");
    if (g === 0) fail("servingGrams must be more than 0, or left empty");
    out.servingGrams = g === null ? null : String(g);
  }
  if (!partial || has("calories")) out.calories = String(requiredNumber(body.calories, "calories"));
  for (const k of ["protein", "carbs", "fat"] as const) {
    if (!partial || has(k)) out[k] = String(optionalNumber(body[k], k) ?? 0);
  }
  for (const k of ["fiber", "sugar"] as const) {
    if (has(k)) {
      const n = optionalNumber(body[k], k);
      out[k] = n === null ? null : String(n);
    }
  }
  if (has("isFavorite")) out.isFavorite = Boolean(body.isFavorite);
  return out;
}

/** UPC-A (12 digits) and EAN-13 (leading 0) are the same product. */
function barcodeVariants(code: string): string[] {
  const stripped = code.replace(/^0+/, "");
  return Array.from(new Set([code, stripped, `0${stripped}`, `00${stripped}`].filter((c) => c.length >= 6)));
}

// --- Foods ---

// GET /api/nutrition/foods?q=&favorites=true - your saved foods.
nutritionRouter.get("/foods", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const conditions = [eq(foods.userId, req.user.id)];
    if (q) conditions.push(or(ilike(foods.name, `%${q}%`), ilike(foods.brand, `%${q}%`))!);
    if (req.query.favorites === "true") conditions.push(eq(foods.isFavorite, true));

    const rows = await db
      .select()
      .from(foods)
      .where(and(...conditions))
      .orderBy(desc(foods.isFavorite), asc(foods.name))
      .limit(100);
    res.json(rows);
  } catch (err) {
    handleError(res, err, "fetch foods");
  }
});

// GET /api/nutrition/foods/recent - foods you logged most recently, each
// with the amount/unit you used last time (for one-tap re-logging).
nutritionRouter.get("/foods/recent", async (req, res) => {
  try {
    const lastLogged = sql<string>`max(${foodEntries.createdAt})`;
    const recent = await db
      .select({ food: foods })
      .from(foodEntries)
      .innerJoin(foods, eq(foodEntries.foodId, foods.id))
      .where(eq(foodEntries.userId, req.user.id))
      .groupBy(foods.id)
      .orderBy(desc(lastLogged))
      .limit(20);

    const ids = recent.map((r) => r.food.id);
    const lastUse = new Map<number, { amount: number; unit: AmountUnit; meal: Meal }>();
    if (ids.length) {
      const entries = await db
        .select({
          foodId: foodEntries.foodId,
          amount: foodEntries.amount,
          unit: foodEntries.unit,
          meal: foodEntries.meal,
        })
        .from(foodEntries)
        .where(and(eq(foodEntries.userId, req.user.id), inArray(foodEntries.foodId, ids)))
        .orderBy(desc(foodEntries.createdAt));
      for (const e of entries) {
        if (e.foodId !== null && !lastUse.has(e.foodId)) {
          lastUse.set(e.foodId, { amount: Number(e.amount), unit: e.unit, meal: e.meal });
        }
      }
    }

    res.json(recent.map((r) => ({ ...r.food, lastUse: lastUse.get(r.food.id) ?? null })));
  } catch (err) {
    handleError(res, err, "fetch recent foods");
  }
});

nutritionRouter.get("/foods/:id", async (req, res) => {
  try {
    const food = await db.query.foods.findFirst({
      where: and(eq(foods.id, Number(req.params.id)), eq(foods.userId, req.user.id)),
    });
    if (!food) return res.status(404).json({ error: "Food not found" });
    res.json(food);
  } catch (err) {
    handleError(res, err, "fetch food");
  }
});

// POST /api/nutrition/foods - save a food (manual, or a reviewed draft from
// a scan/search). 409 if the barcode already belongs to a saved food.
nutritionRouter.post("/foods", async (req, res) => {
  try {
    const values = parseFoodInput(req.body ?? {}, false) as Omit<
      typeof foods.$inferInsert,
      "userId"
    >;
    const [created] = await db
      .insert(foods)
      .values({ ...values, userId: req.user.id })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    if (isUniqueViolation(err)) {
      return res.status(409).json({ error: "A saved food already has this barcode." });
    }
    handleError(res, err, "create food");
  }
});

nutritionRouter.patch("/foods/:id", async (req, res) => {
  try {
    const updates = parseFoodInput(req.body ?? {}, true);
    if (Object.keys(updates).length === 0) return res.status(400).json({ error: "No fields to update" });
    const [updated] = await db
      .update(foods)
      .set({ ...updates, updatedAt: new Date() })
      .where(and(eq(foods.id, Number(req.params.id)), eq(foods.userId, req.user.id)))
      .returning();
    if (!updated) return res.status(404).json({ error: "Food not found" });
    res.json(updated);
  } catch (err) {
    if (isUniqueViolation(err)) {
      return res.status(409).json({ error: "A saved food already has this barcode." });
    }
    handleError(res, err, "update food");
  }
});

// DELETE /api/nutrition/foods/:id - past log entries keep their snapshot
// (their food_id just becomes null).
nutritionRouter.delete("/foods/:id", async (req, res) => {
  try {
    const deleted = await db
      .delete(foods)
      .where(and(eq(foods.id, Number(req.params.id)), eq(foods.userId, req.user.id)))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: "Food not found" });
    res.status(204).send();
  } catch (err) {
    handleError(res, err, "delete food");
  }
});

// --- Barcode + online search (Open Food Facts) ---

// GET /api/nutrition/barcode/:code - saved foods first, then Open Food
// Facts. Online results are returned as an unsaved draft to review.
nutritionRouter.get("/barcode/:code", async (req, res) => {
  try {
    const code = req.params.code.trim();
    if (!BARCODE_RE.test(code)) fail("Barcode must be 6-32 digits");

    const local = await db.query.foods.findFirst({
      where: and(eq(foods.userId, req.user.id), inArray(foods.barcode, barcodeVariants(code))),
    });
    if (local) return res.json({ found: "local", food: local });

    const draft = await lookupBarcode(code);
    if (!draft) {
      return res.status(404).json({
        error: "This barcode isn't in Open Food Facts. You can enter the food manually.",
        barcode: code,
      });
    }
    res.json({ found: "online", draft });
  } catch (err) {
    handleError(res, err, "look up barcode");
  }
});

// GET /api/nutrition/search?q= - search Open Food Facts by name. Results
// whose barcode is already saved carry existingFoodId.
nutritionRouter.get("/search", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (q.length < 2) fail("Type at least 2 characters to search");

    const drafts = await searchProducts(q);
    const barcodes = drafts.map((d) => d.barcode).filter((b): b is string => !!b);
    const saved = barcodes.length
      ? await db
          .select({ id: foods.id, barcode: foods.barcode })
          .from(foods)
          .where(and(eq(foods.userId, req.user.id), inArray(foods.barcode, barcodes)))
      : [];
    const savedByBarcode = new Map(saved.map((s) => [s.barcode, s.id]));

    res.json(
      drafts.map((d) => ({ ...d, existingFoodId: (d.barcode && savedByBarcode.get(d.barcode)) || null }))
    );
  } catch (err) {
    handleError(res, err, "search foods online");
  }
});

// --- Log entries ---

function entryFacts(e: typeof foodEntries.$inferSelect): Facts {
  return factsFromRow(e);
}

// GET /api/nutrition/day/:date - a day's log grouped by meal, with meal and
// day totals and the current goals.
nutritionRouter.get("/day/:date", async (req, res) => {
  try {
    const date = parseDate(req.params.date);
    const entries = await db
      .select()
      .from(foodEntries)
      .where(and(eq(foodEntries.userId, req.user.id), eq(foodEntries.date, date)))
      .orderBy(asc(foodEntries.createdAt), asc(foodEntries.id));

    // Attach each entry's food's current serving info, so the edit dialog
    // knows whether grams are possible.
    const foodIds = Array.from(new Set(entries.map((e) => e.foodId).filter((id): id is number => id !== null)));
    const foodRows = foodIds.length
      ? await db
          .select({ id: foods.id, servingLabel: foods.servingLabel, servingGrams: foods.servingGrams })
          .from(foods)
          .where(and(eq(foods.userId, req.user.id), inArray(foods.id, foodIds)))
      : [];
    const foodById = new Map(foodRows.map((f) => [f.id, { servingLabel: f.servingLabel, servingGrams: f.servingGrams }]));
    const withFood = entries.map((e) => ({ ...e, food: e.foodId === null ? null : foodById.get(e.foodId) ?? null }));

    const meals = MEALS.map((meal) => {
      const items = withFood.filter((e) => e.meal === meal);
      return { meal, entries: items, totals: sumFacts(items.map(entryFacts)) };
    });

    const goals = await db.query.nutritionGoals.findFirst({ where: eq(nutritionGoals.userId, req.user.id) });

    res.json({
      date,
      meals,
      totals: sumFacts(entries.map(entryFacts)),
      goals: goals ?? null,
    });
  } catch (err) {
    handleError(res, err, "fetch day");
  }
});

// POST /api/nutrition/entries { date, meal, foodId, amount, unit } - log a
// saved food. Nutrition is computed here and snapshotted onto the entry.
nutritionRouter.post("/entries", async (req, res) => {
  try {
    const body = req.body ?? {};
    const date = parseDate(body.date);
    const meal = parseMeal(body.meal);
    const amount = parseAmount(body.amount);
    const unit = parseUnit(body.unit);

    const food = await db.query.foods.findFirst({
      where: and(eq(foods.id, Number(body.foodId)), eq(foods.userId, req.user.id)),
    });
    if (!food) return res.status(404).json({ error: "Food not found" });

    const servingGrams = food.servingGrams === null ? null : Number(food.servingGrams);
    const servings = servingsFor(amount, unit, servingGrams);
    if (servings === null) {
      fail("This food has no serving weight in grams - log it in servings, or add the gram weight to the food.");
    }

    const facts = scaleFacts(factsFromRow(food), servings);
    const [created] = await db
      .insert(foodEntries)
      .values({
        userId: req.user.id,
        date,
        meal,
        foodId: food.id,
        foodName: food.brand ? `${food.name} (${food.brand})` : food.name,
        amount: String(amount),
        unit,
        servings: String(round(servings, 3)),
        ...factsToRow(facts),
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    handleError(res, err, "log food");
  }
});

// POST /api/nutrition/entries/quick { date, meal, name?, calories, protein?,
// carbs?, fat? } - log numbers without saving a food (e.g. eating out).
nutritionRouter.post("/entries/quick", async (req, res) => {
  try {
    const body = req.body ?? {};
    const date = parseDate(body.date);
    const meal = parseMeal(body.meal);
    const amount = (key: string) => {
      const n = optionalNumber(body[key], key) ?? 0;
      if (n > 99_999) fail(`${key} is too large`);
      return n;
    };
    const facts: Facts = {
      calories: amount("calories"),
      protein: amount("protein"),
      carbs: amount("carbs"),
      fat: amount("fat"),
      fiber: null,
      sugar: null,
    };
    if (facts.calories <= 0) fail("calories must be more than 0");
    const [created] = await db
      .insert(foodEntries)
      .values({
        userId: req.user.id,
        date,
        meal,
        foodId: null,
        foodName: optionalText(body.name, "name", 200) ?? "Quick add",
        amount: "1",
        unit: "serving",
        servings: "1",
        ...factsToRow(facts),
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    handleError(res, err, "quick add");
  }
});

// --- Photo estimates (Google Gemini, free tier) ---

// Everyone shares one free key, so each person gets this many a day.
const PHOTOS_PER_DAY = Number(process.env.PHOTOS_PER_DAY) || 10;

/** Counts a photo towards today's limit and returns a way to take it back. */
async function usePhoto(userId: number): Promise<() => Promise<unknown>> {
  // Google's own allowance starts over at midnight Pacific time, so this does
  // too. en-CA writes dates as YYYY-MM-DD.
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format();
  const [counted] = await db
    .insert(photoUsage)
    .values({ userId, date, count: 1 })
    .onConflictDoUpdate({
      target: [photoUsage.userId, photoUsage.date],
      set: { count: sql`${photoUsage.count} + 1` },
      setWhere: lt(photoUsage.count, PHOTOS_PER_DAY),
    })
    .returning();
  if (!counted) {
    throw new MealPhotoError(
      `You've used your ${PHOTOS_PER_DAY} photo estimates for today. They reset at midnight Pacific time.`,
      429
    );
  }
  return () =>
    db
      .update(photoUsage)
      .set({ count: sql`${photoUsage.count} - 1` })
      .where(and(eq(photoUsage.userId, userId), eq(photoUsage.date, date)));
}

// POST /api/nutrition/photo { image, note? } - estimate the food on a plate.
// image is a base64 JPEG (the app downsizes photos first). Nothing is saved.
nutritionRouter.post("/photo", async (req, res) => {
  try {
    const { image, note } = req.body ?? {};
    // Every JPEG starts with the bytes FF D8 FF, which is "/9j/" in base64.
    if (typeof image !== "string" || !image.startsWith("/9j/") || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) {
      fail("image must be a base64 JPEG");
    }
    const about = optionalText(note, "note", 500);
    const undo = await usePhoto(req.user.id);
    try {
      res.json(await estimateMeal(image, about));
    } catch (err) {
      await undo();
      throw err;
    }
  } catch (err) {
    handleError(res, err, "estimate meal");
  }
});

// POST /api/nutrition/entries/estimated { date, meal, items: [{ name, grams,
// calories, protein, carbs, fat }] } - log the reviewed items of an estimate.
// They're logged by weight, so correcting the grams later rescales them.
nutritionRouter.post("/entries/estimated", async (req, res) => {
  try {
    const body = req.body ?? {};
    const date = parseDate(body.date);
    const meal = parseMeal(body.meal);
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
      fail("items must be a list of 1 to 50 foods");
    }
    const rows = (body.items as unknown[]).map((raw) => {
      const item = (raw ?? {}) as Record<string, unknown>;
      const value = (key: string) => {
        const n = requiredNumber(item[key], key);
        if (n > 99_999) fail(`${key} is too large`);
        return n;
      };
      const name = optionalText(item.name, "name", 200);
      if (!name) fail("name is required");
      const grams = round(value("grams"), 2);
      if (grams <= 0) fail("grams must be more than 0");
      return {
        userId: req.user.id,
        date,
        meal,
        foodId: null,
        foodName: name,
        amount: String(grams),
        unit: "g" as const,
        servings: "1",
        ...factsToRow({
          calories: value("calories"),
          protein: value("protein"),
          carbs: value("carbs"),
          fat: value("fat"),
          fiber: null,
          sugar: null,
        }),
      };
    });
    const created = await db.insert(foodEntries).values(rows).returning({ id: foodEntries.id });
    res.status(201).json({ logged: created.length });
  } catch (err) {
    handleError(res, err, "log estimated meal");
  }
});

// PATCH /api/nutrition/entries/:id { amount?, unit?, meal?, date? } - a new
// amount rescales the entry's own snapshot, so later edits to the food
// never leak into past days.
nutritionRouter.patch("/entries/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const body = req.body ?? {};
    const existing = await db.query.foodEntries.findFirst({
      where: and(eq(foodEntries.id, id), eq(foodEntries.userId, req.user.id)),
    });
    if (!existing) return res.status(404).json({ error: "Entry not found" });

    const updates: Partial<typeof foodEntries.$inferInsert> = {};
    if (body.date !== undefined) updates.date = parseDate(body.date);
    if (body.meal !== undefined) updates.meal = parseMeal(body.meal);

    if (body.amount !== undefined || body.unit !== undefined) {
      const amount = body.amount !== undefined ? parseAmount(body.amount) : Number(existing.amount);
      const unit = body.unit !== undefined ? parseUnit(body.unit) : existing.unit;
      const oldServings = Number(existing.servings);

      // Grams per serving: from the food if it still exists, else from how
      // this entry itself was logged.
      let servingGrams: number | null = null;
      if (existing.foodId !== null) {
        const food = await db.query.foods.findFirst({
          where: and(eq(foods.id, existing.foodId), eq(foods.userId, req.user.id)),
        });
        if (food?.servingGrams) servingGrams = Number(food.servingGrams);
      }
      if (servingGrams === null && existing.unit === "g" && oldServings > 0) {
        servingGrams = Number(existing.amount) / oldServings;
      }

      const servings = servingsFor(amount, unit, servingGrams);
      if (servings === null) fail("This food has no serving weight in grams - use servings.");

      const perServing = scaleFacts(entryFacts(existing), 1 / oldServings);
      Object.assign(updates, {
        amount: String(amount),
        unit,
        servings: String(round(servings, 3)),
        ...factsToRow(scaleFacts(perServing, servings)),
      });
    }

    if (Object.keys(updates).length === 0) return res.status(400).json({ error: "No fields to update" });
    const [updated] = await db
      .update(foodEntries)
      .set(updates)
      .where(and(eq(foodEntries.id, id), eq(foodEntries.userId, req.user.id)))
      .returning();
    res.json(updated);
  } catch (err) {
    handleError(res, err, "update entry");
  }
});

nutritionRouter.delete("/entries/:id", async (req, res) => {
  try {
    const deleted = await db
      .delete(foodEntries)
      .where(and(eq(foodEntries.id, Number(req.params.id)), eq(foodEntries.userId, req.user.id)))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: "Entry not found" });
    res.status(204).send();
  } catch (err) {
    handleError(res, err, "delete entry");
  }
});

// POST /api/nutrition/entries/copy { fromDate, toDate, meal } - copy one
// meal's entries (e.g. yesterday's breakfast) to another day.
nutritionRouter.post("/entries/copy", async (req, res) => {
  try {
    const body = req.body ?? {};
    const fromDate = parseDate(body.fromDate, "fromDate");
    const toDate = parseDate(body.toDate, "toDate");
    const meal = parseMeal(body.meal);

    const source = await db
      .select()
      .from(foodEntries)
      .where(
        and(eq(foodEntries.userId, req.user.id), eq(foodEntries.date, fromDate), eq(foodEntries.meal, meal))
      )
      .orderBy(asc(foodEntries.createdAt), asc(foodEntries.id));

    if (source.length === 0) {
      return res.status(404).json({ error: `Nothing was logged for ${meal} on ${fromDate}.` });
    }

    const copies = await db
      .insert(foodEntries)
      .values(source.map(({ id: _id, createdAt: _c, ...rest }) => ({ ...rest, date: toDate })))
      .returning();
    res.status(201).json({ copied: copies.length });
  } catch (err) {
    handleError(res, err, "copy meal");
  }
});

// --- Saved meals ---

// GET /api/nutrition/meals - saved meals with their items and calories.
nutritionRouter.get("/meals", async (req, res) => {
  try {
    const meals = await db.query.savedMeals.findMany({
      where: eq(savedMeals.userId, req.user.id),
      orderBy: [asc(savedMeals.name), asc(savedMeals.id)],
      with: { items: { with: { food: true }, orderBy: [asc(savedMealItems.id)] } },
    });
    res.json(
      meals.map((m) => ({
        id: m.id,
        name: m.name,
        itemNames: m.items.map((i) => i.foodName),
        totals: sumFacts(m.items.map((i) => savedItemValues(i).facts)),
      }))
    );
  } catch (err) {
    handleError(res, err, "fetch saved meals");
  }
});

type SavedItem = typeof savedMealItems.$inferSelect & { food: typeof foods.$inferSelect | null };

/** An item's name and facts today: from its food, or its snapshot if the food is gone. */
function savedItemValues(item: SavedItem): { servings: number; facts: Facts } {
  if (item.food) {
    const grams = item.food.servingGrams === null ? null : Number(item.food.servingGrams);
    const servings = servingsFor(Number(item.amount), item.unit, grams);
    if (servings !== null) return { servings, facts: scaleFacts(factsFromRow(item.food), servings) };
  }
  return { servings: Number(item.servings), facts: factsFromRow(item) };
}

// POST /api/nutrition/meals { name, date, meal } - save what's logged for a
// meal on a day.
nutritionRouter.post("/meals", async (req, res) => {
  try {
    const body = req.body ?? {};
    const name = optionalText(body.name, "name", 100);
    if (!name) fail("Give the meal a name");
    const date = parseDate(body.date);
    const meal = parseMeal(body.meal);

    const entries = await db
      .select()
      .from(foodEntries)
      .where(and(eq(foodEntries.userId, req.user.id), eq(foodEntries.date, date), eq(foodEntries.meal, meal)))
      .orderBy(asc(foodEntries.createdAt), asc(foodEntries.id));
    if (entries.length === 0) fail("Nothing is logged for that meal");

    const created = await db.transaction(async (tx) => {
      const [saved] = await tx.insert(savedMeals).values({ userId: req.user.id, name }).returning();
      await tx.insert(savedMealItems).values(
        entries.map(({ id: _id, userId: _u, date: _d, meal: _m, createdAt: _c, ...item }) => ({
          ...item,
          savedMealId: saved.id,
        }))
      );
      return saved;
    });
    res.status(201).json({ id: created.id, name: created.name });
  } catch (err) {
    handleError(res, err, "save meal");
  }
});

// POST /api/nutrition/meals/:id/log { date, meal } - log every item.
nutritionRouter.post("/meals/:id/log", async (req, res) => {
  try {
    const body = req.body ?? {};
    const date = parseDate(body.date);
    const meal = parseMeal(body.meal);
    const saved = await db.query.savedMeals.findFirst({
      where: and(eq(savedMeals.id, Number(req.params.id)), eq(savedMeals.userId, req.user.id)),
      with: { items: { with: { food: true }, orderBy: [asc(savedMealItems.id)] } },
    });
    if (!saved) return res.status(404).json({ error: "Saved meal not found" });

    const logged = await db
      .insert(foodEntries)
      .values(
        saved.items.map((item) => {
          const { servings, facts } = savedItemValues(item);
          return {
            userId: req.user.id,
            date,
            meal,
            foodId: item.foodId,
            foodName: item.foodName,
            amount: item.amount,
            unit: item.unit,
            servings: String(round(servings, 3)),
            ...factsToRow(facts),
          };
        })
      )
      .returning({ id: foodEntries.id });
    res.status(201).json({ logged: logged.length });
  } catch (err) {
    handleError(res, err, "log saved meal");
  }
});

// DELETE /api/nutrition/meals/:id - days it was logged on keep their entries.
nutritionRouter.delete("/meals/:id", async (req, res) => {
  try {
    const deleted = await db
      .delete(savedMeals)
      .where(and(eq(savedMeals.id, Number(req.params.id)), eq(savedMeals.userId, req.user.id)))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: "Saved meal not found" });
    res.status(204).send();
  } catch (err) {
    handleError(res, err, "delete saved meal");
  }
});

// --- Goals ---

nutritionRouter.get("/goals", async (req, res) => {
  try {
    const goals = await db.query.nutritionGoals.findFirst({ where: eq(nutritionGoals.userId, req.user.id) });
    res.json(goals ?? { calories: null, protein: null, carbs: null, fat: null, fiber: null });
  } catch (err) {
    handleError(res, err, "fetch goals");
  }
});

// PUT /api/nutrition/goals { calories, protein, carbs, fat, fiber } - each
// a whole number, or null for "no target".
nutritionRouter.put("/goals", async (req, res) => {
  try {
    const body = req.body ?? {};
    const values: Record<string, number | null> = {};
    for (const k of ["calories", "protein", "carbs", "fat", "fiber"]) {
      const n = optionalNumber(body[k], k);
      values[k] = n === null ? null : Math.round(n);
    }
    const [saved] = await db
      .insert(nutritionGoals)
      .values({ userId: req.user.id, ...values, updatedAt: new Date() })
      .onConflictDoUpdate({ target: nutritionGoals.userId, set: { ...values, updatedAt: new Date() } })
      .returning();
    res.json(saved);
  } catch (err) {
    handleError(res, err, "save goals");
  }
});

// --- Trend: calories vs weight ---

// GET /api/nutrition/trend?end=YYYY-MM-DD&days=60 - one point per day:
// calories logged and body weight, each with a 7-day average (over days
// that have data). end comes from the client so "today" is the phone's
// local date, not the server's UTC date.
nutritionRouter.get("/trend", async (req, res) => {
  try {
    const end = parseDate(req.query.end ?? new Date().toISOString().slice(0, 10), "end");
    const days = Math.min(Math.max(Number(req.query.days) || 60, 7), 365);
    const start = addDays(end, -(days - 1));
    // Pull 6 extra days so the first points' 7-day averages are complete.
    const fetchFrom = addDays(start, -6);

    const calorieRows = await db
      .select({ date: foodEntries.date, calories: sql<string>`sum(${foodEntries.calories})` })
      .from(foodEntries)
      .where(
        and(eq(foodEntries.userId, req.user.id), gte(foodEntries.date, fetchFrom), lte(foodEntries.date, end))
      )
      .groupBy(foodEntries.date);
    const weightRows = await db
      .select({ date: weightEntries.date, weight: weightEntries.weight })
      .from(weightEntries)
      .where(
        and(
          eq(weightEntries.userId, req.user.id),
          gte(weightEntries.date, fetchFrom),
          lte(weightEntries.date, end),
          isNotNull(weightEntries.weight)
        )
      );

    const calByDate = new Map(calorieRows.map((r) => [r.date, Number(r.calories)]));
    const weightByDate = new Map<string, number[]>();
    for (const w of weightRows) {
      weightByDate.set(w.date, [...(weightByDate.get(w.date) ?? []), Number(w.weight)]);
    }
    const dayWeight = (d: string) => {
      const ws = weightByDate.get(d);
      return ws ? ws.reduce((a, b) => a + b, 0) / ws.length : null;
    };
    const avg = (xs: (number | null)[]) => {
      const v = xs.filter((x): x is number => x !== null);
      return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    };

    const points = [];
    for (let i = 0; i < days; i++) {
      const date = addDays(start, i);
      const window = Array.from({ length: 7 }, (_, k) => addDays(date, -k));
      const calAvg = avg(window.map((d) => calByDate.get(d) ?? null));
      const weightAvg = avg(window.map(dayWeight));
      points.push({
        date,
        calories: calByDate.has(date) ? round(calByDate.get(date)!, 0) : null,
        caloriesAvg: calAvg === null ? null : round(calAvg, 0),
        weight: dayWeight(date) === null ? null : round(dayWeight(date)!, 1),
        weightAvg: weightAvg === null ? null : round(weightAvg, 1),
      });
    }

    res.json(points);
  } catch (err) {
    handleError(res, err, "build nutrition trend");
  }
});
