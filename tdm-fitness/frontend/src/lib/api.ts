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
  RecentFood,
  FoodInput,
  FoodDraft,
  FoodEntry,
  Meal,
  AmountUnit,
  NutritionDay,
  NutritionGoals,
  BarcodeResult,
  NutritionTrendPoint,
  Settings,
  WorkoutResult,
  ProgressStats,
  YearReview,
  SavedMeal,
  MealEstimate,
  Peptide,
  PeptideInput,
  VialInput,
  PeptideCalendar,
  PeptideDoseInput,
  Activity,
  CardioInput,
  CardioSession,
  CardioStats,
  Progression,
  AuthStatus,
  People,
  AccountLink,
} from "./types";

class ApiError extends Error {
  status: number;
  body: Record<string, unknown>;
  constructor(status: number, message: string, body: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

const SIGNED_OUT = "signed-out";

/** Calls back when the server says this browser isn't logged in. Returns the cleanup. */
export function onSignedOut(callback: () => void) {
  window.addEventListener(SIGNED_OUT, callback);
  return () => window.removeEventListener(SIGNED_OUT, callback);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  }).catch(() => {
    throw new Error("Can't reach the server. Check your connection and try again.");
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    // The login page's own calls answer 401 for a wrong password.
    if (res.status === 401 && path !== "/auth/login") window.dispatchEvent(new Event(SIGNED_OUT));
    throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`, body);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // --- Accounts ---
  me: () => request<AuthStatus>("/auth/me"),
  setUp: (data: { username: string; password: string }) =>
    request<void>("/auth/setup", { method: "POST", body: JSON.stringify(data) }),
  logIn: (data: { username: string; password: string }) =>
    request<void>("/auth/login", { method: "POST", body: JSON.stringify(data) }),
  logOut: () => request<void>("/auth/logout", { method: "POST" }),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    request<void>("/auth/password", { method: "POST", body: JSON.stringify(data) }),
  /** username = whose password it resets, or null for an invite. */
  checkLink: (token: string) =>
    request<{ username: string | null }>("/auth/link", { method: "POST", body: JSON.stringify({ token }) }),
  applyLink: (data: { token: string; username: string; password: string }) =>
    request<void>("/auth/link/use", { method: "POST", body: JSON.stringify(data) }),
  people: () => request<People>("/users"),
  createInvite: () => request<AccountLink>("/users/invites", { method: "POST" }),
  cancelInvite: (id: number) => request<void>(`/users/invites/${id}`, { method: "DELETE" }),
  createResetLink: (userId: number) => request<AccountLink>(`/users/${userId}/reset-link`, { method: "POST" }),
  removeUser: (id: number) => request<void>(`/users/${id}`, { method: "DELETE" }),

  // --- Exercises ---
  listExercises: (includeInactive = false) =>
    request<Exercise[]>(`/exercises${includeInactive ? "?includeInactive=true" : ""}`),
  createExercise: (data: { name: string; workoutType: WorkoutType }) =>
    request<Exercise>("/exercises", { method: "POST", body: JSON.stringify(data) }),
  updateExercise: (
    id: number,
    data: Partial<{
      name: string;
      workoutType: WorkoutType;
      isActive: boolean;
      isDefault: boolean;
      defaultOrder: number;
    }>
  ) =>
    request<Exercise>(`/exercises/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteExercise: (id: number) => request<void>(`/exercises/${id}`, { method: "DELETE" }),
  lastPerformance: (exerciseId: number, excludeWorkoutId?: number) =>
    request<LastPerformance>(
      `/exercises/${exerciseId}/last-performance${
        excludeWorkoutId ? `?excludeWorkoutId=${excludeWorkoutId}` : ""
      }`
    ),

  // --- Workouts ---
  listWorkouts: (offset = 0, limit = 30) =>
    request<WorkoutSummary[]>(`/workouts?offset=${offset}&limit=${limit}`),
  getWorkout: (id: number) => request<Workout>(`/workouts/${id}`),
  createWorkout: (data: {
    date: string;
    workoutType: WorkoutType;
    notes?: string;
    /** pre-add the type's default exercises, filled from last session */
    useDefaults?: boolean;
  }) =>
    request<Workout>("/workouts", { method: "POST", body: JSON.stringify(data) }),
  updateWorkout: (id: number, data: Partial<{ date: string; workoutType: WorkoutType; notes: string }>) =>
    request<Workout>(`/workouts/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteWorkout: (id: number) => request<void>(`/workouts/${id}`, { method: "DELETE" }),

  finishWorkout: (id: number) => request<Workout>(`/workouts/${id}/finish`, { method: "POST" }),
  workoutResult: (id: number, today: string) =>
    request<WorkoutResult>(`/workouts/${id}/summary?today=${today}`),

  addExerciseToWorkout: (workoutId: number, exerciseId: number) =>
    request(`/workouts/${workoutId}/exercises`, {
      method: "POST",
      body: JSON.stringify({ exerciseId }),
    }),
  removeExerciseFromWorkout: (workoutExerciseId: number) =>
    request<void>(`/workouts/exercises/${workoutExerciseId}`, { method: "DELETE" }),
  updateWorkoutExerciseNotes: (workoutExerciseId: number, notes: string | null) =>
    request(`/workouts/exercises/${workoutExerciseId}`, {
      method: "PATCH",
      body: JSON.stringify({ notes }),
    }),

  addSet: (workoutExerciseId: number, weight: number, reps: number | null) =>
    request(`/workouts/exercises/${workoutExerciseId}/sets`, {
      method: "POST",
      body: JSON.stringify({ weight, reps }),
    }),
  updateSet: (setId: number, data: Partial<{ weight: number; reps: number | null }>) =>
    request(`/workouts/sets/${setId}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteSet: (setId: number) => request<void>(`/workouts/sets/${setId}`, { method: "DELETE" }),

  // --- Cardio ---
  /** Every session, newest first. */
  listCardio: () => request<CardioSession[]>("/cardio"),
  logCardio: (data: CardioInput) =>
    request<CardioSession>("/cardio", { method: "POST", body: JSON.stringify(data) }),
  updateCardio: (id: number, data: CardioInput) =>
    request<CardioSession>(`/cardio/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteCardio: (id: number) => request<void>(`/cardio/${id}`, { method: "DELETE" }),

  // --- Weight ---
  listWeight: () => request<WeightEntry[]>("/weight"),
  createWeightEntry: (data: { date: string; weight: number; notes?: string }) =>
    request<WeightEntry>("/weight", { method: "POST", body: JSON.stringify(data) }),
  updateWeightEntry: (id: number, data: Partial<{ date: string; weight: number; notes: string }>) =>
    request<WeightEntry>(`/weight/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteWeightEntry: (id: number) => request<void>(`/weight/${id}`, { method: "DELETE" }),

  // --- Stats ---
  /** today = the phone's local date, which decides "this week" and "this month" */
  dashboard: (today: string) => request<DashboardStats>(`/stats/dashboard?today=${today}`),
  exerciseStats: (exerciseId: number) => request<ExerciseStats>(`/stats/exercise/${exerciseId}`),
  progressions: (today: string) => request<Progression[]>(`/stats/progressions?today=${today}`),
  cardioStats: (activity: Activity) => request<CardioStats>(`/stats/cardio/${activity}`),
  prs: () => request<PrRecord[]>("/stats/prs"),
  progress: (today: string) => request<ProgressStats>(`/stats/progress?today=${today}`),
  yearReview: (year: number) => request<YearReview>(`/stats/year/${year}`),

  // --- Settings ---
  settings: () => request<Settings>("/settings"),
  saveSettings: (data: Settings) =>
    request<Settings>("/settings", { method: "PUT", body: JSON.stringify(data) }),

  // --- Peptides ---
  peptides: (today: string) => request<Peptide[]>(`/peptides?today=${today}`),
  peptideCalendar: (from: string, to: string, today: string) =>
    request<PeptideCalendar>(`/peptides/calendar?from=${from}&to=${to}&today=${today}`),
  createPeptide: (data: PeptideInput & { vial: VialInput }) =>
    request<{ id: number }>("/peptides", { method: "POST", body: JSON.stringify(data) }),
  /** Saves the peptide and the vial in use. */
  savePeptide: (id: number, data: PeptideInput & { vial: VialInput }) =>
    request<{ id: number }>(`/peptides/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  stopPeptide: (id: number) =>
    request<{ id: number }>(`/peptides/${id}`, { method: "PATCH", body: JSON.stringify({ isActive: false }) }),
  resumePeptide: (id: number, startDate: string) =>
    request<{ id: number }>(`/peptides/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: true, startDate }),
    }),
  deletePeptide: (id: number) => request<void>(`/peptides/${id}`, { method: "DELETE" }),
  startVial: (peptideId: number, data: { doseMg: number; vial: VialInput }) =>
    request<{ id: number }>(`/peptides/${peptideId}/vials`, { method: "POST", body: JSON.stringify(data) }),
  deleteVial: (id: number) => request<void>(`/peptides/vials/${id}`, { method: "DELETE" }),
  logDose: (data: PeptideDoseInput) =>
    request<{ id: number }>("/peptides/doses", { method: "POST", body: JSON.stringify(data) }),
  updateDose: (id: number, data: PeptideDoseInput) =>
    request<{ id: number }>(`/peptides/doses/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteDose: (id: number) => request<void>(`/peptides/doses/${id}`, { method: "DELETE" }),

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

  // --- Nutrition ---
  listFoods: (opts: { q?: string; favorites?: boolean } = {}) => {
    const params = new URLSearchParams();
    if (opts.q) params.set("q", opts.q);
    if (opts.favorites) params.set("favorites", "true");
    return request<Food[]>(`/nutrition/foods?${params}`);
  },
  recentFoods: () => request<RecentFood[]>("/nutrition/foods/recent"),
  getFood: (id: number) => request<Food>(`/nutrition/foods/${id}`),
  createFood: (data: FoodInput) =>
    request<Food>("/nutrition/foods", { method: "POST", body: JSON.stringify(data) }),
  updateFood: (id: number, data: Partial<FoodInput>) =>
    request<Food>(`/nutrition/foods/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteFood: (id: number) => request<void>(`/nutrition/foods/${id}`, { method: "DELETE" }),
  lookupBarcode: (code: string) =>
    request<BarcodeResult>(`/nutrition/barcode/${encodeURIComponent(code)}`),
  searchOnline: (q: string) =>
    request<FoodDraft[]>(`/nutrition/search?q=${encodeURIComponent(q)}`),
  nutritionDay: (date: string) => request<NutritionDay>(`/nutrition/day/${date}`),
  logFood: (data: { date: string; meal: Meal; foodId: number; amount: number; unit: AmountUnit }) =>
    request<FoodEntry>("/nutrition/entries", { method: "POST", body: JSON.stringify(data) }),
  /** Log calories (and macros) without saving a food. */
  quickAdd: (data: {
    date: string;
    meal: Meal;
    name: string;
    calories: number;
    protein: number | null;
    carbs: number | null;
    fat: number | null;
  }) => request<FoodEntry>("/nutrition/entries/quick", { method: "POST", body: JSON.stringify(data) }),
  /** image = a base64 JPEG, without the data URL prefix. */
  estimateMeal: (data: { image: string; note: string }) =>
    request<MealEstimate>("/nutrition/photo", { method: "POST", body: JSON.stringify(data) }),
  logEstimatedMeal: (data: {
    date: string;
    meal: Meal;
    items: { name: string; grams: number; calories: number; protein: number; carbs: number; fat: number }[];
  }) => request<{ logged: number }>("/nutrition/entries/estimated", { method: "POST", body: JSON.stringify(data) }),
  savedMeals: () => request<SavedMeal[]>("/nutrition/meals"),
  saveMeal: (data: { name: string; date: string; meal: Meal }) =>
    request<{ id: number; name: string }>("/nutrition/meals", { method: "POST", body: JSON.stringify(data) }),
  logSavedMeal: (id: number, data: { date: string; meal: Meal }) =>
    request<{ logged: number }>(`/nutrition/meals/${id}/log`, { method: "POST", body: JSON.stringify(data) }),
  deleteSavedMeal: (id: number) => request<void>(`/nutrition/meals/${id}`, { method: "DELETE" }),
  updateEntry: (
    id: number,
    data: Partial<{ date: string; meal: Meal; amount: number; unit: AmountUnit }>
  ) => request<FoodEntry>(`/nutrition/entries/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteEntry: (id: number) => request<void>(`/nutrition/entries/${id}`, { method: "DELETE" }),
  copyMeal: (data: { fromDate: string; toDate: string; meal: Meal }) =>
    request<{ copied: number }>("/nutrition/entries/copy", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  nutritionGoals: () => request<NutritionGoals>("/nutrition/goals"),
  saveNutritionGoals: (data: NutritionGoals) =>
    request<NutritionGoals>("/nutrition/goals", { method: "PUT", body: JSON.stringify(data) }),
  nutritionTrend: (end: string, days = 30) =>
    request<NutritionTrendPoint[]>(`/nutrition/trend?end=${end}&days=${days}`),
};

export { ApiError };
