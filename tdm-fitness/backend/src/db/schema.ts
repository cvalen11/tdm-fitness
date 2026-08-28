import {
  pgTable,
  serial,
  varchar,
  text,
  date,
  timestamp,
  integer,
  numeric,
  boolean,
  pgEnum,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const workoutTypeEnum = pgEnum("workout_type", ["Push", "Pull", "Legs"]);
export const baseUnitEnum = pgEnum("base_unit", ["g", "ml"]);
export const mealTypeEnum = pgEnum("meal_type", ["breakfast", "lunch", "dinner", "snack", "other"]);
export const foodSourceEnum = pgEnum("food_source", ["custom", "open_food_facts"]);

// --- Exercise library ---
export const exercises = pgTable("exercises", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  workoutType: workoutTypeEnum("workout_type").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Workouts ---
export const workouts = pgTable("workouts", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  workoutType: workoutTypeEnum("workout_type").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Workout <-> Exercise join table ---
export const workoutExercises = pgTable("workout_exercises", {
  id: serial("id").primaryKey(),
  workoutId: integer("workout_id")
    .notNull()
    .references(() => workouts.id, { onDelete: "cascade" }),
  exerciseId: integer("exercise_id")
    .notNull()
    .references(() => exercises.id, { onDelete: "restrict" }),
  orderIndex: integer("order_index").notNull().default(0),
});

// --- Sets ---
export const sets = pgTable("sets", {
  id: serial("id").primaryKey(),
  workoutExerciseId: integer("workout_exercise_id")
    .notNull()
    .references(() => workoutExercises.id, { onDelete: "cascade" }),
  setNumber: integer("set_number").notNull(),
  weight: numeric("weight", { precision: 6, scale: 2 }).notNull(),
  reps: integer("reps").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Weight tracking ---
export const weightEntries = pgTable("weight_entries", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  weight: numeric("weight", { precision: 5, scale: 2 }).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Nutrition System ---

export const foods = pgTable("foods", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  source: foodSourceEnum("source").notNull().default("custom"),
  barcode: varchar("barcode", { length: 100 }),
  baseUnit: baseUnitEnum("base_unit").notNull().default("g"),
  servingSize: numeric("serving_size", { precision: 10, scale: 2 }).notNull().default("100" as const),
  servingDescription: varchar("serving_description", { length: 50 }),
  // Nutrition per 100 units of base_unit (g or ml)
  calories: numeric("calories", { precision: 10, scale: 2 }).notNull().default("0" as const),
  protein: numeric("protein", { precision: 10, scale: 2 }).notNull().default("0" as const),
  fat: numeric("fat", { precision: 10, scale: 2 }).notNull().default("0" as const),
  carbs: numeric("carbs", { precision: 10, scale: 2 }).notNull().default("0" as const),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const foodEntries = pgTable("food_entries", {
  id: serial("id").primaryKey(),
  foodId: integer("food_id")
    .notNull()
    .references(() => foods.id, { onDelete: "restrict" }),
  quantity: numeric("quantity", { precision: 10, scale: 2 }).notNull(),
  unit: varchar("unit", { length: 20 }).notNull(), // e.g., "piece", "gram", "serving"
  mealType: mealTypeEnum("meal_type").notNull().default("other"),
  notes: text("notes"),
  // Snapshots are calculated at time of entry
  snapshotCalories: numeric("snapshot_calories", { precision: 10, scale: 2 }).notNull(),
  snapshotProtein: numeric("snapshot_protein", { precision: 10, scale: 2 }).notNull(),
  snapshotFat: numeric("snapshot_fat", { precision: 10, scale: 2 }).notNull(),
  snapshotCarbs: numeric("snapshot_carbs", { precision: 10, scale: 2 }).notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
}, (t) => ({
  uniqueEntry: uniqueIndex("unique_entry").on(t.foodId, t.quantity, t.unit, t.mealType),
}));

export const goals = pgTable("goals", {
  id: integer("id").primaryKey().default(1),
  calories: numeric("calories", { precision: 10, scale: 2 }).notNull(),
  protein: numeric("protein", { precision: 10, scale: 2 }).notNull(),
  fat: numeric("fat", { precision: 10, scale: 2 }).notNull(),
  carbs: numeric("carbs", { precision: 10, scale: 2 }).notNull(),
});

// --- Relations ---

export const exercisesRelations = relations(exercises, ({ many }) => ({
  workoutExercises: many(workoutExercises),
}));

export const workoutsRelations = relations(workouts, ({ many }) => ({
  workoutExercises: many(workoutExercises),
}));

export const workoutExercisesRelations = relations(workoutExercises, ({ one, many }) => ({
  workout: one(workouts, {
    fields: [workoutExercises.workoutId],
    references: [workouts.id],
  }),
  exercise: one(exercises, {
    fields: [workoutExercises.exerciseId],
    references: [exercises.id],
  }),
  sets: many(sets),
}));

export const setsRelations = relations(sets, ({ one }) => ({
  workoutExercise: one(workoutExercises, {
    fields: [sets.workoutExerciseId],
    references: [workoutExercises.id],
  }),
}));

export const foodsRelations = relations(foods, ({ many }) => ({
  entries: many(foodEntries),
}));

export const foodEntriesRelations = relations(foodEntries, ({ one }) => ({
  food: one(foods, {
    fields: [foodEntries.foodId],
    references: [foods.id],
  }),
}));
