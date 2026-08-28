import type {
  Exercise,
  Workout,
  WorkoutSummary,
  WeightEntry,
  LastPerformance,
  DashboardStats,
  ExerciseStats,
  PrRecord,
  WorkoutType,
  CsvPreviewResponse,
  Food,
  BarcodeResult,
  NutritionGoals,
  FoodEntry,
} from "./types";

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // --- Exercises ---
  listExercises: (includeInactive = false) =>
    request<Exercise[]>(`/exercises${includeInactive ? "?includeInactive=true" : ""}`),
  createExercise: (data: { name: string; workoutType: WorkoutType }) =>
    request<Exercise>("/exercises", { method: "POST", body: JSON.stringify(data) }),
  updateExercise: (id: number, data: Partial<{ name: string; workoutType: WorkoutType; isActive: boolean }>) =>
    request<Exercise>(`/exercises/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteExercise: (id: number) => request<void>(`/exercises/${id}`, { method: "DELETE" }),
  lastPerformance: (exerciseId: number, excludeWorkoutId?: number) =>
    request<LastPerformance>(
      `/exercises/${exerciseId}/last-performance${
        excludeWorkoutId ? `?excludeWorkoutId=${excludeWorkoutId}` : ""
      }`
    ),

  // --- Workouts ---
  listWorkouts: () => request<WorkoutSummary[]>("/workouts"),
  getWorkout: (id: number) => request<Workout>(`/workouts/${id}`),
  createWorkout: (data: { date: string; workoutType: WorkoutType; notes?: string }) =>
    request<Workout>("/workouts", { method: "POST", body: JSON.stringify(data) }),
  updateWorkout: (id: number, data: Partial<{ date: string; workoutType: WorkoutType; notes: string }>) =>
    request<Workout>(`/workouts/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteWorkout: (id: number) => request<void>(`/workouts/${id}`, { method: "DELETE" }),

  addExerciseToWorkout: (workoutId: number, exerciseId: number) =>
    request(`/workouts/${workoutId}/exercises`, {
      method: "POST",
      body: JSON.stringify({ exerciseId }),
    }),
  removeExerciseFromWorkout: (workoutExerciseId: number) =>
    request<void>(`/workouts/exercises/${workoutExerciseId}`, { method: "DELETE" }),

  addSet: (workoutExerciseId: number, weight: number, reps: number) =>
    request(`/workouts/exercises/${workoutExerciseId}/sets`, {
      method: "POST",
      body: JSON.stringify({ weight, reps }),
    }),
  updateSet: (setId: number, data: Partial<{ weight: number; reps: number }>) =>
    request(`/workouts/sets/${setId}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteSet: (setId: number) => request<void>(`/workouts/sets/${setId}`, { method: "DELETE" }),

// ... previous imports ...
  // --- Weight ---
  listWeight: () => request<WeightEntry[]>("/weight"),
  createWeightEntry: (data: { date: string; weight: number; notes?: string }) =>
    request<WeightEntry>("/weight", { method: "POST", body: JSON.stringify(data) }),
  updateWeightEntry: (id: number, data: Partial<{ date: string; weight: number; notes: string }>) =>
    request<WeightEntry>(`/weight/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteWeightEntry: (id: number) => request<void>(`/weight/${id}`, { method: "DELETE" }),

  // --- Nutrition ---
  listFoods: () => request<Food[]>("/foods"),
  getFood: (id: number) => request<Food>(`/foods/${id}`),
  createFood: (data: Food) =>
    request<Food>("/foods", { method: "POST", body: JSON.stringify(data) }),
  getBarcode: (barcode: string) =>
    request<BarcodeResult>(`/barcode/${barcode}`),
  getGoals: () => request<NutritionGoals>("/goals"),
  listEntries: () => request<FoodEntry[]>("/entries"),
  createEntry: (data: Omit<FoodEntry, 'id' | 'timestamp'>) =>
    request<FoodEntry>("/entries", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // --- Stats ---
  dashboard: () => request<DashboardStats>("/stats/dashboard"),
// ... rest of file
  exerciseStats: (exerciseId: number) => request<ExerciseStats>(`/stats/exercise/${exerciseId}`),
  prs: () => request<PrRecord[]>("/stats/prs"),

  // --- CSV import ---
  previewWeightCsv: (csv: string) =>
    request<CsvPreviewResponse<{ date: string; weight: number; notes: string | null }>>(
      "/import/weight/preview",
      { method: "POST", body: JSON.stringify({ csv }) }
    ),
  commitWeightCsv: (csv: string, skipDuplicates = true) =>
    request<{ imported: number; skipped: number }>("/import/weight/commit", {
      method: "POST",
      body: JSON.stringify({ csv, skipDuplicates }),
    }),
  previewWorkoutCsv: (csv: string) =>
    request<
      CsvPreviewResponse<{
        date: string;
        workoutType: WorkoutType;
        exerciseName: string;
        setNumber: number;
        weight: number;
        reps: number;
        notes: string | null;
      }>
    >("/import/workouts/preview", { method: "POST", body: JSON.stringify({ csv }) }),
  commitWorkoutCsv: (csv: string, skipDuplicates = true) =>
    request<{ workoutsCreated: number; setsImported: number; skipped: number }>(
      "/import/workouts/commit",
      { method: "POST", body: JSON.stringify({ csv, skipDuplicates }) }
    ),
  previewFoodCsv: (csv: string) =>
    request<CsvPreviewResponse<{
      name: string;
      source: "custom" | "open_food_facts";
      barcode: string;
      baseUnit: "g" | "ml";
      servingSize: number;
      servingDescription: string | null;
      calories: number;
      protein: number;
      fat: number;
      carbs: number;
    }>>(
      "/import/food/preview",
      { method: "POST", body: JSON.stringify({ csv }) }
    ),
  commitFoodCsv: (csv: string, skipDuplicates = true) =>
    request<{ imported: number; skipped: number }>(
      "/import/food/commit",
      { method: "POST", body: JSON.stringify({ csv, skipDuplicates }) }
    ),
};

export { ApiError };
