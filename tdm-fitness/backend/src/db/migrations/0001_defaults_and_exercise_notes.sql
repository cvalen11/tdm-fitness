ALTER TABLE "sets" ALTER COLUMN "reps" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "is_default" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "exercises" ADD COLUMN "default_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "workout_exercises" ADD COLUMN "notes" text;--> statement-breakpoint
-- Rename library exercises to the names used in the default lists. Guarded
-- so a rename never creates a duplicate if the new name already exists.
UPDATE "exercises" e SET "name" = r.new_name
FROM (VALUES
  ('Overhead Press', 'Shoulder Press', 'Push'),
  ('Tricep Pushdowns', 'Tricep Extensions', 'Push'),
  ('Squats', 'Squat', 'Legs'),
  ('RDLs', 'RDL', 'Legs'),
  ('Hip Thrusts', 'Hip Thrust', 'Legs'),
  ('Leg Extensions', 'Leg Extension', 'Legs')
) AS r(old_name, new_name, wtype)
WHERE e."name" = r.old_name
  AND e."workout_type" = r.wtype::workout_type
  AND NOT EXISTS (
    SELECT 1 FROM "exercises" x
    WHERE x."name" = r.new_name AND x."workout_type" = r.wtype::workout_type
  );--> statement-breakpoint
INSERT INTO "exercises" ("name", "workout_type")
SELECT n.name, n.wtype::workout_type
FROM (VALUES ('Pulldowns', 'Pull'), ('Low Row', 'Pull'), ('High Row', 'Pull')) AS n(name, wtype)
WHERE NOT EXISTS (
  SELECT 1 FROM "exercises" x
  WHERE x."name" = n.name AND x."workout_type" = n.wtype::workout_type
);--> statement-breakpoint
UPDATE "exercises" e SET "is_default" = true, "default_order" = d.ord
FROM (VALUES
  ('Bench Press', 'Push', 1), ('Incline Press', 'Push', 2), ('Shoulder Press', 'Push', 3),
  ('Tricep Extensions', 'Push', 4), ('Lateral Raises', 'Push', 5),
  ('Pulldowns', 'Pull', 1), ('Low Row', 'Pull', 2), ('High Row', 'Pull', 3),
  ('Curls', 'Pull', 4), ('Face Pulls', 'Pull', 5),
  ('Squat', 'Legs', 1), ('RDL', 'Legs', 2), ('Hip Thrust', 'Legs', 3),
  ('Leg Extension', 'Legs', 4), ('Hamstring Curls', 'Legs', 5)
) AS d(name, wtype, ord)
WHERE e."name" = d.name AND e."workout_type" = d.wtype::workout_type;
