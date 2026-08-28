import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Plus, ArrowLeft, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import type { Workout, Exercise } from "../lib/types";
import ExerciseTracker from "../components/ExerciseTracker";
import ConfirmDialog from "../components/ConfirmDialog";

export default function WorkoutView() {
  const { id } = useParams();
  const workoutId = Number(id);
  const navigate = useNavigate();

  const [workout, setWorkout] = useState<Workout | null>(null);
  const [availableExercises, setAvailableExercises] = useState<Exercise[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState("");
  const [confirmDeleteWorkout, setConfirmDeleteWorkout] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    try {
      const w = await api.getWorkout(workoutId);
      setWorkout(w);
      setNotes(w.notes ?? "");
      setDate(w.date);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load workout");
    }
  }

  useEffect(() => {
    reload();
  }, [workoutId]);

  useEffect(() => {
    if (workout) {
      api.listExercises().then((all) =>
        setAvailableExercises(all.filter((e) => e.workoutType === workout.workoutType))
      );
    }
  }, [workout?.workoutType]);

  async function addExercise(exerciseId: number) {
    await api.addExerciseToWorkout(workoutId, exerciseId);
    setShowPicker(false);
    reload();
  }

  async function removeExercise(workoutExerciseId: number) {
    await api.removeExerciseFromWorkout(workoutExerciseId);
    reload();
  }

  async function saveNotes() {
    if (workout && notes !== (workout.notes ?? "")) {
      await api.updateWorkout(workoutId, { notes });
    }
  }

  async function saveDate(newDate: string) {
    if (!newDate || newDate === workout?.date) return;
    setDate(newDate);
    await api.updateWorkout(workoutId, { date: newDate });
    reload();
  }

  async function deleteWorkout() {
    await api.deleteWorkout(workoutId);
    navigate("/history");
  }

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!workout) return <p className="p-6 text-chalk-500">Loading...</p>;

  const usedExerciseIds = new Set(workout.workoutExercises?.map((we: any) => we.exerciseId) ?? []);
  const pickerOptions = availableExercises.filter((e) => !usedExerciseIds.has(e.id));

  return (
    <div className="p-4 pb-32">
      <div className="mb-4 flex items-center justify-between">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-chalk-500">
          <ArrowLeft size={18} />
          Back
        </button>
        <button
          onClick={() => setConfirmDeleteWorkout(true)}
          className="flex items-center gap-1 text-sm text-red-400"
        >
          <Trash2 size={16} />
          Delete workout
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-bold text-chalk-100">{workout.workoutType}</h1>
        <span className="text-xl text-chalk-500">-</span>
        <input
          type="date"
          value={date}
          onChange={(e) => saveDate(e.target.value)}
          className="rounded-lg border border-graphite-700 bg-graphite-900 px-2 py-1 text-lg font-bold text-chalk-100 tabular"
        />
      </div>
      <p className="mt-1 text-xs text-chalk-500">
        Defaults to the day you started - change it if you're logging a past workout.
      </p>

      <div className="mt-4 space-y-3">
        {workout.workoutExercises?.map((we: any) => (
          <ExerciseTracker
            key={we.id}
            workoutExercise={we}
            onChanged={reload}
            onRemove={() => removeExercise(we.id)}
          />
        ))}
      </div>

      {pickerOptions.length > 0 && (
        <div className="mt-3">
          {!showPicker ? (
            <button
              onClick={() => setShowPicker(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-graphite-700 py-4 font-medium text-chalk-300 active:bg-graphite-800"
            >
              <Plus size={20} />
              Add Exercise
            </button>
          ) : (
            <div className="rounded-xl border border-graphite-700 bg-graphite-900 p-3">
              <p className="mb-2 text-xs uppercase tracking-wide text-chalk-500">
                Choose an exercise
              </p>
              <div className="space-y-1">
                {pickerOptions.map((ex) => (
                  <button
                    key={ex.id}
                    onClick={() => addExercise(ex.id)}
                    className="w-full rounded-lg px-3 py-3 text-left text-chalk-100 active:bg-graphite-800"
                  >
                    {ex.name}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setShowPicker(false)}
                className="mt-1 w-full py-2 text-sm text-chalk-500"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      <div className="mt-4">
        <label className="mb-1 block text-xs uppercase tracking-wide text-chalk-500">Notes</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={saveNotes}
          placeholder="Optional notes about this workout..."
          rows={2}
          className="w-full rounded-lg border border-graphite-700 bg-graphite-900 p-3 text-chalk-100 placeholder:text-chalk-500"
        />
      </div>

      <Link
        to="/"
        className="mt-6 block rounded-xl bg-iron-500 py-4 text-center text-lg font-semibold text-graphite-950"
      >
        Finish Workout
      </Link>

      <ConfirmDialog
        open={confirmDeleteWorkout}
        title="Delete this workout?"
        message="This permanently deletes the workout and all its exercises and sets. This can't be undone."
        onConfirm={deleteWorkout}
        onCancel={() => setConfirmDeleteWorkout(false)}
      />
    </div>
  );
}
