export type WorkoutType = "Push" | "Pull" | "Legs" | "Upper";
/** Exercises belong to Push, Pull or Legs; "Upper" is only a workout type. */
export type ExerciseType = Exclude<WorkoutType, "Upper">;

export type Exercise = {
  id: number;
  name: string;
  workoutType: WorkoutType;
  isActive: boolean;
  isDefault: boolean;
  defaultOrder: number;
  createdAt: string;
};

export type SetRecord = {
  id: number;
  workoutExerciseId: number;
  setNumber: number;
  weight: string | number;
  /** null = pre-filled from last session, not done yet */
  reps: number | null;
  createdAt: string;
  estimatedOneRepMax?: number | null;
};

export type WorkoutExercise = {
  id: number;
  workoutId: number;
  exerciseId: number;
  orderIndex: number;
  notes: string | null;
  exercise: Exercise;
  sets: SetRecord[];
};

export type Workout = {
  id: number;
  date: string;
  workoutType: WorkoutType;
  notes: string | null;
  createdAt: string;
  workoutExercises: WorkoutExercise[];
};

export type WorkoutSummary = {
  id: number;
  date: string;
  workoutType: WorkoutType;
  notes: string | null;
  exerciseCount: number;
  setCount: number;
  totalVolume: number;
  exerciseNames: string[];
};

export type WeightEntry = {
  id: number;
  date: string;
  weight: string | number;
  notes: string | null;
  createdAt: string;
};

export type LastPerformance = {
  lastWorkout: { date: string; sets: SetRecord[] } | null;
  suggestion: { basedOn: { weight: number; reps: number }; suggestion: string } | null;
  allTimeBest: { weight: number; oneRepMax: number } | null;
};

export type DashboardStats = {
  weight: {
    current: number | null;
    starting: number | null;
    change: number | null;
    history: { date: string; weight: number; rollingAverage: number }[];
  };
  workouts: {
    total: number;
    thisWeek: number;
    thisMonth: number;
    frequencyByType: Record<WorkoutType, number>;
    recent: {
      id: number;
      date: string;
      workoutType: WorkoutType;
      exerciseNames: string[];
      totalVolume: number;
    }[];
  };
};

export type ExerciseStats = {
  exercise: Exercise;
  bestWeight: number;
  bestReps: number;
  bestOneRepMax: number;
  bestOneRepMaxDate: string | null;
  progression: {
    date: string;
    workoutId: number;
    volume: number;
    topWeight: number;
    topReps: number;
    estimatedOneRepMax: number;
    sets: { weight: number; reps: number }[];
  }[];
};

export type PrRecord = {
  exercise: { id: number; name: string; workoutType: WorkoutType };
  bestWeight: number;
  bestWeightDate: string;
  bestReps: number;
  bestRepsDate: string;
  bestOneRepMax: number;
  bestOneRepMaxDate: string;
};

export type CsvRowResult<T> = {
  row: number;
  data: T | null;
  valid: boolean;
  error: string | null;
  isDuplicate?: boolean;
};

export type CsvPreviewResponse<T> = {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  results: CsvRowResult<T>[];
};

// --- Nutrition ---
export type Meal = "breakfast" | "lunch" | "dinner" | "snack";
export type AmountUnit = "serving" | "g";

/** Per-serving facts. fiber/sugar null = unknown. */
export type Facts = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  sugar: number | null;
};

/** A saved food (numeric columns arrive as strings). */
export type Food = {
  id: number;
  name: string;
  brand: string | null;
  barcode: string | null;
  source: "manual" | "open_food_facts";
  servingLabel: string;
  servingGrams: string | null;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string | null;
  sugar: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
};

export type RecentFood = Food & {
  lastUse: { amount: number; unit: AmountUnit; meal: Meal } | null;
};

/** Values for creating/editing a food (form state / API body). */
export type FoodInput = Facts & {
  name: string;
  brand: string | null;
  barcode: string | null;
  source: "manual" | "open_food_facts";
  servingLabel: string;
  servingGrams: number | null;
  isFavorite?: boolean;
};

/** An unsaved food from Open Food Facts, to review before saving. */
export type FoodDraft = Omit<FoodInput, "isFavorite"> & {
  source: "open_food_facts";
  incomplete: boolean;
  existingFoodId?: number | null;
};

export type FoodEntry = {
  id: number;
  date: string;
  meal: Meal;
  foodId: number | null;
  foodName: string;
  amount: string;
  unit: AmountUnit;
  servings: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string | null;
  sugar: string | null;
  createdAt: string;
  /** The food's current serving info (null if the food was deleted). */
  food: { servingLabel: string; servingGrams: string | null } | null;
};

export type NutritionGoals = {
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fiber: number | null;
};

export type NutritionDay = {
  date: string;
  meals: { meal: Meal; entries: FoodEntry[]; totals: Facts }[];
  totals: Facts;
  goals: NutritionGoals | null;
};

export type BarcodeResult =
  | { found: "local"; food: Food }
  | { found: "online"; draft: FoodDraft };

export type NutritionTrendPoint = {
  date: string;
  calories: number | null;
  caloriesAvg: number | null;
  weight: number | null;
  weightAvg: number | null;
};
