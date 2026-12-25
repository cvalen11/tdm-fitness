import { useEffect, useState } from "react";
import { Plus, Trash2, X, Trophy } from "lucide-react";
import { api } from "../lib/api";
import type { WorkoutExercise, LastPerformance } from "../lib/types";
import type { Saves } from "../lib/useSaves";
import { formatShortDate, formatWeight, num } from "../lib/format";
import ConfirmDialog from "./ConfirmDialog";

const setKey = (setId: number, field: "weight" | "reps") => `set:${setId}:${field}`;
const notesKey = (workoutExerciseId: number) => `exercise:${workoutExerciseId}:notes`;

/** Every save key an exercise can have, to forget once it's removed. */
export function saveKeysFor(we: WorkoutExercise): string[] {
  return [notesKey(we.id), ...we.sets.flatMap((s) => [setKey(s.id, "weight"), setKey(s.id, "reps")])];
}

export default function ExerciseTracker({
  workoutExercise,
  saves,
  onChanged,
  onRemove,
  onError,
}: {
  workoutExercise: WorkoutExercise;
  saves: Saves;
  onChanged: () => void;
  onRemove: () => void;
  onError: (message: string) => void;
}) {
  const [last, setLast] = useState<LastPerformance | null>(null);
  const [adding, setAdding] = useState(false);
  const [notes, setNotes] = useState(workoutExercise.notes ?? "");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [setToDelete, setSetToDelete] = useState<WorkoutExercise["sets"][number] | null>(null);
  const notesFailed = saves.failed.has(notesKey(workoutExercise.id));

  useEffect(() => {
    setNotes(workoutExercise.notes ?? "");
  }, [workoutExercise.notes]);

  async function saveNotes() {
    if (notes === (workoutExercise.notes ?? "") && !notesFailed) return;
    const saved = await saves.save(notesKey(workoutExercise.id), () =>
      api.updateWorkoutExerciseNotes(workoutExercise.id, notes.trim() ? notes : null)
    );
    if (saved) onChanged();
  }

  useEffect(() => {
    // excludeWorkoutId means a set logged in *this* workout is never
    // compared against itself when deciding whether it's a new PR.
    api
      .lastPerformance(workoutExercise.exerciseId, workoutExercise.workoutId)
      .then(setLast)
      .catch(() => {});
  }, [workoutExercise.exerciseId, workoutExercise.workoutId]);

  const sets = workoutExercise.sets;

  async function addSet() {
    setAdding(true);
    // Pre-fill the new set with the last set's numbers (or the suggestion,
    // if this is the first set of the exercise) so the common case - same
    // weight, one more or the same reps - takes zero typing to log.
    const prior = sets.at(-1);
    const defaults = prior
      ? { weight: num(prior.weight), reps: prior.reps }
      : last?.suggestion
      ? { weight: last.suggestion.basedOn.weight, reps: last.suggestion.basedOn.reps }
      : { weight: 0, reps: 0 };

    try {
      await api.addSet(workoutExercise.id, defaults.weight, defaults.reps);
      onChanged();
    } catch {
      onError("Couldn't add the set. Check your connection and try again.");
    } finally {
      setAdding(false);
    }
  }

  async function editSet(setId: number, field: "weight" | "reps", value: number | null) {
    const saved = await saves.save(setKey(setId, field), () => api.updateSet(setId, { [field]: value }));
    if (saved) onChanged();
  }

  async function removeSet(setId: number) {
    setSetToDelete(null);
    try {
      await api.deleteSet(setId);
      saves.forget([setKey(setId, "weight"), setKey(setId, "reps")]);
      onChanged();
    } catch {
      onError("Couldn't delete the set. Check your connection and try again.");
    }
  }

  return (
    <div className="rounded-xl border border-graphite-700 bg-graphite-900 p-4">
      <div className="mb-2 flex items-start justify-between">
        <div>
          <p className="text-lg font-semibold text-chalk-100">{workoutExercise.exercise.name}</p>
          {last?.lastWorkout && (
            <p className="text-xs text-chalk-500">
              Last time ({formatShortDate(last.lastWorkout.date)}):{" "}
              {last.lastWorkout.sets.map((s) => `${formatWeight(s.weight)}×${s.reps}`).join(", ")}
            </p>
          )}
        </div>
        <button
          onClick={() => setConfirmRemove(true)}
          className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-chalk-500 active:bg-graphite-700"
          aria-label="Remove exercise"
        >
          <X size={18} />
        </button>
      </div>

      {last?.suggestion && sets.length === 0 && (
        <p className="mb-3 rounded-lg bg-graphite-800 px-3 py-2 text-sm text-iron-400">
          {last.suggestion.suggestion}
        </p>
      )}

      {sets.length > 0 && (
        <div className="mb-3 space-y-2">
          <div className={`${SET_GRID} text-xs text-chalk-500`}>
            <span className="text-center">Set</span>
            <span className="text-center">Weight</span>
            <span className="text-center">Reps</span>
            <span></span>
            <span></span>
          </div>
          {sets.map((s) => {
            // The backend already computed estimatedOneRepMax for this
            // set - this only compares numbers, it never recalculates
            // the 1RM formula itself.
            const isPr =
              s.reps !== null &&
              !!last?.allTimeBest &&
              (num(s.weight) > last.allTimeBest.weight ||
                (s.estimatedOneRepMax ?? 0) > last.allTimeBest.oneRepMax);

            return (
              <SetRow
                key={s.id}
                set={s}
                isPr={isPr}
                weightFailed={saves.failed.has(setKey(s.id, "weight"))}
                repsFailed={saves.failed.has(setKey(s.id, "reps"))}
                onEdit={editSet}
                onDelete={() => setSetToDelete(s)}
              />
            );
          })}
        </div>
      )}

      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={saveNotes}
        placeholder="Notes for this exercise..."
        rows={1}
        className={`mb-3 w-full rounded-lg border bg-graphite-800 px-3 py-2 text-sm text-chalk-300 placeholder:text-chalk-500 ${
          notesFailed ? "border-red-400" : "border-graphite-700"
        }`}
      />

      <button
        onClick={addSet}
        disabled={adding}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-iron-600 py-3 font-medium text-iron-400 active:bg-graphite-800 disabled:opacity-50"
      >
        <Plus size={18} />
        Add Set
      </button>

      <ConfirmDialog
        open={confirmRemove}
        title={`Remove ${workoutExercise.exercise.name}?`}
        message="This removes the exercise and all its sets from this workout. This can't be undone."
        confirmLabel="Remove"
        onConfirm={() => {
          setConfirmRemove(false);
          onRemove();
        }}
        onCancel={() => setConfirmRemove(false)}
      />
      <ConfirmDialog
        open={setToDelete !== null}
        title={`Delete set ${setToDelete?.setNumber}?`}
        message={`This deletes the set from ${workoutExercise.exercise.name}. This can't be undone.`}
        onConfirm={() => setToDelete && removeSet(setToDelete.id)}
        onCancel={() => setSetToDelete(null)}
      />
    </div>
  );
}

// minmax(0, 1fr): with plain 1fr the inputs' default width stops the columns
// from shrinking and pushes reps and delete off a phone screen.
const SET_GRID = "grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem_1.5rem] items-center gap-2";

function SetRow({
  set,
  isPr,
  weightFailed,
  repsFailed,
  onEdit,
  onDelete,
}: {
  set: WorkoutExercise["sets"][number];
  isPr: boolean;
  weightFailed: boolean;
  repsFailed: boolean;
  onEdit: (setId: number, field: "weight" | "reps", value: number | null) => void;
  onDelete: () => void;
}) {
  const [weight, setWeight] = useState(String(formatWeight(set.weight)));
  const [reps, setReps] = useState(set.reps === null ? "" : String(set.reps));

  // Separate effects: saving one field must not reset the other, which may
  // hold a value that hasn't saved yet.
  useEffect(() => setWeight(String(formatWeight(set.weight))), [set.weight]);
  useEffect(() => setReps(set.reps === null ? "" : String(set.reps)), [set.reps]);

  const inputClass = (failed: boolean) =>
    `w-full min-w-0 rounded-lg border px-2 py-2.5 text-center text-lg tabular text-chalk-100 placeholder:text-base placeholder:text-chalk-500 ${
      failed
        ? "border-red-400 bg-red-400/10"
        : isPr
        ? "border-pr bg-pr/10"
        : "border-graphite-700 bg-graphite-800"
    }`;

  return (
    <div className={SET_GRID}>
      <span className="text-center tabular text-chalk-500">{set.setNumber}</span>
      <input
        type="number"
        inputMode="decimal"
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        onBlur={() => {
          const n = Number(weight);
          if (!Number.isNaN(n) && (n !== Number(set.weight) || weightFailed)) onEdit(set.id, "weight", n);
        }}
        className={inputClass(weightFailed)}
      />
      <input
        type="number"
        inputMode="numeric"
        value={reps}
        placeholder="reps"
        onChange={(e) => setReps(e.target.value)}
        onBlur={() => {
          // Blank = not done yet (null); stats ignore those sets.
          if (!reps.trim()) {
            if (set.reps !== null || repsFailed) onEdit(set.id, "reps", null);
            return;
          }
          const n = Number(reps);
          if (!Number.isNaN(n) && (n !== set.reps || repsFailed)) onEdit(set.id, "reps", n);
        }}
        className={inputClass(repsFailed)}
      />
      <button
        onClick={onDelete}
        className="flex h-11 items-center justify-center text-chalk-500 active:text-red-400"
        aria-label="Delete set"
      >
        <Trash2 size={18} />
      </button>
      <span className="flex items-center justify-center" title={isPr ? "New PR" : undefined}>
        {isPr && <Trophy size={16} className="text-pr" />}
      </span>
    </div>
  );
}
