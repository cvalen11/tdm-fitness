import { useEffect, useRef, useState } from "react";
import { Check, Plus, Trash2, X, Trophy } from "lucide-react";
import { api } from "../lib/api";
import type { WorkoutExercise, SetRecord, LastPerformance } from "../lib/types";
import type { Saves } from "../lib/useSaves";
import { formatShortDate, formatWeight, num } from "../lib/format";
import ConfirmDialog from "./ConfirmDialog";
import PlateDialog from "./PlateDialog";

const setKey = (setId: number, field: "weight" | "reps") => `set:${setId}:${field}`;
const notesKey = (workoutExerciseId: number) => `exercise:${workoutExerciseId}:notes`;

/** Every save key an exercise can have, to forget once it's removed. */
export function saveKeysFor(we: WorkoutExercise): string[] {
  return [notesKey(we.id), ...we.sets.flatMap((s) => [setKey(s.id, "weight"), setKey(s.id, "reps")])];
}

export default function ExerciseTracker({
  workoutExercise,
  saves,
  barWeight,
  onChanged,
  onSetLogged,
  onRemove,
  onError,
}: {
  workoutExercise: WorkoutExercise;
  saves: Saves;
  barWeight: number;
  /** A blank set just got its reps (starts the rest timer). */
  onSetLogged: () => void;
  onChanged: () => void;
  onRemove: () => void;
  onError: (message: string) => void;
}) {
  const [last, setLast] = useState<LastPerformance | null>(null);
  const [adding, setAdding] = useState(false);
  const [notes, setNotes] = useState(workoutExercise.notes ?? "");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [setToDelete, setSetToDelete] = useState<WorkoutExercise["sets"][number] | null>(null);
  const [touchedSetId, setTouchedSetId] = useState<number | null>(null);
  const [platesFor, setPlatesFor] = useState<number | null>(null);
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

  // The +/- buttons follow the set you last touched, else the next one to do.
  const activeSetId =
    (sets.find((s) => s.id === touchedSetId) ?? sets.find((s) => s.reps === null))?.id ?? null;

  // Reps to aim for: the same set last time, else the set before it.
  function targetFor(index: number): number | null {
    return last?.lastWorkout?.sets[index]?.reps ?? sets[index - 1]?.reps ?? last?.lastWorkout?.sets.at(-1)?.reps ?? null;
  }

  async function addSet() {
    setAdding(true);
    // Start from the previous set's weight (or last session's top set) with
    // reps blank: the check button then logs the target reps in one tap.
    const prior = sets.at(-1);
    const weight = prior ? num(prior.weight) : last?.suggestion?.basedOn.weight ?? 0;

    try {
      await api.addSet(workoutExercise.id, weight, null);
      onChanged();
    } catch {
      onError("Couldn't add the set. Check your connection and try again.");
    } finally {
      setAdding(false);
    }
  }

  async function editSet(set: SetRecord, field: "weight" | "reps", value: number | null) {
    const setId = set.id;
    if (field === "reps" && value !== null && set.reps === null) onSetLogged();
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
          aria-label={`Remove ${workoutExercise.exercise.name}`}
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
            <span className="text-center">Done</span>
            <span></span>
          </div>
          {sets.map((s, i) => {
            // The backend already computed estimatedOneRepMax for this
            // set - this only compares numbers, it never recalculates
            // the 1RM formula itself.
            const best = last?.allTimeBest;
            const isPr =
              s.reps !== null &&
              !!best &&
              (num(s.weight) > 0
                ? num(s.weight) > best.weight || (s.estimatedOneRepMax ?? 0) > best.oneRepMax
                : best.bodyweightReps > 0 && s.reps > best.bodyweightReps);

            return (
              <SetRow
                key={s.id}
                set={s}
                target={targetFor(i)}
                isPr={isPr}
                isActive={s.id === activeSetId}
                saves={saves}
                onActivate={() => setTouchedSetId(s.id)}
                onEdit={(field, value) => editSet(s, field, value)}
                onDelete={() => setSetToDelete(s)}
                onShowPlates={setPlatesFor}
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
        aria-label={`Notes for ${workoutExercise.exercise.name}`}
        rows={1}
        className={`mb-3 w-full rounded-lg border bg-graphite-800 px-3 py-2 text-base text-chalk-300 placeholder:text-chalk-500 ${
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
      {platesFor !== null && (
        <PlateDialog weight={platesFor} barWeight={barWeight} onClose={() => setPlatesFor(null)} />
      )}
    </div>
  );
}

// minmax(0, 1fr): with plain 1fr the inputs' default width stops the columns
// from shrinking and pushes reps and delete off a phone screen.
const SET_GRID =
  "grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem_2.75rem] items-center gap-1.5";

const WEIGHT_STEP = 5;

function SetRow({
  set,
  target,
  isPr,
  isActive,
  saves,
  onActivate,
  onEdit,
  onDelete,
  onShowPlates,
}: {
  set: WorkoutExercise["sets"][number];
  /** Reps to aim for: logged by the check button when reps are blank. */
  target: number | null;
  isPr: boolean;
  /** Shows the +/- buttons under this row. */
  isActive: boolean;
  saves: Saves;
  onActivate: () => void;
  onEdit: (field: "weight" | "reps", value: number | null) => void;
  onDelete: () => void;
  onShowPlates: (weight: number) => void;
}) {
  const [weight, setWeight] = useState(String(formatWeight(set.weight)));
  const [reps, setReps] = useState(set.reps === null ? "" : String(set.reps));
  const repsInput = useRef<HTMLInputElement>(null);
  // Reps of a set that was just un-checked, so checking it again restores them.
  const [undoneReps, setUndoneReps] = useState<number | null>(null);
  // Whether the set was already done when the check button was pressed down.
  const doneAtPress = useRef<boolean | null>(null);
  const weightFailed = saves.failed.has(setKey(set.id, "weight"));
  const repsFailed = saves.failed.has(setKey(set.id, "reps"));
  const isDone = set.reps !== null;
  const goal = undoneReps ?? target;

  // Take the server's value, unless a newer one here is still being saved.
  // Separate effects: saving one field must not reset the other.
  useEffect(() => {
    if (!saves.isUnsaved(setKey(set.id, "weight"))) setWeight(String(formatWeight(set.weight)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set.weight]);
  useEffect(() => {
    if (!saves.isUnsaved(setKey(set.id, "reps"))) setReps(set.reps === null ? "" : String(set.reps));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set.reps]);

  function commitWeight(text = weight) {
    if (text.trim() === "" || text === ".") return setWeight(String(formatWeight(set.weight)));
    const n = Number(text);
    if (n !== Number(set.weight) || saves.isUnsaved(setKey(set.id, "weight"))) onEdit("weight", n);
  }

  function commitReps(text = reps) {
    // Blank (or 0) = not done yet (null); stats ignore those sets.
    const n = Number(text) || null;
    if (n === null) setReps("");
    if (n !== set.reps || saves.isUnsaved(setKey(set.id, "reps"))) onEdit("reps", n);
  }

  function toggleDone() {
    onActivate();
    // Typing reps and then tapping the check saves on blur, just before the
    // click arrives: that tap means "done", not "undo".
    const wasDone = doneAtPress.current ?? isDone;
    doneAtPress.current = null;
    if (isDone) {
      if (wasDone) {
        setUndoneReps(set.reps);
        commitReps("");
      }
      return;
    }
    // iOS can keep a field focused when a button is tapped; blur saves it.
    (document.activeElement as HTMLElement | null)?.blur();
    const value = reps || (goal === null ? "" : String(goal));
    if (!value) return repsInput.current?.focus();
    setReps(value);
    commitReps(value);
  }

  function stepWeight(by: number) {
    const next = String(Math.max(0, Math.min(9999, Number(weight) + by)));
    setWeight(next);
    commitWeight(next);
  }

  function stepReps(by: number) {
    const next = String(Math.max(1, Math.min(999, (Number(reps) || goal || 0) + by)));
    setReps(next);
    commitReps(next);
  }

  const inputClass = (failed: boolean) =>
    `w-full min-w-0 rounded-lg border px-1 py-2.5 text-center text-lg tabular text-chalk-100 placeholder:text-chalk-500 ${
      failed
        ? "border-red-400 bg-red-400/10"
        : isPr
        ? "border-pr bg-pr/10"
        : "border-graphite-700 bg-graphite-800"
    }`;
  const stepClass =
    "h-11 flex-1 whitespace-nowrap rounded-lg border border-graphite-700 text-sm font-medium text-chalk-300 active:bg-graphite-700";
  const name = `Set ${set.setNumber}`;

  return (
    <div>
      <div className={SET_GRID}>
        <span className={`flex justify-center tabular ${isActive ? "font-bold text-iron-400" : "text-chalk-500"}`}>
          {isPr ? <Trophy size={18} className="text-pr" role="img" aria-label="New record" /> : set.setNumber}
        </span>
        <input
          inputMode="decimal"
          autoComplete="off"
          value={weight}
          aria-label={`${name} weight in pounds`}
          aria-invalid={weightFailed}
          onFocus={(e) => {
            onActivate();
            e.target.select();
          }}
          onChange={(e) => {
            const v = e.target.value.replace(",", ".");
            if (/^\d{0,4}(\.\d{0,2})?$/.test(v)) setWeight(v);
          }}
          onBlur={() => commitWeight()}
          className={inputClass(weightFailed)}
        />
        <input
          ref={repsInput}
          inputMode="numeric"
          autoComplete="off"
          value={reps}
          placeholder={goal === null ? "reps" : String(goal)}
          aria-label={`${name} reps${target === null || isDone ? "" : `, last time ${target}`}`}
          aria-invalid={repsFailed}
          onFocus={(e) => {
            onActivate();
            e.target.select();
          }}
          onChange={(e) => {
            if (/^\d{0,3}$/.test(e.target.value)) setReps(e.target.value);
          }}
          onBlur={() => commitReps()}
          className={inputClass(repsFailed)}
        />
        <button
          onPointerDown={() => (doneAtPress.current = isDone)}
          onClick={toggleDone}
          aria-pressed={isDone}
          aria-label={goal === null ? `${name} done` : `${name} done: ${weight} lb, ${reps || goal} reps`}
          className={`flex h-11 items-center justify-center rounded-lg ${
            isDone ? "bg-iron-500 text-graphite-950" : "border-2 border-iron-600 text-iron-400 active:bg-graphite-700"
          }`}
        >
          <Check size={22} strokeWidth={3} />
        </button>
        <button
          onClick={onDelete}
          className="flex h-11 items-center justify-center text-chalk-500 active:text-red-400"
          aria-label={`Delete ${name}`}
        >
          <Trash2 size={18} />
        </button>
      </div>
      {isActive && (
        <div className="mt-1.5 flex gap-1.5" role="group" aria-label={`Adjust ${name}`}>
          <button onClick={() => stepWeight(-WEIGHT_STEP)} className={stepClass} aria-label={`${WEIGHT_STEP} pounds less`}>
            −{WEIGHT_STEP} lb
          </button>
          <button onClick={() => stepWeight(WEIGHT_STEP)} className={stepClass} aria-label={`${WEIGHT_STEP} pounds more`}>
            +{WEIGHT_STEP} lb
          </button>
          <button onClick={() => stepReps(-1)} className={stepClass} aria-label="1 rep less">
            −1 rep
          </button>
          <button onClick={() => stepReps(1)} className={stepClass} aria-label="1 rep more">
            +1 rep
          </button>
          <button onClick={() => onShowPlates(Number(weight))} className={stepClass}>
            Plates
          </button>
        </div>
      )}
    </div>
  );
}
