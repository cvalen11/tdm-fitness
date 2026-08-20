import { Router } from "express";
import { db } from "../db/client.js";
import { weightEntries } from "../db/schema.js";
import { asc, desc, eq } from "drizzle-orm";

export const weightRouter = Router();

// GET /api/weight - all entries, most recent first
weightRouter.get("/", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(weightEntries)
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

    const [created] = await db
      .insert(weightEntries)
      .values({ date, weight: String(weight), notes: notes ?? null })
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
      .where(eq(weightEntries.id, id))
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
    const deleted = await db.delete(weightEntries).where(eq(weightEntries.id, id)).returning();
    if (deleted.length === 0) return res.status(404).json({ error: "Weight entry not found" });
    res.status(204).send();
  } catch (err) {
    console.error("Failed to delete weight entry:", err);
    res.status(500).json({ error: "Failed to delete weight entry" });
  }
});
