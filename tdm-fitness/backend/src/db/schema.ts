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
  index,
  jsonb,
  primaryKey,
  unique,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// --- Accounts ---
// Every account's data is completely separate. Tables with a user_id belong
// to that user; the rest (sets, vials, ...) belong to whoever owns their
// parent row. Every query must be limited to the signed-in user.
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  // Always lowercase.
  username: varchar("username", { length: 30 }).notNull().unique(),
  // Null = the owner's account before it's been set up (see routes/auth.ts).
  passwordHash: text("password_hash"),
  // The owner: can invite and remove people, but not see their data.
  isAdmin: boolean("is_admin").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

const userId = () =>
  integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

// One row per signed-in browser. Only a hash of the cookie's token is kept,
// so a copy of the database can't be used to sign in. (Called logins because
// a "session" is a workout in this code.)
export const logins = pgTable("logins", {
  tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
  userId: userId(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

// One-time links made by the owner, deleted when used. user_id null = an
// invite to create an account, otherwise a password reset for that user.
export const accountLinks = pgTable("account_links", {
  id: serial("id").primaryKey(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Meal photos estimated per user per day, for the daily limit.
export const photoUsage = pgTable(
  "photo_usage",
  {
    userId: userId(),
    date: date("date").notNull(),
    count: integer("count").notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.userId, t.date] }),
  })
);

// "Upper" is a workout type only (Push + Pull exercises in one session);
// exercises themselves are always Push, Pull or Legs.
export const workoutTypeEnum = pgEnum("workout_type", ["Push", "Pull", "Legs", "Upper"]);

// --- Exercise library ---
// Exercises live as rows, not hard-coded frontend constants, so the list
// can grow/change without a redeploy. Each user has their own library,
// starting from lib/starterExercises.ts. is_active lets us "retire" an
// exercise without breaking historical sets that reference it.
export const exercises = pgTable("exercises", {
  id: serial("id").primaryKey(),
  userId: userId(),
  name: varchar("name", { length: 100 }).notNull(),
  workoutType: workoutTypeEnum("workout_type").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  // Default exercises are added automatically (in default_order) when a
  // workout of this type is started, pre-filled from the last session.
  isDefault: boolean("is_default").notNull().default(false),
  defaultOrder: integer("default_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Workouts ---
// One row per training session.
export const workouts = pgTable("workouts", {
  id: serial("id").primaryKey(),
  userId: userId(),
  date: date("date").notNull(),
  workoutType: workoutTypeEnum("workout_type").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // Null = still open (started, "Finish Workout" not tapped yet), which is
  // what lets the app offer to resume it.
  finishedAt: timestamp("finished_at"),
});

// --- Workout <-> Exercise join table ---
// Lets a workout contain multiple exercises, in a chosen order, while
// keeping exercises reusable across many workouts.
export const workoutExercises = pgTable("workout_exercises", {
  id: serial("id").primaryKey(),
  workoutId: integer("workout_id")
    .notNull()
    .references(() => workouts.id, { onDelete: "cascade" }),
  exerciseId: integer("exercise_id")
    .notNull()
    .references(() => exercises.id, { onDelete: "restrict" }),
  orderIndex: integer("order_index").notNull().default(0),
  notes: text("notes"),
});

// --- Sets ---
// The atomic unit: one row per set, individually editable/deletable.
export const sets = pgTable("sets", {
  id: serial("id").primaryKey(),
  workoutExerciseId: integer("workout_exercise_id")
    .notNull()
    .references(() => workoutExercises.id, { onDelete: "cascade" }),
  setNumber: integer("set_number").notNull(),
  weight: numeric("weight", { precision: 6, scale: 2 }).notNull(),
  // Null = not done yet: sets pre-filled from last session start with
  // last session's weight and blank reps. Stats ignore null-rep sets.
  reps: integer("reps"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Cardio ---
// Optional extra sessions, separate from workouts so they never affect
// "up next", the weekly goal or streaks. Which columns apply depends on the
// activity (see lib/cardio.ts); the rest stay null. Only the time is required.
export const cardioSessions = pgTable(
  "cardio_sessions",
  {
    id: serial("id").primaryKey(),
    userId: userId(),
    date: date("date").notNull(),
    activity: varchar("activity", { length: 30 }).notNull(),
    durationSeconds: integer("duration_seconds").notNull(),
    // Miles, except meters for rowing and yards per sprint for sprints.
    distance: numeric("distance", { precision: 8, scale: 2 }),
    // Machine level or resistance.
    level: numeric("level", { precision: 4, scale: 1 }),
    floors: integer("floors"),
    // mph and percent, as shown on a treadmill.
    speed: numeric("speed", { precision: 4, scale: 1 }),
    incline: numeric("incline", { precision: 4, scale: 1 }),
    rounds: integer("rounds"),
    workSeconds: integer("work_seconds"),
    restSeconds: integer("rest_seconds"),
    bestSeconds: numeric("best_seconds", { precision: 6, scale: 2 }),
    // 1 = easy, 2 = moderate, 3 = hard, 4 = all out.
    effort: integer("effort"),
    heartRate: integer("heart_rate"),
    calories: integer("calories"),
    notes: text("notes"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    userDateIdx: index("cardio_sessions_user_date_idx").on(t.userId, t.date),
  })
);

// --- Weight tracking ---
// Independent of workouts - body weight is logged on its own timeline.
export const weightEntries = pgTable("weight_entries", {
  id: serial("id").primaryKey(),
  userId: userId(),
  date: date("date").notNull(),
  weight: numeric("weight", { precision: 5, scale: 2 }).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// --- Nutrition ---
export const mealEnum = pgEnum("meal", ["breakfast", "lunch", "dinner", "snack"]);
// How a log entry's amount was entered: number of servings, or grams.
export const amountUnitEnum = pgEnum("amount_unit", ["serving", "g"]);
export const foodSourceEnum = pgEnum("food_source", ["manual", "open_food_facts"]);

// Saved foods. Nutrition facts are stored PER SERVING (as on a US label).
// serving_grams is optional: without it a food can only be logged in
// servings, not grams. Scanned/searched foods are saved here so a repeat
// scan is answered locally without going online.
export const foods = pgTable(
  "foods",
  {
    id: serial("id").primaryKey(),
    userId: userId(),
    name: varchar("name", { length: 200 }).notNull(),
    brand: varchar("brand", { length: 200 }),
    barcode: varchar("barcode", { length: 32 }),
    source: foodSourceEnum("source").notNull().default("manual"),
    servingLabel: varchar("serving_label", { length: 100 }).notNull().default("1 serving"),
    servingGrams: numeric("serving_grams", { precision: 7, scale: 2 }),
    calories: numeric("calories", { precision: 7, scale: 2 }).notNull(),
    protein: numeric("protein", { precision: 7, scale: 2 }).notNull().default("0"),
    carbs: numeric("carbs", { precision: 7, scale: 2 }).notNull().default("0"),
    fat: numeric("fat", { precision: 7, scale: 2 }).notNull().default("0"),
    fiber: numeric("fiber", { precision: 7, scale: 2 }),
    sugar: numeric("sugar", { precision: 7, scale: 2 }),
    isFavorite: boolean("is_favorite").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => ({
    userBarcode: unique("foods_user_id_barcode_unique").on(t.userId, t.barcode),
  })
);

// One row per logged food. Name and nutrition are SNAPSHOTS taken when
// logged, so editing or deleting a food never rewrites past days.
export const foodEntries = pgTable(
  "food_entries",
  {
    id: serial("id").primaryKey(),
    userId: userId(),
    date: date("date").notNull(),
    meal: mealEnum("meal").notNull(),
    foodId: integer("food_id").references(() => foods.id, { onDelete: "set null" }),
    foodName: varchar("food_name", { length: 200 }).notNull(),
    amount: numeric("amount", { precision: 8, scale: 2 }).notNull(),
    unit: amountUnitEnum("unit").notNull(),
    servings: numeric("servings", { precision: 8, scale: 3 }).notNull(),
    calories: numeric("calories", { precision: 8, scale: 2 }).notNull(),
    protein: numeric("protein", { precision: 8, scale: 2 }).notNull(),
    carbs: numeric("carbs", { precision: 8, scale: 2 }).notNull(),
    fat: numeric("fat", { precision: 8, scale: 2 }).notNull(),
    fiber: numeric("fiber", { precision: 8, scale: 2 }),
    sugar: numeric("sugar", { precision: 8, scale: 2 }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    userDateIdx: index("food_entries_user_date_idx").on(t.userId, t.date),
  })
);

// One row per user of daily targets. Null = no target for that value.
export const nutritionGoals = pgTable("nutrition_goals", {
  userId: userId().primaryKey(),
  calories: integer("calories"),
  protein: integer("protein"),
  carbs: integer("carbs"),
  fat: integer("fat"),
  fiber: integer("fiber"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Saved meals: a named group of foods that can be logged in one tap. Each
// item is copied from a log entry; facts are its snapshot, used only if the
// food itself has since been deleted.
export const savedMeals = pgTable("saved_meals", {
  id: serial("id").primaryKey(),
  userId: userId(),
  name: varchar("name", { length: 100 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const savedMealItems = pgTable("saved_meal_items", {
  id: serial("id").primaryKey(),
  savedMealId: integer("saved_meal_id")
    .notNull()
    .references(() => savedMeals.id, { onDelete: "cascade" }),
  foodId: integer("food_id").references(() => foods.id, { onDelete: "set null" }),
  foodName: varchar("food_name", { length: 200 }).notNull(),
  amount: numeric("amount", { precision: 8, scale: 2 }).notNull(),
  unit: amountUnitEnum("unit").notNull(),
  servings: numeric("servings", { precision: 8, scale: 3 }).notNull(),
  calories: numeric("calories", { precision: 8, scale: 2 }).notNull(),
  protein: numeric("protein", { precision: 8, scale: 2 }).notNull(),
  carbs: numeric("carbs", { precision: 8, scale: 2 }).notNull(),
  fat: numeric("fat", { precision: 8, scale: 2 }).notNull(),
  fiber: numeric("fiber", { precision: 8, scale: 2 }),
  sugar: numeric("sugar", { precision: 8, scale: 2 }),
});

// --- Peptides ---
export const peptideScheduleEnum = pgEnum("peptide_schedule", ["none", "interval", "weekdays"]);

export type VialComponent = { name: string; mg: number };

// What is taken, how much and how often. dose_mg is the usual dose, counted
// over the whole vial: for a blend it is all its peptides added together.
export const peptides = pgTable("peptides", {
  id: serial("id").primaryKey(),
  userId: userId(),
  name: varchar("name", { length: 100 }).notNull(),
  doseMg: numeric("dose_mg", { precision: 10, scale: 4 }).notNull(),
  schedule: peptideScheduleEnum("schedule").notNull().default("none"),
  // "interval": a dose every N days, counted from the last dose taken.
  intervalDays: integer("interval_days"),
  // "weekdays": 0 = Sunday ... 6 = Saturday.
  weekdays: integer("weekdays").array().notNull().default([]),
  // Nothing before this day is ever due or missed.
  startDate: date("start_date").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// One row per mixed vial. The newest one of a peptide is the one in use.
export const peptideVials = pgTable("peptide_vials", {
  id: serial("id").primaryKey(),
  peptideId: integer("peptide_id")
    .notNull()
    .references(() => peptides.id, { onDelete: "cascade" }),
  // One entry for a single peptide, several for a blend.
  components: jsonb("components").$type<VialComponent[]>().notNull(),
  waterMl: numeric("water_ml", { precision: 6, scale: 2 }).notNull(),
  // Units gone without a logged dose: used before tracking, spilled, or left
  // in the syringe. Negative when the vial held more than expected.
  untrackedUnits: numeric("untracked_units", { precision: 10, scale: 4 }).notNull().default("0"),
  mixedOn: date("mixed_on").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// One row per dose. Units (1/100 mL) are what was drawn, so they are what is
// stored; the mg are worked out from the vial.
export const peptideDoses = pgTable(
  "peptide_doses",
  {
    id: serial("id").primaryKey(),
    vialId: integer("vial_id")
      .notNull()
      .references(() => peptideVials.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    units: numeric("units", { precision: 10, scale: 4 }).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    dateIdx: index("peptide_doses_date_idx").on(t.date),
  })
);

// --- App settings ---
// One row per user. Defaults live in routes/settings.ts too, for before
// anything has been saved.
export const appSettings = pgTable("app_settings", {
  userId: userId().primaryKey(),
  weeklyGoal: integer("weekly_goal").notNull().default(3),
  restSeconds: integer("rest_seconds").notNull().default(120),
  barWeight: integer("bar_weight").notNull().default(45),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// --- Relations (used by Drizzle's relational query API) ---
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

export const peptidesRelations = relations(peptides, ({ many }) => ({
  vials: many(peptideVials),
}));

export const peptideVialsRelations = relations(peptideVials, ({ one, many }) => ({
  peptide: one(peptides, {
    fields: [peptideVials.peptideId],
    references: [peptides.id],
  }),
  doses: many(peptideDoses),
}));

export const peptideDosesRelations = relations(peptideDoses, ({ one }) => ({
  vial: one(peptideVials, {
    fields: [peptideDoses.vialId],
    references: [peptideVials.id],
  }),
}));

export const savedMealsRelations = relations(savedMeals, ({ many }) => ({
  items: many(savedMealItems),
}));

export const savedMealItemsRelations = relations(savedMealItems, ({ one }) => ({
  savedMeal: one(savedMeals, {
    fields: [savedMealItems.savedMealId],
    references: [savedMeals.id],
  }),
  food: one(foods, {
    fields: [savedMealItems.foodId],
    references: [foods.id],
  }),
}));

export const foodEntriesRelations = relations(foodEntries, ({ one }) => ({
  food: one(foods, {
    fields: [foodEntries.foodId],
    references: [foods.id],
  }),
}));
