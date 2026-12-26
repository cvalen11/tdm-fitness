import { Router } from "express";
import { eq } from "drizzle-orm";
import { parse } from "csv-parse/sync";
import { db } from "../db/client.js";
import { weightEntries, workouts, workoutExercises, sets, exercises } from "../db/schema.js";
import { isIsoDate } from "../lib/validate.js";

export const csvImportRouter = Router();

type RowResult<T> = {
  row: number;
  data: T | null;
  valid: boolean;
  error: string | null;
  isDuplicate?: boolean;
};

// --- Weight CSV: date,weight,notes ---

function validateWeightRows(records: Record<string, string>[]): RowResult<{
  date: string;
  weight: number;
  notes: string | null;
}>[] {
  return records.map((r, i) => {
    const rowNum = i + 2; // +1 for header, +1 for 1-indexing
    const date = (r.date ?? "").trim();
    const weightRaw = (r.weight ?? "").trim();
    const notes = (r.notes ?? "").trim() || null;

    if (!isIsoDate(date)) {
      return { row: rowNum, data: null, valid: false, error: `Invalid date "${date}" (expected YYYY-MM-DD)` };
    }
    const weight = Number(weightRaw);
    if (!weightRaw || Number.isNaN(weight) || weight <= 0) {
      return { row: rowNum, data: null, valid: false, error: `Invalid weight "${weightRaw}"` };
    }

    return { row: rowNum, data: { date, weight, notes }, valid: true, error: null };
  });
}

// POST /api/import/weight/preview - validate only, no writes
csvImportRouter.post("/weight/preview", async (req, res) => {
  try {
    const { csv } = req.body;
    if (typeof csv !== "string" || !csv.trim()) {
      return res.status(400).json({ error: "csv (string) is required in the request body" });
    }

    const records = parse(csv, { columns: true, skip_empty_lines: true, trim: true }) as Record<string, string>[];
    const results = validateWeightRows(records);

    // Flag rows whose date already exists in weight_entries as likely
    // duplicates. Not auto-skipped here - just surfaced for the user to
    // decide on before committing.
    const existingDates = new Set(
      (
        await db
          .select({ date: weightEntries.date })
          .from(weightEntries)
          .where(eq(weightEntries.userId, req.user.id))
      ).map((r) => r.date)
    );
    for (const r of results) {
      if (r.valid && r.data && existingDates.has(r.data.date)) {
        r.isDuplicate = true;
      }
    }

    res.json({
      totalRows: results.length,
      validRows: results.filter((r) => r.valid).length,
      invalidRows: results.filter((r) => !r.valid).length,
      duplicateRows: results.filter((r) => r.isDuplicate).length,
      results,
    });
  } catch (err) {
    console.error("Failed to preview weight CSV:", err);
    res.status(400).json({ error: "Could not parse CSV. Check the file format." });
  }
});

// POST /api/import/weight/commit - insert valid, non-duplicate rows.
// Body: { csv: string, skipDuplicates?: boolean (default true) }
csvImportRouter.post("/weight/commit", async (req, res) => {
  try {
    const { csv, skipDuplicates = true } = req.body;
    if (typeof csv !== "string" || !csv.trim()) {
      return res.status(400).json({ error: "csv (string) is required in the request body" });
    }

    const records = parse(csv, { columns: true, skip_empty_lines: true, trim: true }) as Record<string, string>[];
    const results = validateWeightRows(records);
    const invalid = results.filter((r) => !r.valid);

    if (invalid.length > 0) {
      return res.status(400).json({
        error: "CSV contains invalid rows. Fix or remove them before importing.",
        invalidRows: invalid,
      });
    }

    const existingDates = new Set(
      (
        await db
          .select({ date: weightEntries.date })
          .from(weightEntries)
          .where(eq(weightEntries.userId, req.user.id))
      ).map((r) => r.date)
    );

    let imported = 0;
    let skipped = 0;

    for (const r of results) {
      if (!r.data) continue;
      if (skipDuplicates && existingDates.has(r.data.date)) {
        skipped++;
        continue;
      }
      await db.insert(weightEntries).values({
        userId: req.user.id,
        date: r.data.date,
        weight: String(r.data.weight),
        notes: r.data.notes,
      });
      imported++;
    }

    res.json({ imported, skipped });
  } catch (err) {
    console.error("Failed to commit weight CSV:", err);
    res.status(400).json({ error: "Could not parse CSV. Check the file format." });
  }
});

// --- Workout CSV: date,workout_type,exercise,set_number,weight,reps,notes ---

type WorkoutCsvRow = {
  date: string;
  workoutType: "Push" | "Pull" | "Legs" | "Upper";
  exerciseName: string;
  setNumber: number;
  weight: number;
  reps: number;
  notes: string | null;
};

async function validateWorkoutRows(
  userId: number,
  records: Record<string, string>[]
): Promise<RowResult<WorkoutCsvRow>[]> {
  const allExercises = await db.select().from(exercises).where(eq(exercises.userId, userId));
  const exerciseByName = new Map(allExercises.map((e) => [e.name.toLowerCase(), e]));

  return records.map((r, i) => {
    const rowNum = i + 2;
    const date = (r.date ?? "").trim();
    const workoutType = (r.workout_type ?? "").trim();
    const exerciseName = (r.exercise ?? "").trim();
    const setNumberRaw = (r.set_number ?? "").trim();
    const weightRaw = (r.weight ?? "").trim();
    const repsRaw = (r.reps ?? "").trim();
    const notes = (r.notes ?? "").trim() || null;

    if (!isIsoDate(date)) {
      return { row: rowNum, data: null, valid: false, error: `Invalid date "${date}"` };
    }
    if (!["Push", "Pull", "Legs", "Upper"].includes(workoutType)) {
      return {
        row: rowNum,
        data: null,
        valid: false,
        error: `Invalid workout_type "${workoutType}" (must be Push, Pull, Legs, or Upper)`,
      };
    }
    if (!exerciseName || !exerciseByName.has(exerciseName.toLowerCase())) {
      return {
        row: rowNum,
        data: null,
        valid: false,
        error: `Unknown exercise "${exerciseName}" - add it to the exercise library first`,
      };
    }
    const setNumber = Number(setNumberRaw);
    if (!Number.isInteger(setNumber) || setNumber < 1) {
      return { row: rowNum, data: null, valid: false, error: `Invalid set_number "${setNumberRaw}"` };
    }
    const weight = Number(weightRaw);
    if (!weightRaw || Number.isNaN(weight) || weight < 0) {
      return { row: rowNum, data: null, valid: false, error: `Invalid weight "${weightRaw}"` };
    }
    const reps = Number(repsRaw);
    if (!Number.isInteger(reps) || reps < 1) {
      return { row: rowNum, data: null, valid: false, error: `Invalid reps "${repsRaw}"` };
    }

    return {
      row: rowNum,
      data: {
        date,
        workoutType: workoutType as "Push" | "Pull" | "Legs" | "Upper",
        exerciseName,
        setNumber,
        weight,
        reps,
        notes,
      },
      valid: true,
      error: null,
    };
  });
}

// POST /api/import/workouts/preview
csvImportRouter.post("/workouts/preview", async (req, res) => {
  try {
    const { csv } = req.body;
    if (typeof csv !== "string" || !csv.trim()) {
      return res.status(400).json({ error: "csv (string) is required in the request body" });
    }

    const records = parse(csv, { columns: true, skip_empty_lines: true, trim: true }) as Record<string, string>[];
    const results = await validateWorkoutRows(req.user.id, records);

    // A "duplicate" here means: a workout already exists on this date with
    // this workout_type, containing this exercise at this exact set_number
    // with this exact weight/reps. Flagged for the user, not auto-skipped.
    const existingWorkouts = await db.query.workouts.findMany({
      where: eq(workouts.userId, req.user.id),
      with: { workoutExercises: { with: { exercise: true, sets: true } } },
    });
    const existingKeys = new Set<string>();
    for (const w of existingWorkouts) {
      for (const we of w.workoutExercises) {
        for (const s of we.sets) {
          existingKeys.add(
            `${w.date}|${w.workoutType}|${we.exercise.name.toLowerCase()}|${s.setNumber}|${Number(s.weight).toFixed(2)}|${s.reps}`
          );
        }
      }
    }

    for (const r of results) {
      if (r.valid && r.data) {
        const key = `${r.data.date}|${r.data.workoutType}|${r.data.exerciseName.toLowerCase()}|${r.data.setNumber}|${Number(r.data.weight).toFixed(2)}|${r.data.reps}`;
        if (existingKeys.has(key)) r.isDuplicate = true;
      }
    }

    res.json({
      totalRows: results.length,
      validRows: results.filter((r) => r.valid).length,
      invalidRows: results.filter((r) => !r.valid).length,
      duplicateRows: results.filter((r) => r.isDuplicate).length,
      results,
    });
  } catch (err) {
    console.error("Failed to preview workout CSV:", err);
    res.status(400).json({ error: "Could not parse CSV. Check the file format." });
  }
});

// POST /api/import/workouts/commit
// Body: { csv: string, skipDuplicates?: boolean (default true) }
//
// Rows are grouped into workouts by (date, workout_type), then each
// group's exercises/sets are created together - mirroring the same
// structure a manually-entered workout would have.
csvImportRouter.post("/workouts/commit", async (req, res) => {
  try {
    const { csv, skipDuplicates = true } = req.body;
    if (typeof csv !== "string" || !csv.trim()) {
      return res.status(400).json({ error: "csv (string) is required in the request body" });
    }

    const records = parse(csv, { columns: true, skip_empty_lines: true, trim: true }) as Record<string, string>[];
    const results = await validateWorkoutRows(req.user.id, records);
    const invalid = results.filter((r) => !r.valid);

    if (invalid.length > 0) {
      return res.status(400).json({
        error: "CSV contains invalid rows. Fix or remove them before importing.",
        invalidRows: invalid,
      });
    }

    const existingWorkouts = await db.query.workouts.findMany({
      where: eq(workouts.userId, req.user.id),
      with: { workoutExercises: { with: { exercise: true, sets: true } } },
    });
    const existingKeys = new Set<string>();
    for (const w of existingWorkouts) {
      for (const we of w.workoutExercises) {
        for (const s of we.sets) {
          existingKeys.add(
            `${w.date}|${w.workoutType}|${we.exercise.name.toLowerCase()}|${s.setNumber}|${Number(s.weight).toFixed(2)}|${s.reps}`
          );
        }
      }
    }

    const allExercises = await db.select().from(exercises).where(eq(exercises.userId, req.user.id));
    const exerciseByName = new Map(allExercises.map((e) => [e.name.toLowerCase(), e]));

    // Group rows by (date, workoutType) -> exerciseName -> [set rows]
    type Group = Map<string, Map<string, WorkoutCsvRow[]>>;
    const groups: Group = new Map();

    let skipped = 0;
    const rowsToImport = results.filter((r) => {
      if (!r.data) return false;
      const key = `${r.data.date}|${r.data.workoutType}|${r.data.exerciseName.toLowerCase()}|${r.data.setNumber}|${Number(r.data.weight).toFixed(2)}|${r.data.reps}`;
      if (skipDuplicates && existingKeys.has(key)) {
        skipped++;
        return false;
      }
      return true;
    });

    for (const r of rowsToImport) {
      const d = r.data!;
      const workoutKey = `${d.date}|${d.workoutType}`;
      if (!groups.has(workoutKey)) groups.set(workoutKey, new Map());
      const exerciseMap = groups.get(workoutKey)!;
      if (!exerciseMap.has(d.exerciseName)) exerciseMap.set(d.exerciseName, []);
      exerciseMap.get(d.exerciseName)!.push(d);
    }

    let workoutsCreated = 0;
    let setsImported = 0;

    await db.transaction(async (tx) => {
      for (const [workoutKey, exerciseMap] of groups) {
        const [date, workoutType] = workoutKey.split("|");

        const [workout] = await tx
          .insert(workouts)
          .values({
            userId: req.user.id,
            date,
            workoutType: workoutType as "Push" | "Pull" | "Legs" | "Upper",
            finishedAt: new Date(),
          })
          .returning();
        workoutsCreated++;

        let orderIndex = 0;
        for (const [exerciseName, rows] of exerciseMap) {
          const exercise = exerciseByName.get(exerciseName.toLowerCase())!;
          const [we] = await tx
            .insert(workoutExercises)
            .values({ workoutId: workout.id, exerciseId: exercise.id, orderIndex: orderIndex++ })
            .returning();

          // Sort by set_number so they're inserted in the right order.
          rows.sort((a, b) => a.setNumber - b.setNumber);
          for (const row of rows) {
            await tx.insert(sets).values({
              workoutExerciseId: we.id,
              setNumber: row.setNumber,
              weight: String(row.weight),
              reps: row.reps,
            });
            setsImported++;
          }
        }
      }
    });

    res.json({ workoutsCreated, setsImported, skipped });
  } catch (err) {
    console.error("Failed to commit workout CSV:", err);
    res.status(400).json({ error: "Could not parse CSV. Check the file format." });
  }
});
