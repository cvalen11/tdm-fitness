export type Food = {
  id: number;
  name: string;
  source: "custom" | "open_food_facts";
  barcode: string | null;
  baseUnit: "g" | "ml";
  servingSize: number;
  servingDescription: string | null;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  createdAt: string;
};

export type FoodEntry = {
  id: number;
  foodId: number;
  quantity: number;
  unit: string;
  mealType: "breakfast" | "lunch" | "dinner" | "snack" | "other";
  notes: string | null;
  timestamp: string;
};

export type NutritionGoals = {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
};

export type BarcodeResult = {
  source: "local" | "open_food_facts";
  data: Food;
};

// --- Exercise Types ---
export type Exercise = {
  id: number;
  name: string;
  workoutType: "Push" | "Pull" | "Legs";
  isActive: boolean;
  createdAt: string;
};

export type Workout = {
  id: number;
  date: string;
  workoutType: "Push" | "Pull" | "Legs";
  notes: string | null;
  createdAt: string;
  workoutExercises?: WorkoutExercise[];
};

export type WorkoutSummary = {
  id: number;
  date: string;
  workoutType: "Push" | "Pull" | "Legs";
  notes?: string | null;
  exerciseNames?: string[];
  exerciseCount?: number;
  setCount?: number;
  totalVolume?: number;
};

export type WeightEntry = {
  id: number;
  date: string;
  weight: string;
  notes: string | null;
  createdAt: string;
};

export type LastPerformance = {
  exerciseId: number;
  exerciseName: string;
  workoutType: string;
  bestWeight: number;
  bestWeightDate: string;
  bestReps: number;
  bestRepsDate: string;
  bestOneRepMax: number;
  bestOneRepMaxDate: string;
  suggestion?: {
    basedOn: { weight: number; reps: number };
    suggestion: string;
  };
  lastWorkout?: {
    date: string;
    sets: Array<{ weight: number; reps: number }>;
  };
  allTimeBest?: {
    weight: number;
    oneRepMax: number;
  };
};

export type DashboardStats = {
  weight: {
    current: number | null;
    starting: number | null;
    change: number | null;
    history: Array<{ date: string; weight: number; rollingAverage: number }>;
  };
  workouts: {
    total: number;
    thisWeek: number;
    thisMonth: number;
    frequencyByType: Record<string, number>;
    recent: Array<any>;
    nutrition: {
      date: string;
      calories: number;
      protein: number;
      fat: number;
      carbs: number;
      goal: {
        calories: number;
        protein: number;
        fat: number;
        carbs: number;
      };
      progress: {
        calories: { consumed: number; goal: number; remaining: number };
        protein: { consumed: number; goal: number; remaining: number };
        fat: { consumed: number; goal: number; remaining: number };
        carbs: { consumed: number; goal: number; remaining: number };
      };
    };
  };
};

export type ExerciseStats = {
  exercise: Exercise;
  bestWeight: number;
  bestReps: number;
  bestOneRepMax: number;
  bestOneRepMaxDate: string;
  progression: Array<any>;
};

export type PrRecord = {
  exercise: { id: number; name: string; workoutType: string };
  bestWeight: number;
  bestWeightDate: string;
  bestReps: number;
  bestRepsDate: string;
  bestOneRepMax: number;
  bestOneRepMaxDate: string;
};

export type WorkoutType = "Push" | "Pull" | "Legs";

export type CsvPreviewResponse<T> = {
  headers: string[];
  rows: T[];
  validRows?: T[];
  invalidRows?: T[];
  duplicateRows?: T[];
  results?: any;
};

export type WorkoutExercise = {
  id: number;
  workoutId: number;
  exerciseId: number;
  orderIndex: number;
  sets?: any[];
  exercise?: {
    name: string;
  };
};

export type Set = {
  id: number;
  workoutExerciseId: number;
  setNumber: number;
  weight: string;
  reps: number;
  createdAt: string;
};
