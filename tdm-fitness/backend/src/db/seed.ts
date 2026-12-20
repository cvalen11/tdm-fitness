// dotenv must load before client.js is imported, since client.js reads
// process.env.DATABASE_URL at module-load time.
import "dotenv/config";
import { db } from "./client.js";
import { exercises } from "./schema.js";

// isDefault/defaultOrder: exercises auto-added (in this order) when a
// workout of that type is started. Only applied when a row is first
// inserted - later changes made in the Library page are never overwritten.
type SeedExercise = {
  name: string;
  workoutType: "Push" | "Pull" | "Legs";
  isDefault?: boolean;
  defaultOrder?: number;
};

const seedExercises: SeedExercise[] = [
  // Push
  { name: "Bench Press", workoutType: "Push", isDefault: true, defaultOrder: 1 },
  { name: "Incline Press", workoutType: "Push", isDefault: true, defaultOrder: 2 },
  { name: "Shoulder Press", workoutType: "Push", isDefault: true, defaultOrder: 3 },
  { name: "Tricep Extensions", workoutType: "Push", isDefault: true, defaultOrder: 4 },
  { name: "Lateral Raises", workoutType: "Push", isDefault: true, defaultOrder: 5 },
  // Pull
  { name: "Pulldowns", workoutType: "Pull", isDefault: true, defaultOrder: 1 },
  { name: "Low Row", workoutType: "Pull", isDefault: true, defaultOrder: 2 },
  { name: "High Row", workoutType: "Pull", isDefault: true, defaultOrder: 3 },
  { name: "Curls", workoutType: "Pull", isDefault: true, defaultOrder: 4 },
  { name: "Face Pulls", workoutType: "Pull", isDefault: true, defaultOrder: 5 },
  { name: "Weighted Pull Ups", workoutType: "Pull" },
  { name: "Bent Over Rows", workoutType: "Pull" },
  { name: "Dumbbell Rows", workoutType: "Pull" },
  // Legs
  { name: "Squat", workoutType: "Legs", isDefault: true, defaultOrder: 1 },
  { name: "RDL", workoutType: "Legs", isDefault: true, defaultOrder: 2 },
  { name: "Hip Thrust", workoutType: "Legs", isDefault: true, defaultOrder: 3 },
  { name: "Leg Extension", workoutType: "Legs", isDefault: true, defaultOrder: 4 },
  { name: "Hamstring Curls", workoutType: "Legs", isDefault: true, defaultOrder: 5 },
];

async function main() {
  console.log("Seeding exercise library...");

  for (const ex of seedExercises) {
    const existing = await db.query.exercises.findFirst({
      where: (e, { eq, and }) => and(eq(e.name, ex.name), eq(e.workoutType, ex.workoutType)),
    });

    if (existing) {
      console.log(`  skip (already exists): ${ex.name}`);
      continue;
    }

    await db.insert(exercises).values(ex);
    console.log(`  added: ${ex.name} [${ex.workoutType}]`);
  }

  console.log("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
