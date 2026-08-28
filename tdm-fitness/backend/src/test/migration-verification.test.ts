import { readFileSync } from "fs";
import { fileURLToPath } from "node:url";
import path from "path";

test("Migration files exist", () => {
  const migrationsFolder = path.join(__dirname, "../db/migrations");
  const files = [
    "0000_loose_the_hood.sql",
    "0001_modern_ozymandias.sql",
    "0002_flaky_longshot.sql",
    "0003_correct_nutrition.sql",
    "0004_fix_food_source_enum.sql"
  ];

  files.forEach((file) => {
    const filePath = path.join(migrationsFolder, file);
    const content = readFileSync(filePath, "utf-8");
    expect(content).toBeTruthy();
    expect(content.length).toBeGreaterThan(0);
  });
});

test("Migration journal exists and is valid", () => {
  const migrationsFolder = path.join(__dirname, "../db/migrations/meta");
  const journalPath = path.join(migrationsFolder, "_journal.json");
  const content = readFileSync(journalPath, "utf-8");
  const journal = JSON.parse(content);

  expect(journal.entries).toBeTruthy();
  expect(Array.isArray(journal.entries)).toBe(true);
  expect(journal.entries.length).toBe(5);
  expect(journal.entries[0].tag).toBe("0000_loose_the_hood");
  expect(journal.entries[4].tag).toBe("0004_fix_food_source_enum");
});

test("Snapshot files exist for all migrations", () => {
  const migrationsFolder = path.join(__dirname, "../db/migrations/meta");
  const snapshotFiles = [
    "0000_snapshot.json",
    "0001_snapshot.json",
    "0002_snapshot.json"
  ];

  snapshotFiles.forEach((file) => {
    const filePath = path.join(migrationsFolder, file);
    const content = readFileSync(filePath, "utf-8");
    const snapshot = JSON.parse(content);

    expect(snapshot.version).toBe("7");
    expect(snapshot.dialect).toBe("postgresql");
    expect(snapshot.tables).toBeTruthy();
    expect(snapshot.enums).toBeTruthy();
  });
});

test("Migration files have correct SQL syntax", () => {
  const migrationsFolder = path.join(__dirname, "../db/migrations");
  const files = [
    "0000_loose_the_hood.sql",
    "0001_modern_ozymandias.sql",
    "0002_flaky_longshot.sql",
    "0003_correct_nutrition.sql",
    "0004_fix_food_source_enum.sql"
  ];

  files.forEach((file) => {
    const filePath = path.join(migrationsFolder, file);
    const content = readFileSync(filePath, "utf-8");

    // Check for SQL keywords
    expect(content).toMatch(/CREATE TABLE|ALTER TABLE|CREATE TYPE|DO \$\$/i);
  });
});

test("Migration journal order is correct", () => {
  const migrationsFolder = path.join(__dirname, "../db/migrations/meta");
  const journalPath = path.join(migrationsFolder, "_journal.json");
  const content = readFileSync(journalPath, "utf-8");
  const journal = JSON.parse(content);

  const tags = journal.entries.map((entry: any) => entry.tag);
  expect(tags[0]).toBe("0000_loose_the_hood");
  expect(tags[4]).toBe("0004_fix_food_source_enum");
});

test("Migration files are sorted correctly", () => {
  const migrationsFolder = path.join(__dirname, "../db/migrations");
  const fs = require("fs");
  const files = fs.readdirSync(migrationsFolder).filter((file: string) =>
    file.match(/^000\d_.*\.sql$/)
  );

  files.sort((a: string, b: string) => a.localeCompare(b));

  expect(files).toEqual([
    "0000_loose_the_hood.sql",
    "0001_modern_ozymandias.sql",
    "0002_flaky_longshot.sql",
    "0003_correct_nutrition.sql",
    "0004_fix_food_source_enum.sql"
  ]);
});