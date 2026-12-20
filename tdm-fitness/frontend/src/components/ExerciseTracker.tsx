import { useEffect, useState } from "react";
import { Plus, Trash2, X, Trophy } from "lucide-react";
import { api } from "../lib/api";
import type { WorkoutExercise, LastPerformance } from "../lib/types";
import { formatShortDate, formatWeight, num } from "../lib/format";

export default function ExerciseTracker({
  workoutExercise,
  onChanged,
  onRemove,
}: {
  workoutExercise: WorkoutExercise;
  onChanged: () => void;
  onRemove: () => void;
}) {
  const [last, setLast] = useState<LastPerformance | null>(null);
  const [adding, setAdding] = useState(false);
  const [notes, setNotes] = useState(workoutExercise.notes ?? "");

  useEffect(() => {
    setNotes(workoutExercise.notes ?? "");
  }, [workoutExercise.notes]);

  async function saveNotes() {
    if (notes === (workoutExercise.notes ?? "")) return;
    await api.updateWorkoutExerciseNotes(workoutExercise.id, notes.trim() ? notes : null);
    onChanged();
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
    } finally {
      setAdding(false);
    }
  }

  async function editSet(setId: number, field: "weight" | "reps", value: number | null) {
    await api.updateSet(setId, { [field]: value });
    onChanged();
  }

  async function removeSet(setId: number) {
    await api.deleteSet(setId);
    onChanged();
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
          onClick={onRemove}
          className="rounded-full p-1.5 text-chalk-500 active:bg-graphite-700"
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
          <div className="grid grid-cols-[2rem_1fr_1fr_2.5rem_1.5rem] gap-2 px-1 text-xs text-chalk-500">
            <span>Set</span>
            <span>Weight</span>
            <span>Reps</span>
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

            return <SetRow key={s.id} set={s} isPr={isPr} onEdit={editSet} onDelete={removeSet} />;
          })}
        </div>
      )}

      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={saveNotes}
        placeholder="Notes for this exercise..."
        rows={1}
        className="mb-3 w-full rounded-lg border border-graphite-700 bg-graphite-800 px-3 py-2 text-sm text-chalk-300 placeholder:text-chalk-500"
      />

      <button
        onClick={addSet}
        disabled={adding}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-iron-600 py-3 font-medium text-iron-400 active:bg-graphite-800 disabled:opacity-50"
      >
        <Plus size={18} />
        Add Set
      </button>
    </div>
  );
}

function SetRow({
  set,
  isPr,
  onEdit,
  onDelete,
}: {
  set: WorkoutExercise["sets"][number];
  isPr: boolean;
  onEdit: (setId: number, field: "weight" | "reps", value: number | null) => void;
  onDelete: (setId: number) => void;
}) {
  const [weight, setWeight] = useState(String(formatWeight(set.weight)));
  const [reps, setReps] = useState(set.reps === null ? "" : String(set.reps));

  useEffect(() => {
    setWeight(String(formatWeight(set.weight)));
    setReps(set.reps === null ? "" : String(set.reps));
  }, [set.weight, set.reps]);

  const inputClass = `rounded-lg border px-2 py-2.5 text-center text-lg tabular text-chalk-100 placeholder:text-base placeholder:text-chalk-500 ${
    isPr ? "border-pr bg-pr/10" : "border-graphite-700 bg-graphite-800"
  }`;

  return (
    <div className="grid grid-cols-[2rem_1fr_1fr_2.5rem_1.5rem] items-center gap-2">
      <span className="text-center tabular text-chalk-500">{set.setNumber}</span>
      <input
        type="number"
        inputMode="decimal"
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        onBlur={() => {
          const n = Number(weight);
          if (!Number.isNaN(n) && n !== Number(set.weight)) onEdit(set.id, "weight", n);
        }}
        className={inputClass}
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
            if (set.reps !== null) onEdit(set.id, "reps", null);
            return;
          }
          const n = Number(reps);
          if (!Number.isNaN(n) && n !== set.reps) onEdit(set.id, "reps", n);
        }}
        className={inputClass}
      />
      <button
        onClick={() => onDelete(set.id)}
        className="flex items-center justify-center text-chalk-500 active:text-red-400"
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
