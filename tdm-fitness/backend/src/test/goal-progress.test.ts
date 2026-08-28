import { db } from "../db/client.js";
import { goals, foodEntries } from "../db/schema.js";
import { sql } from "drizzle-orm";
import { test, expect } from 'vitest';

test("Goals can be retrieved from database", async () => {
  const goal = await db.query.goals.findFirst({
    where: (goals, { eq }) => eq(goals.id, 1),
  });
  expect(goal).toBeTruthy();
});

test("Goal values are stored as numeric", async () => {
  const goal = await db.query.goals.findFirst({
    where: (goals, { eq }) => eq(goals.id, 1),
  });
  if (!goal) return false;
  expect(typeof goal.calories).toBe('string');
  expect(typeof goal.protein).toBe('string');
  expect(typeof goal.fat).toBe('string');
  expect(typeof goal.carbs).toBe('string');
});

test("Remaining values can be calculated (consumed < goal)", () => {
  const consumed = 1500;
  const goal = 2000;
  const remaining = goal - consumed;
  expect(remaining).toBe(500);
});

test("Remaining values can be negative when consumption exceeds goal", () => {
  const consumed = 2500;
  const goal = 2000;
  const remaining = goal - consumed;
  expect(remaining).toBe(-500);
});

test("Remaining is zero when consumed equals goal", () => {
  const consumed = 2000;
  const goal = 2000;
  const remaining = goal - consumed;
  expect(remaining).toBe(0);
});