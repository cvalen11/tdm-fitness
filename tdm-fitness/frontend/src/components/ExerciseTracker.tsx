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
    const prior = sets?.at(-1);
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

  async function editSet(setId: number, field: "weight" | "reps", value: number) {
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
          <p className="text-lg font-semibold text-chalk-100">{workoutExercise.exercise?.name}</p>
          {last?.lastWorkout && (
            <p className="text-xs text-chalk-500">
              Last time ({formatShortDate(last.lastWorkout.date)}):{" "}
              {last.lastWorkout.sets.map((s: any) => `${formatWeight(s.weight)}×${s.reps}`).join(", ")}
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

      {last?.suggestion && (!sets || sets.length === 0) && (
        <p className="mb-3 rounded-lg bg-graphite-800 px-3 py-2 text-sm text-iron-400">
          {last.suggestion.suggestion}
        </p>
      )}

      {(sets?.length ?? 0) > 0 && (
        <div className="mb-3 space-y-2">
          <div className="grid grid-cols-[2rem_1fr_1fr_2.5rem_1.5rem] gap-2 px-1 text-xs text-chalk-500">
            <span>Set</span>
            <span>Weight</span>
            <span>Reps</span>
            <span></span>
            <span></span>
          </div>
          {(sets ?? []).map((s: any) => {
            // The backend already computed estimatedOneRepMax for this
            // set - this only compares numbers, it never recalculates
            // the 1RM formula itself.
            const isPr =
              !!last?.allTimeBest &&
              ((s.weight as number) > last.allTimeBest.weight ||
                ((s.estimatedOneRepMax as number) ?? 0) > last.allTimeBest.oneRepMax);

            return <SetRow key={s.id} set={s} isPr={isPr} onEdit={editSet} onDelete={removeSet} />;
          })}
        </div>
      )}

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
  set: any;
  isPr: boolean;
  onEdit: (setId: number, field: "weight" | "reps", value: number) => void;
  onDelete: (setId: number) => void;
}) {
  const [weight, setWeight] = useState(String(formatWeight(set.weight)));
  const [reps, setReps] = useState(String(set.reps));

  useEffect(() => {
    setWeight(String(formatWeight(set.weight)));
    setReps(String(set.reps));
  }, [set.weight, set.reps]);

  const inputClass = `rounded-lg border px-2 py-2.5 text-center text-lg tabular text-chalk-100 ${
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
        onChange={(e) => setReps(e.target.value)}
        onBlur={() => {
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
