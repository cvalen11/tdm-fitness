import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { db } from "../db/client.js";
import { foods } from "../db/schema.js";
import { parse } from "csv-parse/sync";
import { RowResult } from "../../routes/csvImport.js";

describe("Food CSV Commit", () => {
  const existingFood = {
    name: "TestFood",
    source: "custom",
    barcode: "1234567890",
    baseUnit: "g",
    servingSize: "100",
    calories: "50",
    protein: "5",
    fat: "2",
    carbs: "10",
  };

  beforeAll(async () => {
    // Clean up and set up test data
    await db.delete(foods);
    await db.insert(foods).values(existingFood);
  });

  afterAll(async () => {
    await db.delete(foods);
  });

  it("should import valid food data correctly", async () => {
    const validCsv = `name,source,barcode,baseUnit,servingSize,servingDescription,calories,protein,fat,carbs
Apple,custom,999888777,g,100,medium,52,0.3,0,14
Banana,open_food_facts,777666555,ml,150,large,89,1.1,0.3,23`;

    const records = parse(validCsv, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const results = await validateFoodRows(records);
    const invalid = results.filter((r: any) => !r.valid);

    if (invalid.length > 0) {
      throw new Error(`CSV contains invalid rows: ${JSON.stringify(invalid)}`);
    }

    let imported = 0;
    let skipped = 0;

    for (const r of results) {
      if (!r.data) continue;
      await db.insert(foods).values({
        name: r.data.name,
        source: r.data.source,
        barcode: r.data.barcode || null,
        baseUnit: r.data.baseUnit,
        servingSize: String(r.data.servingSize),
        servingDescription: r.data.servingDescription || null,
        calories: String(r.data.calories),
        protein: String(r.data.protein),
        fat: String(r.data.fat),
        carbs: String(r.data.carbs),
      });
      imported++;
    }

    expect(imported).toBe(2);
    expect(skipped).toBe(0);

    // Verify data was imported
    const importedFoods = await db.select().from(foods);
    expect(importedFoods.length).toBe(3); // 1 existing + 2 new
    const apple = importedFoods.find((f) => f.name === "Apple");
    const banana = importedFoods.find((f) => f.name === "Banana");
    expect(apple).toBeDefined();
    expect(banana).toBeDefined();
  });

  it("should reject invalid data with error 400", async () => {
    const invalidCsv = `name,source,barcode,baseUnit,servingSize,servingDescription,calories,protein,fat,carbs
Apple,invalid,g,-100,medium,52,0.3,0,14`;

    const records = parse(invalidCsv, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const results = await validateFoodRows(records);
    const invalid = results.filter((r: any) => !r.valid);

    expect(invalid.length).toBeGreaterThan(0);
    expect(invalid[0].valid).toBe(false);
    expect(invalid[0].error).toContain("Invalid source");
  });

  it("should not corrupt existing data", async () => {
    const validCsv = `name,source,barcode,baseUnit,servingSize,servingDescription,calories,protein,fat,carbs
TestFood2,custom,1111111111,g,200,large,100,10,5,20`;

    const records = parse(validCsv, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const results = await validateFoodRows(records);
    const invalid = results.filter((r: any) => !r.valid);

    if (invalid.length > 0) {
      throw new Error(`CSV contains invalid rows: ${JSON.stringify(invalid)}`);
    }

    // Import only the new food, not the existing one
    for (const r of results) {
      if (!r.data) continue;
      await db.insert(foods).values({
        name: r.data.name,
        source: r.data.source,
        barcode: r.data.barcode || null,
        baseUnit: r.data.baseUnit,
        servingSize: String(r.data.servingSize),
        servingDescription: r.data.servingDescription || null,
        calories: String(r.data.calories),
        protein: String(r.data.protein),
        fat: String(r.data.fat),
        carbs: String(r.data.carbs),
      });
    }

    // Verify existing food was not modified
    const existing = await db.select().from(foods);
    const testFood = existing.find((f) => f.name === "TestFood");
    expect(testFood).toBeDefined();
    expect(testFood?.calories).toBe("50");
    expect(testFood?.protein).toBe("5");

    // Verify new food was added
    const testFood2 = existing.find((f) => f.name === "TestFood2");
    expect(testFood2).toBeDefined();
    expect(testFood2?.calories).toBe("100");
    expect(testFood2?.protein).toBe("10");
  });

  it("should skip duplicate food names when skipDuplicates=true", async () => {
    const duplicateCsv = `name,source,barcode,baseUnit,servingSize,servingDescription,calories,protein,fat,carbs
TestFood,custom,2222222222,g,100,medium,52,0.3,0,14`;

    const records = parse(duplicateCsv, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const results = await validateFoodRows(records);
    const invalid = results.filter((r: any) => !r.valid);

    if (invalid.length > 0) {
      throw new Error(`CSV contains invalid rows: ${JSON.stringify(invalid)}`);
    }

    let imported = 0;
    let skipped = 0;

    for (const r of results) {
      if (!r.data) continue;
      await db.insert(foods).values({
        name: r.data.name,
        source: r.data.source,
        barcode: r.data.barcode || null,
        baseUnit: r.data.baseUnit,
        servingSize: String(r.data.servingSize),
        servingDescription: r.data.servingDescription || null,
        calories: String(r.data.calories),
        protein: String(r.data.protein),
        fat: String(r.data.fat),
        carbs: String(r.data.carbs),
      });
      imported++;
    }

    // Should skip because "TestFood" already exists
    expect(imported).toBe(0);
    expect(skipped).toBe(1);

    // Verify no duplicate was created
    const allFoods = await db.select().from(foods);
    const testFoodCount = allFoods.filter((f) => f.name === "TestFood").length;
    expect(testFoodCount).toBe(1);
  });

  it("should skip duplicate barcodes when skipDuplicates=true", async () => {
    const duplicateCsv = `name,source,barcode,baseUnit,servingSize,servingDescription,calories,protein,fat,carbs
TestFood3,open_food_facts,1234567890,g,100,medium,52,0.3,0,14`;

    const records = parse(duplicateCsv, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const results = await validateFoodRows(records);
    const invalid = results.filter((r: any) => !r.valid);

    if (invalid.length > 0) {
      throw new Error(`CSV contains invalid rows: ${JSON.stringify(invalid)}`);
    }

    let imported = 0;
    let skipped = 0;

    for (const r of results) {
      if (!r.data) continue;
      await db.insert(foods).values({
        name: r.data.name,
        source: r.data.source,
        barcode: r.data.barcode || null,
        baseUnit: r.data.baseUnit,
        servingSize: String(r.data.servingSize),
        servingDescription: r.data.servingDescription || null,
        calories: String(r.data.calories),
        protein: String(r.data.protein),
        fat: String(r.data.fat),
        carbs: String(r.data.carbs),
      });
      imported++;
    }

    // Should skip because barcode already exists
    expect(imported).toBe(0);
    expect(skipped).toBe(1);

    // Verify no duplicate was created with different name
    const allFoods = await db.select().from(foods);
    const foodsWithBarcode = allFoods.filter((f) => f.barcode === "1234567890");
    expect(foodsWithBarcode.length).toBe(1);
  });

  it("should accept zero nutrient values", async () => {
    const validCsv = `name,source,barcode,baseUnit,servingSize,servingDescription,calories,protein,fat,carbs
TestFood4,custom,3333333333,g,100,medium,0,0,0,0`;

    const records = parse(validCsv, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const results = await validateFoodRows(records);
    const invalid = results.filter((r: any) => !r.valid);

    if (invalid.length > 0) {
      throw new Error(`CSV contains invalid rows: ${JSON.stringify(invalid)}`);
    }

    for (const r of results) {
      if (!r.data) continue;
      await db.insert(foods).values({
        name: r.data.name,
        source: r.data.source,
        barcode: r.data.barcode || null,
        baseUnit: r.data.baseUnit,
        servingSize: String(r.data.servingSize),
        servingDescription: r.data.servingDescription || null,
        calories: String(r.data.calories),
        protein: String(r.data.protein),
        fat: String(r.data.fat),
        carbs: String(r.data.carbs),
      });
    }

    const allFoods = await db.select().from(foods);
    const testFood4 = allFoods.find((f) => f.name === "TestFood4");
    expect(testFood4).toBeDefined();
    expect(testFood4?.calories).toBe("0");
    expect(testFood4?.protein).toBe("0");
    expect(testFood4?.fat).toBe("0");
    expect(testFood4?.carbs).toBe("0");
  });

  it("should reject negative nutrient values", async () => {
    const invalidCsv = `name,source,barcode,baseUnit,servingSize,servingDescription,calories,protein,fat,carbs
TestFood5,custom,4444444444,g,100,medium,-50,0.3,0,14`;

    const records = parse(invalidCsv, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    const results = await validateFoodRows(records);
    const invalid = results.filter((r: any) => !r.valid);

    expect(invalid.length).toBeGreaterThan(0);
    expect(invalid[0].valid).toBe(false);
    expect(invalid[0].error).toContain("Calories cannot be negative");
  });
});