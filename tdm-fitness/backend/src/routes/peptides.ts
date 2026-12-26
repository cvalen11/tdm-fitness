import { Router, type Response } from "express";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { peptides, peptideVials, peptideDoses, type VialComponent } from "../db/schema.js";
import { addDays } from "../lib/analytics.js";
import { round } from "../lib/nutrition.js";
import { ownDoses, ownVials } from "../lib/ownership.js";
import { UNITS_PER_ML, doseParts, planDoses, sumMg } from "../lib/peptides.js";
import { isIsoDate, requireIntParams } from "../lib/validate.js";

export const peptidesRouter = Router();
requireIntParams(peptidesRouter, "id");

class RequestError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
  }
}

function fail(message: string, status = 400): never {
  throw new RequestError(message, status);
}

function handleError(res: Response, err: unknown, what: string) {
  if (err instanceof RequestError) return res.status(err.status).json({ error: err.message });
  console.error(`Failed to ${what}:`, err);
  res.status(500).json({ error: `Failed to ${what}` });
}

// --- Request parsing ---

function parseNumber(v: unknown, field: string, max: number): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0 || v > max) {
    fail(`${field} must be a number above 0 and up to ${max}`);
  }
  return v;
}

function parseText(v: unknown, field: string, max: number): string {
  const t = typeof v === "string" ? v.trim() : "";
  if (!t) fail(`${field} is required`);
  if (t.length > max) fail(`${field} must be at most ${max} characters`);
  return t;
}

function parseNotes(v: unknown): string | null {
  return v === undefined || v === null || v === "" ? null : parseText(v, "Notes", 500);
}

function parseDate(v: unknown, field: string): string {
  if (!isIsoDate(v) || v < "2000-01-01") fail(`${field} must be a real date (YYYY-MM-DD)`);
  return v;
}

function parsePeptide(body: Record<string, unknown>) {
  const { schedule } = body;
  if (schedule !== "none" && schedule !== "interval" && schedule !== "weekdays") {
    fail("schedule must be none, interval or weekdays");
  }
  let intervalDays: number | null = null;
  let weekdays: number[] = [];
  if (schedule === "interval") {
    intervalDays = parseNumber(body.intervalDays, "Days between doses", 365);
    if (!Number.isInteger(intervalDays)) fail("Days between doses must be a whole number");
  }
  if (schedule === "weekdays") {
    if (!Array.isArray(body.weekdays) || !body.weekdays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) {
      fail("weekdays must be numbers from 0 (Sunday) to 6");
    }
    weekdays = [...new Set(body.weekdays as number[])].sort();
    if (weekdays.length === 0) fail("Pick at least one day of the week");
  }
  return {
    name: parseText(body.name, "Name", 100),
    doseMg: String(parseNumber(body.doseMg, "Dose in mg", 10000)),
    schedule: schedule as "none" | "interval" | "weekdays",
    intervalDays,
    weekdays,
    startDate: parseDate(body.startDate, "Start date"),
  };
}

function parseVial(v: unknown) {
  const body = (v ?? {}) as Record<string, unknown>;
  if (!Array.isArray(body.components) || body.components.length < 1 || body.components.length > 8) {
    fail("A vial needs 1 to 8 peptides");
  }
  const components: VialComponent[] = body.components.map((c) => ({
    name: parseText(c?.name, "Peptide name", 100),
    mg: parseNumber(c?.mg, "Peptide amount in mg", 10000),
  }));
  const waterMl = round(parseNumber(body.waterMl, "Water in mL", 1000), 2);
  if (waterMl <= 0) fail("Water must be at least 0.01 mL");
  const total = waterMl * UNITS_PER_ML;
  let unitsLeft: number | null = null;
  if (body.unitsLeft !== undefined && body.unitsLeft !== null) {
    unitsLeft = Number(body.unitsLeft);
    if (!Number.isFinite(unitsLeft) || unitsLeft < 0 || unitsLeft > total + 0.001) {
      fail(`Units left must be from 0 to ${round(total, 1)}`);
    }
  }
  return {
    values: { components, waterMl: String(waterMl), mixedOn: parseDate(body.mixedOn, "Mixed on") },
    /** What must have gone unlogged for this many units to be left. */
    untracked: (logged: number) => (unitsLeft === null ? null : String(round(total - logged - unitsLeft, 4))),
  };
}

function parseDose(body: Record<string, unknown>) {
  return {
    vialId: parseNumber(body.vialId, "vialId", 2_000_000_000),
    date: parseDate(body.date, "Date"),
    units: String(parseNumber(body.units, "Units", 100000)),
    notes: parseNotes(body.notes),
  };
}

// --- Reading ---

/** Every peptide of a user, with its vials (newest first) and their doses. */
const loadPeptides = (userId: number) =>
  db.query.peptides.findMany({
    where: eq(peptides.userId, userId),
    orderBy: [asc(peptides.id)],
    with: { vials: { orderBy: [desc(peptideVials.id)], with: { doses: true } } },
  });

type PeptideRow = Awaited<ReturnType<typeof loadPeptides>>[number];
type VialRow = PeptideRow["vials"][number];

const loggedUnits = (doses: { units: string }[]) => doses.reduce((sum, d) => sum + Number(d.units), 0);
const doseDates = (p: PeptideRow) => p.vials.flatMap((v) => v.doses.map((d) => d.date));

function vialJson(v: VialRow) {
  const waterMl = Number(v.waterMl);
  const totalUnits = round(waterMl * UNITS_PER_ML, 2);
  const left = totalUnits - loggedUnits(v.doses) - Number(v.untrackedUnits);
  return {
    id: v.id,
    components: v.components,
    waterMl,
    mixedOn: v.mixedOn,
    totalMg: sumMg(v.components),
    totalUnits,
    unitsLeft: Math.max(0, round(left, 2)),
    doseCount: v.doses.length,
  };
}

function peptideJson(p: PeptideRow, today: string) {
  const dates = doseDates(p).sort();
  const { nextDue, daysLate } = planDoses(p, dates, today, today);
  return {
    id: p.id,
    name: p.name,
    doseMg: Number(p.doseMg),
    schedule: p.schedule,
    intervalDays: p.intervalDays,
    weekdays: p.weekdays,
    startDate: p.startDate,
    isActive: p.isActive,
    nextDue,
    daysLate,
    lastDose: dates.at(-1) ?? null,
    vials: p.vials.map(vialJson),
  };
}

// GET /api/peptides?today=YYYY-MM-DD - today is the phone's local date.
peptidesRouter.get("/", async (req, res) => {
  try {
    const today = parseDate(req.query.today, "today");
    res.json((await loadPeptides(req.user.id)).map((p) => peptideJson(p, today)));
  } catch (err) {
    handleError(res, err, "fetch peptides");
  }
});

// GET /api/peptides/calendar?from=&to=&today= - doses taken, due and missed.
peptidesRouter.get("/calendar", async (req, res) => {
  try {
    const from = parseDate(req.query.from, "from");
    const to = parseDate(req.query.to, "to");
    const today = parseDate(req.query.today, "today");
    if (to < from || to > addDays(from, 400)) fail("Pick a range of up to 400 days");
    const inRange = (d: string) => d >= from && d <= to;

    const all = await loadPeptides(req.user.id);
    const doses = all.flatMap((p) =>
      p.vials.flatMap((v) =>
        v.doses
          .filter((d) => inRange(d.date))
          .map((d) => {
            const units = Number(d.units);
            const parts = doseParts(units, v.components, Number(v.waterMl));
            return { id: d.id, date: d.date, peptideId: p.id, vialId: v.id, units, mg: sumMg(parts), parts, notes: d.notes };
          })
      )
    );
    const due: { date: string; peptideId: number }[] = [];
    const missed: typeof due = [];
    for (const p of all) {
      const plan = planDoses(p, doseDates(p), today, to);
      due.push(...plan.due.filter(inRange).map((date) => ({ date, peptideId: p.id })));
      missed.push(...plan.missed.filter(inRange).map((date) => ({ date, peptideId: p.id })));
    }
    res.json({ doses: doses.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id), due, missed });
  } catch (err) {
    handleError(res, err, "fetch the peptide calendar");
  }
});

// --- Doses ---

async function requireVial(userId: number, id: number) {
  const vial = await db.query.peptideVials.findFirst({ where: and(eq(peptideVials.id, id), ownVials(userId)) });
  if (!vial) fail("Vial not found", 404);
}

// POST /api/peptides/doses { vialId, date, units, notes? }
peptidesRouter.post("/doses", async (req, res) => {
  try {
    const values = parseDose(req.body ?? {});
    await requireVial(req.user.id, values.vialId);
    const [created] = await db.insert(peptideDoses).values(values).returning({ id: peptideDoses.id });
    res.status(201).json(created);
  } catch (err) {
    handleError(res, err, "log the dose");
  }
});

peptidesRouter.put("/doses/:id", async (req, res) => {
  try {
    const values = parseDose(req.body ?? {});
    await requireVial(req.user.id, values.vialId);
    const [updated] = await db
      .update(peptideDoses)
      .set(values)
      .where(and(eq(peptideDoses.id, Number(req.params.id)), ownDoses(req.user.id)))
      .returning({ id: peptideDoses.id });
    if (!updated) fail("Dose not found", 404);
    res.json(updated);
  } catch (err) {
    handleError(res, err, "update the dose");
  }
});

peptidesRouter.delete("/doses/:id", async (req, res) => {
  try {
    const deleted = await db
      .delete(peptideDoses)
      .where(and(eq(peptideDoses.id, Number(req.params.id)), ownDoses(req.user.id)))
      .returning({ id: peptideDoses.id });
    if (deleted.length === 0) fail("Dose not found", 404);
    res.status(204).send();
  } catch (err) {
    handleError(res, err, "delete the dose");
  }
});

// --- Peptides and vials ---

// POST /api/peptides { ...peptide, vial } - a peptide and its first vial.
peptidesRouter.post("/", async (req, res) => {
  try {
    const peptide = parsePeptide(req.body ?? {});
    const vial = parseVial(req.body?.vial);
    const id = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(peptides)
        .values({ ...peptide, userId: req.user.id })
        .returning({ id: peptides.id });
      await tx
        .insert(peptideVials)
        .values({ ...vial.values, peptideId: created.id, untrackedUnits: vial.untracked(0) ?? "0" });
      return created.id;
    });
    res.status(201).json({ id });
  } catch (err) {
    handleError(res, err, "save the peptide");
  }
});

// PUT /api/peptides/:id { ...peptide, vial } - the peptide and the vial in
// use. Logged doses keep their units, so correcting a vial corrects their mg.
peptidesRouter.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const peptide = parsePeptide(req.body ?? {});
    const vial = parseVial(req.body?.vial);
    await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(peptides)
        .set(peptide)
        .where(and(eq(peptides.id, id), eq(peptides.userId, req.user.id)))
        .returning();
      if (!updated) fail("Peptide not found", 404);
      const current = await tx.query.peptideVials.findFirst({
        where: eq(peptideVials.peptideId, id),
        orderBy: [desc(peptideVials.id)],
        with: { doses: true },
      });
      if (!current) fail("Vial not found", 404);
      const untracked = vial.untracked(loggedUnits(current.doses));
      await tx
        .update(peptideVials)
        .set({ ...vial.values, ...(untracked === null ? {} : { untrackedUnits: untracked }) })
        .where(eq(peptideVials.id, current.id));
    });
    res.json({ id });
  } catch (err) {
    handleError(res, err, "save the peptide");
  }
});

// PATCH /api/peptides/:id { isActive } - stop or resume. A stopped peptide
// keeps its doses but is never due. Resuming starts the schedule afresh from
// startDate, so the break isn't counted as missed doses.
peptidesRouter.patch("/:id", async (req, res) => {
  try {
    const { isActive, startDate } = req.body ?? {};
    if (typeof isActive !== "boolean") fail("isActive must be true or false");
    const [updated] = await db
      .update(peptides)
      .set({ isActive, ...(isActive ? { startDate: parseDate(startDate, "Start date") } : {}) })
      .where(and(eq(peptides.id, Number(req.params.id)), eq(peptides.userId, req.user.id)))
      .returning({ id: peptides.id });
    if (!updated) fail("Peptide not found", 404);
    res.json(updated);
  } catch (err) {
    handleError(res, err, "update the peptide");
  }
});

// DELETE /api/peptides/:id - with all its vials and doses.
peptidesRouter.delete("/:id", async (req, res) => {
  try {
    const deleted = await db
      .delete(peptides)
      .where(and(eq(peptides.id, Number(req.params.id)), eq(peptides.userId, req.user.id)))
      .returning({ id: peptides.id });
    if (deleted.length === 0) fail("Peptide not found", 404);
    res.status(204).send();
  } catch (err) {
    handleError(res, err, "delete the peptide");
  }
});

// POST /api/peptides/:id/vials { vial, doseMg } - start a new vial, which
// becomes the one in use.
peptidesRouter.post("/:id/vials", async (req, res) => {
  try {
    const peptideId = Number(req.params.id);
    const vial = parseVial(req.body?.vial);
    const doseMg = String(parseNumber(req.body?.doseMg, "Dose in mg", 10000));
    const id = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(peptides)
        .set({ doseMg })
        .where(and(eq(peptides.id, peptideId), eq(peptides.userId, req.user.id)))
        .returning();
      if (!updated) fail("Peptide not found", 404);
      const [created] = await tx
        .insert(peptideVials)
        .values({ ...vial.values, peptideId, untrackedUnits: vial.untracked(0) ?? "0" })
        .returning({ id: peptideVials.id });
      return created.id;
    });
    res.status(201).json({ id });
  } catch (err) {
    handleError(res, err, "save the vial");
  }
});

// DELETE /api/peptides/vials/:id - undo a vial added by mistake, which puts
// the previous one back in use.
peptidesRouter.delete("/vials/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.transaction(async (tx) => {
      const vial = await tx.query.peptideVials.findFirst({
        where: and(eq(peptideVials.id, id), ownVials(req.user.id)),
        with: { doses: true },
      });
      if (!vial) fail("Vial not found", 404);
      if (vial.doses.length > 0) fail("This vial has doses logged from it", 409);
      const siblings = await tx.query.peptideVials.findMany({ where: eq(peptideVials.peptideId, vial.peptideId) });
      if (siblings.length === 1) fail("A peptide needs at least one vial", 409);
      await tx.delete(peptideVials).where(eq(peptideVials.id, id));
    });
    res.status(204).send();
  } catch (err) {
    handleError(res, err, "delete the vial");
  }
});
