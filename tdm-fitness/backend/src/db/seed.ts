// dotenv must load before client.js is imported, since client.js reads
// process.env.DATABASE_URL at module-load time.
import "dotenv/config";
import { db } from "./client.js";
import { exercises, goals, foods } from "./schema.js";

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

  console.log("Seeding nutrition data...");

  // Seed goals
  const existingGoals = await db.query.goals.findFirst({
    where: (g, { eq }) => eq(g.id, 1),
  });

  if (!existingGoals) {
    await db.insert(goals).values({
      id: 1,
      calories: "2000",
      protein: "150",
      fat: "65",
      carbs: "250",
    });
    console.log("  added: nutrition goals");
  }

  // Seed foods
  const existingFoods = await db.query.foods.findFirst({
    where: (f, { eq }) => eq(f.name, "Chicken Breast"),
  });

  if (!existingFoods) {
    await db.insert(foods).values({
      name: "Chicken Breast",
      source: "custom",
      barcode: "1234567890123",
      baseUnit: "g",
      servingSize: "100",
      calories: "165",
      protein: "31",
      fat: "3.6",
      carbs: "0",
    });
    console.log("  added: Chicken Breast");
  }

  console.log("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
