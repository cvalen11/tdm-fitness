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
  /** null = still open */
  finishedAt: string | null;
  workoutExercises: WorkoutExercise[];
};

export type WorkoutSummary = {
  id: number;
  date: string;
  workoutType: WorkoutType;
  notes: string | null;
  isOpen: boolean;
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
  /** bodyweightReps: most reps in a set with no added weight */
  allTimeBest: { weight: number; oneRepMax: number; bodyweightReps: number } | null;
};

export type User = { id: number; username: string; isAdmin: boolean };

export type AuthStatus = {
  user: User | null;
  /** the owner hasn't created their account yet */
  needsSetup: boolean;
};

/** Only the owner can fetch this. */
export type People = {
  users: (User & { createdAt: string })[];
  /** links nobody has used yet */
  invites: { id: number; createdAt: string; expiresAt: string }[];
};

/** The token goes after /join# and can't be fetched again. */
export type AccountLink = { token: string; expiresAt: string };

export type Settings = {
  /** workouts per week */
  weeklyGoal: number;
  /** 0 = rest timer off */
  restSeconds: number;
  barWeight: number;
};

export type Streak = { current: number; best: number; thisWeek: number; weeklyGoal: number };

export type Milestone = {
  id: string;
  group: string;
  title: string;
  detail: string;
  target: number;
  progress: number;
  achievedOn: string | null;
  workoutId: number | null;
};

export type WorkoutResult = {
  id: number;
  date: string;
  workoutType: WorkoutType;
  durationMinutes: number | null;
  setsDone: number;
  setsPlanned: number;
  volume: number;
  previous: { date: string; volume: number } | null;
  prs: {
    exerciseId: number;
    name: string;
    kind: "weight" | "oneRepMax" | "reps";
    value: number;
    previous: number;
  }[];
  exercises: {
    exerciseId: number;
    name: string;
    sets: { weight: number; reps: number }[];
    isFirstTime: boolean;
  }[];
  milestones: Milestone[];
  weeklyGoal: number;
  streak: Omit<Streak, "weeklyGoal">;
};

export type ProgressStats = {
  streak: Streak;
  totals: { workouts: number; volume: number; comparison: string | null };
  /** One item per workout, oldest first. */
  days: { id: number; date: string; workoutType: WorkoutType }[];
  milestones: Milestone[];
  years: number[];
};

export type YearReview = {
  year: number;
  workouts: number;
  daysTrained: number;
  sets: number;
  reps: number;
  volume: number;
  comparison: string | null;
  prCount: number;
  /** Workouts per month, January first. */
  byMonth: number[];
  /** day 0 = Sunday */
  topWeekday: { day: number; workouts: number } | null;
  favoriteExercise: { name: string; sets: number } | null;
  bestStreakWeeks: number;
  bestLifts: { exerciseId: number; name: string; bestWeight: number; oneRepMax: number; gain: number }[];
  weightChange: number | null;
  foodDays: number;
};

export type SavedMeal = { id: number; name: string; itemNames: string[]; totals: Facts };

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
    open: { id: number; date: string; workoutType: WorkoutType; setsDone: number } | null;
    upNext: { workoutType: WorkoutType; lastDate: string; daysAgo: number } | null;
  };
  streak: Streak;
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

// --- Cardio and progressions ---
export type Activity =
  | "sprints"
  | "jogging"
  | "stairmaster"
  | "elliptical"
  | "bike"
  | "rowing"
  | "incline_walk";

/** What a cardio session records besides its time. Which ones depends on the activity. */
export type CardioDetails = {
  /** Miles, except meters for rowing and yards per sprint for sprints. */
  distance: number | null;
  level: number | null;
  floors: number | null;
  speed: number | null;
  incline: number | null;
  rounds: number | null;
  workSeconds: number | null;
  restSeconds: number | null;
  bestSeconds: number | null;
};

export type CardioInput = CardioDetails & {
  date: string;
  activity: Activity;
  durationSeconds: number;
  /** 1 = easy … 4 = all out */
  effort: number | null;
  heartRate: number | null;
  calories: number | null;
  notes: string | null;
};
export type CardioSession = CardioInput & { id: number };

export type MetricInfo = {
  key: string;
  label: string;
  unit: string;
  /** time = seconds, shown as m:ss */
  format: "time" | "number";
  lowerIsBetter: boolean;
};
/** Points are oldest first. detail = e.g. the set behind an estimated max. */
export type MetricSeries = MetricInfo & {
  points: { id: number; date: string; value: number; detail?: string }[];
};

export type CardioStats = {
  activity: Activity;
  name: string;
  metrics: MetricSeries[];
  /** Oldest first. */
  sessions: CardioSession[];
};

/** One exercise or cardio activity: exactly one of exerciseId/activity is set. */
export type Progression = {
  id: string;
  exerciseId: number | null;
  activity: Activity | null;
  name: string;
  group: ExerciseType | "Cardio";
  metric: MetricInfo;
  first: number;
  latest: number;
  best: number;
  /** Positive = better. Null after a single session. */
  percent: number | null;
  status: "new" | "paused" | "climbing" | "returning" | "steady" | "stalled";
  /** Not counting breaks. */
  weeksSinceBest: number;
  lastDone: string;
  values: number[];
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

/** Numbers a photo can't pin down: the likely value and what it could be. */
export type NutrientRange = { low: number; likely: number; high: number };

export type EstimatedItem = {
  name: string;
  portion: string;
  /** Likely weight; the ranges below are for this many grams. */
  grams: number;
  calories: NutrientRange;
  protein: NutrientRange;
  carbs: NutrientRange;
  fat: NutrientRange;
};

/** Gemini's estimate of a plate. No items = no food in the photo. */
export type MealEstimate = { items: EstimatedItem[]; notes: string };

export type NutritionTrendPoint = {
  date: string;
  calories: number | null;
  caloriesAvg: number | null;
  weight: number | null;
  weightAvg: number | null;
};

// --- Peptides ---
export type VialComponent = { name: string; mg: number };
export type PeptideSchedule = "none" | "interval" | "weekdays";

export type PeptideVial = {
  id: number;
  /** One for a single peptide, several for a blend. */
  components: VialComponent[];
  waterMl: number;
  mixedOn: string;
  totalMg: number;
  totalUnits: number;
  unitsLeft: number;
  doseCount: number;
};

export type Peptide = {
  id: number;
  name: string;
  /** Usual dose over the whole vial: for a blend, all its peptides together. */
  doseMg: number;
  schedule: PeptideSchedule;
  intervalDays: number | null;
  /** 0 = Sunday ... 6 = Saturday */
  weekdays: number[];
  startDate: string;
  isActive: boolean;
  nextDue: string | null;
  daysLate: number;
  lastDose: string | null;
  /** Newest first: the first one is the vial in use. */
  vials: PeptideVial[];
};

export type PeptideInput = Pick<
  Peptide,
  "name" | "doseMg" | "schedule" | "intervalDays" | "weekdays" | "startDate"
>;

export type VialInput = Pick<PeptideVial, "components" | "waterMl" | "mixedOn"> & {
  /** Left out: the count stays as the logged doses make it. */
  unitsLeft?: number;
};

export type PeptideDose = {
  id: number;
  date: string;
  peptideId: number;
  vialId: number;
  units: number;
  mg: number;
  parts: VialComponent[];
  notes: string | null;
};

export type PeptideDoseInput = { vialId: number; date: string; units: number; notes: string | null };

export type PeptideCalendar = {
  doses: PeptideDose[];
  due: { date: string; peptideId: number }[];
  missed: { date: string; peptideId: number }[];
};
