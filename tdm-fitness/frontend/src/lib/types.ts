export type WorkoutType = "Push" | "Pull" | "Legs";

export type Exercise = {
  id: number;
  name: string;
  workoutType: WorkoutType;
  isActive: boolean;
  createdAt: string;
};

export type SetRecord = {
  id: number;
  workoutExerciseId: number;
  setNumber: number;
  weight: string | number;
  reps: number;
  createdAt: string;
  estimatedOneRepMax?: number;
};

export type WorkoutExercise = {
  id: number;
  workoutId: number;
  exerciseId: number;
  orderIndex: number;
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
