// dotenv must load before client.js is imported, since client.js reads
// process.env.DATABASE_URL at module-load time.
import "dotenv/config";
import { db } from "./client.js";
import { exercises } from "./schema.js";

const seedExercises: { name: string; workoutType: "Push" | "Pull" | "Legs" }[] = [
  // Push
  { name: "Bench Press", workoutType: "Push" },
  { name: "Overhead Press", workoutType: "Push" },
  { name: "Incline Press", workoutType: "Push" },
  { name: "Lateral Raises", workoutType: "Push" },
  { name: "Tricep Pushdowns", workoutType: "Push" },
  // Pull
  { name: "Weighted Pull Ups", workoutType: "Pull" },
  { name: "Bent Over Rows", workoutType: "Pull" },
  { name: "Dumbbell Rows", workoutType: "Pull" },
  { name: "Face Pulls", workoutType: "Pull" },
  { name: "Curls", workoutType: "Pull" },
  // Legs
  { name: "Squats", workoutType: "Legs" },
  { name: "RDLs", workoutType: "Legs" },
  { name: "Leg Extensions", workoutType: "Legs" },
  { name: "Hamstring Curls", workoutType: "Legs" },
  { name: "Hip Thrusts", workoutType: "Legs" },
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
