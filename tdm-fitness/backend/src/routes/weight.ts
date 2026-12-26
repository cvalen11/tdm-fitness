import { Router } from "express";
import { db } from "../db/client.js";
import { weightEntries } from "../db/schema.js";
import { and, desc, eq } from "drizzle-orm";
import { isIsoDate, requireIntParams } from "../lib/validate.js";

export const weightRouter = Router();
requireIntParams(weightRouter, "id");

function entryError(date: unknown, weight: unknown): string | null {
  if (date !== undefined && !isIsoDate(date)) return "date must be a real date (YYYY-MM-DD)";
  if (weight !== undefined && !(typeof weight === "number" && weight > 0 && weight < 1000)) {
    return "weight must be a number from 1 to 999";
  }
  return null;
}

// GET /api/weight - all entries, most recent first
weightRouter.get("/", async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(weightEntries)
      .where(eq(weightEntries.userId, req.user.id))
      .orderBy(desc(weightEntries.date), desc(weightEntries.id));
    res.json(rows);
  } catch (err) {
    console.error("Failed to fetch weight entries:", err);
    res.status(500).json({ error: "Failed to fetch weight entries" });
  }
});

// POST /api/weight - log a new weight entry
weightRouter.post("/", async (req, res) => {
  try {
    const { date, weight, notes } = req.body;
    if (!date || weight === undefined) {
      return res.status(400).json({ error: "date and weight are required" });
    }
    const invalid = entryError(date, weight);
    if (invalid) return res.status(400).json({ error: invalid });

    const [created] = await db
      .insert(weightEntries)
      .values({ userId: req.user.id, date, weight: String(weight), notes: notes ?? null })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    console.error("Failed to create weight entry:", err);
    res.status(500).json({ error: "Failed to create weight entry" });
  }
});

// PATCH /api/weight/:id - edit a weight entry
weightRouter.patch("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { date, weight, notes } = req.body;
    const invalid = entryError(date, weight);
    if (invalid) return res.status(400).json({ error: invalid });

    const updates: Partial<typeof weightEntries.$inferInsert> = {};
    if (date !== undefined) updates.date = date;
    if (weight !== undefined) updates.weight = String(weight);
    if (notes !== undefined) updates.notes = notes;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    const [updated] = await db
      .update(weightEntries)
      .set(updates)
      .where(and(eq(weightEntries.id, id), eq(weightEntries.userId, req.user.id)))
      .returning();

    if (!updated) return res.status(404).json({ error: "Weight entry not found" });
    res.json(updated);
  } catch (err) {
    console.error("Failed to update weight entry:", err);
    res.status(500).json({ error: "Failed to update weight entry" });
  }
});

// DELETE /api/weight/:id
weightRouter.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const deleted = await db
      .delete(weightEntries)
      .where(and(eq(weightEntries.id, id), eq(weightEntries.userId, req.user.id)))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: "Weight entry not found" });
    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete weight entry:", err);
    res.status(500).json({ error: "Failed to delete weight entry" });
  }
});
