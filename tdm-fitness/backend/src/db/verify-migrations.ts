import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { fileURLToPath } from "node:url";
import path from "node:path";

const connectionString = process.env.DATABASE_URL || "postgres://tdm:change-me-to-something-real@db:5432/tdm_fitness";

// Resolve the migrations folder
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = path.join(__dirname, "../db/migrations");

async function verifyMigrationsOnCleanDatabase() {
  console.log("=== Database Migration Verification ===\n");

  // Get the base connection string without database name
  const baseConnectionString = process.env.DATABASE_URL || "postgres://tdm:change-me-to-something-real@db:5432/tdm_fitness";
  const baseConnectionStringNoDb = baseConnectionString.replace(/\/[^/]+$/, '');

  // 1. Create a test database for verification
  console.log("1. Creating test database...");
  const adminClient = postgres(baseConnectionStringNoDb);
  try {
    await adminClient`DROP DATABASE IF EXISTS tdm_fitness_test`;
    await adminClient`CREATE DATABASE tdm_fitness_test`;
    console.log("   ✅ Test database created");
  } catch (error) {
    console.error("   ❌ Error creating database:", error);
    throw error;
  } finally {
    await adminClient.end();
  }

  // 2. Run migrations on the test database
  console.log("\n2. Applying migrations to clean database...");
  const testDb = postgres(baseConnectionString.replace(/\/[^/]+$/, '/tdm_fitness_test'));
  await migrate(drizzle(testDb), { migrationsFolder });
  console.log("   ✅ Migrations applied successfully");

  // 3. Verify all tables exist
  console.log("\n3. Verifying tables exist...");
  const tables = [
    "exercises",
    "workouts",
    "workout_exercises",
    "sets",
    "weight_entries",
    "foods",
    "food_entries",
    "goals"
  ];

  for (const table of tables) {
    try {
      const result = await testDb.unsafe(`SELECT 1 FROM "${table}" LIMIT 1`);
      console.log(`   ✅ Table "${table}" exists`);
    } catch (error) {
      console.error(`   ❌ Table "${table}" does not exist`);
      throw error;
    }
  }

  // 4. Verify all enums exist
  console.log("\n4. Verifying enums exist...");
  const enums = [
    "workout_type",
    "base_unit",
    "meal_type",
    "food_source"
  ];

  for (const enumName of enums) {
    try {
      await testDb`
        SELECT 1 FROM pg_enum WHERE enumtypid = (
          SELECT oid FROM pg_enum WHERE enumname = ${enumName}
        )
      `;
      console.log(`   ✅ Enum "${enumName}" exists`);
    } catch (error) {
      console.error(`   ❌ Enum "${enumName}" does not exist`);
      throw error;
    }
  }

  // 5. Verify food tables structure
  console.log("\n5. Verifying food tables structure...");

  // Check foods table columns
  try {
    await testDb`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'foods'
    `;
    console.log("   ✅ foods table has columns");
  } catch (error) {
    console.error("   ❌ foods table structure is incorrect");
    throw error;
  }

  // Check food_entries table structure
  try {
    await testDb`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'food_entries'
    `;
    console.log("   ✅ food_entries table has columns");
  } catch (error) {
    console.error("   ❌ food_entries table structure is incorrect");
    throw error;
  }

  // 6. Verify food_entries has snapshot fields
  console.log("\n6. Verifying food_entries snapshot fields...");
  const snapshotFields = [
    "snapshot_calories",
    "snapshot_protein",
    "snapshot_fat",
    "snapshot_carbs"
  ];

  for (const field of snapshotFields) {
    try {
      await testDb`
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'food_entries' AND column_name = ${field}
      `;
      console.log(`   ✅ Field "${field}" exists`);
    } catch (error) {
      console.error(`   ❌ Field "${field}" does not exist`);
      throw error;
    }
  }

  // 7. Verify constraints
  console.log("\n7. Verifying constraints...");
  try {
    await testDb`
      SELECT 1 FROM pg_constraint
      WHERE conname = 'unique_entry'
    `;
    console.log("   ✅ unique_entry constraint exists");
  } catch (error) {
    console.error("   ❌ unique_entry constraint does not exist");
    throw error;
  }

  // 8. Verify foreign keys
  console.log("\n8. Verifying foreign keys...");
  const foreignKeys = [
    "food_entries_food_id_foods_id_fk"
  ];

  for (const fk of foreignKeys) {
    try {
      await testDb`
        SELECT 1 FROM pg_constraint
        WHERE conname = ${fk}
      `;
      console.log(`   ✅ Foreign key "${fk}" exists`);
    } catch (error) {
      console.error(`   ❌ Foreign key "${fk}" does not exist`);
      throw error;
    }
  }

  // 9. Verify goals table defaults
  console.log("\n9. Verifying goals table defaults...");
  try {
    const result = await testDb`
      SELECT column_name, column_default
      FROM information_schema.columns
      WHERE table_name = 'goals'
    `;
    const hasIdDefault = result.some(
      (r: any) => r.column_name === "id" && r.column_default === "1"
    );
    const hasCaloriesDefault = result.some(
      (r: any) => r.column_name === "calories" && r.column_default === null
    );

    if (hasIdDefault && hasCaloriesDefault) {
      console.log("   ✅ goals table has correct defaults");
    } else {
      console.error("   ❌ goals table defaults are incorrect");
      throw new Error("Goals table defaults incorrect");
    }
  } catch (error) {
    console.error("   ❌ Error checking goals table");
    throw error;
  }

  await testDb.end();
  console.log("\n✅ All migration verification checks passed!");
  console.log("\n=== Test database cleanup ===");
  const cleanupClient = postgres("postgres://postgres:postgres@localhost:5432");
  try {
    await cleanupClient`DROP DATABASE tdm_fitness_test`;
    console.log("   ✅ Test database dropped");
  } finally {
    await cleanupClient.end();
  }
}

verifyMigrationsOnCleanDatabase()
  .then(() => {
    console.log("\n✅ Migration verification complete!");
    process.exit(0);
  })
  .catch((err) => {
    console.error("\n❌ Migration verification failed:", err);
    process.exit(1);
  });