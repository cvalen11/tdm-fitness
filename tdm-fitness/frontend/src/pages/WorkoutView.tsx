import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Plus, ArrowLeft, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import type { Settings, Workout, WorkoutExercise, Exercise, ExerciseType, WorkoutType } from "../lib/types";
import { useSaves } from "../lib/useSaves";
import { setLeaveGuard } from "../lib/leaveGuard";
import { loadRestEnd, storeRestEnd, unlockSound, useWakeLock } from "../lib/rest";
import RestTimer from "../components/RestTimer";
import ExerciseTracker, { saveKeysFor } from "../components/ExerciseTracker";
import ConfirmDialog from "../components/ConfirmDialog";

// Exercise types that belong to a workout type (Upper = Push + Pull).
function typesFor(workoutType: WorkoutType): ExerciseType[] {
  return workoutType === "Upper" ? ["Push", "Pull"] : [workoutType];
}

export default function WorkoutView() {
  const { id } = useParams();
  const workoutId = Number(id);
  const navigate = useNavigate();

  const [workout, setWorkout] = useState<Workout | null>(null);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<ExerciseType>("Push");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState("");
  const [confirmDeleteWorkout, setConfirmDeleteWorkout] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [settings, setSettings] = useState<Settings>({ weeklyGoal: 3, restSeconds: 120, barWeight: 45 });
  const [restEndsAt, setRestEndsAt] = useState<number | null>(loadRestEnd);
  const saves = useSaves();
  const isOpen = workout !== null && workout.finishedAt === null;
  useWakeLock(isOpen);
  const reloadCount = useRef(0);

  async function reload() {
    const current = ++reloadCount.current;
    try {
      const w = await api.getWorkout(workoutId);
      // An older, slower response must not overwrite a newer one.
      if (current !== reloadCount.current) return;
      setWorkout(w);
      setError(null);
    } catch (e) {
      if (current !== reloadCount.current) return;
      setError(e instanceof Error ? e.message : "Failed to load workout");
    }
  }

  // Only when the saved value changes, so refreshing after another edit
  // never wipes text that's still being typed or hasn't saved yet.
  useEffect(() => setNotes(workout?.notes ?? ""), [workout?.notes]);
  useEffect(() => setDate(workout?.date ?? ""), [workout?.date]);

  useEffect(() => {
    reload();
  }, [workoutId]);

  useEffect(() => {
    // The defaults above are fine if this fails.
    api.settings().then(setSettings).catch(() => {});
  }, []);

  function changeRest(endsAt: number | null) {
    setRestEndsAt(endsAt);
    storeRestEnd(endsAt);
  }

  function startRest() {
    if (!isOpen || settings.restSeconds === 0) return;
    unlockSound();
    changeRest(Date.now() + settings.restSeconds * 1000);
  }

  useEffect(() => {
    if (workout) {
      setNewType(typesFor(workout.workoutType)[0]);
      api.listExercises().then(setAllExercises).catch(() => setError("Couldn't load the exercise list."));
    }
  }, [workout?.workoutType]);

  async function addExercise(exerciseId: number) {
    try {
      await api.addExerciseToWorkout(workoutId, exerciseId);
      setShowPicker(false);
      reload();
    } catch {
      setError("Couldn't add the exercise. Check your connection and try again.");
    }
  }

  // Create a new library exercise and add it to this workout in one step.
  async function createAndAddExercise() {
    const name = newName.trim();
    if (!name) return;
    try {
      const created = await api.createExercise({ name, workoutType: newType });
      setAllExercises((prev) => [...prev, created]);
      setNewName("");
      await addExercise(created.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create exercise");
    }
  }

  async function removeExercise(we: WorkoutExercise) {
    try {
      await api.removeExerciseFromWorkout(we.id);
      saves.forget(saveKeysFor(we));
      reload();
    } catch {
      setError("Couldn't remove the exercise. Check your connection and try again.");
    }
  }

  async function saveNotes() {
    if (!workout || (notes === (workout.notes ?? "") && !saves.failed.has("notes"))) return;
    if (await saves.save("notes", () => api.updateWorkout(workoutId, { notes }))) reload();
  }

  async function saveDate(newDate: string) {
    if (!newDate || (newDate === workout?.date && !saves.failed.has("date"))) return;
    setDate(newDate);
    if (await saves.save("date", () => api.updateWorkout(workoutId, { date: newDate }))) reload();
  }

  async function deleteWorkout() {
    try {
      await api.deleteWorkout(workoutId);
      if (isOpen) changeRest(null);
      navigate(confirmDiscard ? "/" : "/workout/start#past", { replace: true });
    } catch {
      setConfirmDeleteWorkout(false);
      setConfirmDiscard(false);
      setError("Couldn't delete the workout. Check your connection and try again.");
    }
  }

  async function retrySaves() {
    await saves.flush();
    reload();
  }

  // Leave only once everything typed has reached the server. If something
  // still can't be saved, stay here with the "not saved" banner showing.
  async function saveEverything(): Promise<boolean> {
    // iOS keeps a field focused when a button is tapped; blur saves it.
    (document.activeElement as HTMLElement | null)?.blur();
    setLeaving(true);
    const allSaved = await saves.flush();
    setLeaving(false);
    return allSaved;
  }

  const guard = useRef(saveEverything);
  guard.current = saveEverything;
  useEffect(() => {
    setLeaveGuard(() => guard.current());
    return () => setLeaveGuard(null);
  }, []);

  async function goBack() {
    if (await saveEverything()) navigate(-1);
  }

  async function finish() {
    if (!(await saveEverything())) return;
    setLeaving(true);
    try {
      // Fresh from the server: the last set may not be in `workout` yet.
      const current = await api.getWorkout(workoutId);
      if (current.finishedAt === null) {
        if (!current.workoutExercises.some((we) => we.sets.some((s) => s.reps !== null))) {
          setConfirmDiscard(true);
          return;
        }
        await api.finishWorkout(workoutId);
        changeRest(null);
        navigate(`/workout/${workoutId}/summary`, { replace: true, state: { justFinished: true } });
      } else {
        navigate(`/workout/${workoutId}/summary`);
      }
    } catch {
      setError("Couldn't finish the workout. Check your connection and try again.");
    } finally {
      setLeaving(false);
    }
  }

  if (error && !workout) return <p className="p-6 text-red-400">{error}</p>;
  if (!workout) return <p className="p-6 text-chalk-500">Loading...</p>;

  const unsavedCount = saves.failed.size;
  const showBanner = unsavedCount > 0 || error !== null;
  const showRest = restEndsAt !== null && isOpen;

  const usedExerciseIds = new Set(workout.workoutExercises.map((we) => we.exerciseId));
  const workoutTypes = typesFor(workout.workoutType);
  const unused = allExercises.filter((e) => !usedExerciseIds.has(e.id));
  const pickerOptions = unused.filter((e) => workoutTypes.includes(e.workoutType as ExerciseType));
  const otherOptions = unused.filter((e) => !workoutTypes.includes(e.workoutType as ExerciseType));

  return (
    <div className={`p-4 ${showBanner && showRest ? "pb-64" : showBanner || showRest ? "pb-48" : "pb-32"}`}>
      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={goBack}
          disabled={leaving}
          className="-ml-2 flex h-11 items-center gap-1 px-2 text-chalk-500"
        >
          <ArrowLeft size={18} />
          Back
        </button>
        <button
          onClick={() => setConfirmDeleteWorkout(true)}
          className="-mr-2 flex h-11 items-center gap-1 px-2 text-sm text-red-400"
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
          aria-label="Workout date"
          value={date}
          onChange={(e) => saveDate(e.target.value)}
          className={`rounded-lg border bg-graphite-900 px-2 py-1 text-lg font-bold text-chalk-100 tabular ${
            saves.failed.has("date") ? "border-red-400" : "border-graphite-700"
          }`}
        />
      </div>
      <p className="mt-1 text-xs text-chalk-500">
        Defaults to the day you started - change it if you're logging a past workout.
      </p>

      <div className="mt-4 space-y-3">
        {workout.workoutExercises.map((we) => (
          <ExerciseTracker
            key={we.id}
            workoutExercise={we}
            saves={saves}
            barWeight={settings.barWeight}
            onSetLogged={startRest}
            onChanged={reload}
            onRemove={() => removeExercise(we)}
            onError={setError}
          />
        ))}
      </div>

      {/* Always available: even when every exercise of this type is
          already in the workout, you can add one from another type or
          create a new one. */}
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
              {workout.workoutType} exercises
            </p>
            {pickerOptions.length > 0 ? (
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
            ) : (
              <p className="px-3 pb-2 text-sm text-chalk-500">
                All of them are already in this workout.
              </p>
            )}

            {otherOptions.length > 0 && (
              <>
                <p className="mb-2 mt-3 text-xs uppercase tracking-wide text-chalk-500">
                  Other exercises
                </p>
                <div className="space-y-1">
                  {otherOptions.map((ex) => (
                    <button
                      key={ex.id}
                      onClick={() => addExercise(ex.id)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-chalk-100 active:bg-graphite-800"
                    >
                      {ex.name}
                      <span className="text-xs text-chalk-500">{ex.workoutType}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            <p className="mb-2 mt-3 text-xs uppercase tracking-wide text-chalk-500">
              New exercise
            </p>
            <div className="flex gap-2">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && createAndAddExercise()}
                placeholder="Exercise name"
                aria-label="New exercise name"
                className="min-w-0 flex-1 rounded-lg border border-graphite-700 bg-graphite-800 px-3 py-2.5 text-chalk-100 placeholder:text-chalk-500"
              />
              <button
                onClick={createAndAddExercise}
                disabled={!newName.trim()}
                className="rounded-lg bg-iron-500 px-4 font-medium text-graphite-950 disabled:opacity-50"
              >
                Add
              </button>
            </div>
            {workoutTypes.length > 1 && (
              <div className="mt-2 flex gap-2">
                {workoutTypes.map((t) => (
                  <button
                    key={t}
                    onClick={() => setNewType(t)}
                    className={`flex-1 rounded-lg py-1.5 text-sm font-medium ${
                      newType === t
                        ? "bg-iron-500 text-graphite-950"
                        : "border border-graphite-700 text-chalk-300"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={() => setShowPicker(false)}
              className="mt-2 w-full py-2 text-sm text-chalk-500"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      <div className="mt-4">
        <label htmlFor="workout-notes" className="mb-1 block text-xs uppercase tracking-wide text-chalk-500">
          Notes
        </label>
        <textarea
          id="workout-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={saveNotes}
          placeholder="Optional notes about this workout..."
          rows={2}
          className={`w-full rounded-lg border bg-graphite-900 p-3 text-chalk-100 placeholder:text-chalk-500 ${
            saves.failed.has("notes") ? "border-red-400" : "border-graphite-700"
          }`}
        />
      </div>

      <button
        onClick={finish}
        disabled={leaving}
        className="mt-6 block w-full rounded-xl bg-iron-500 py-4 text-center text-lg font-semibold text-graphite-950 disabled:opacity-50"
      >
        {leaving ? "Saving…" : isOpen ? "Finish Workout" : "View summary"}
      </button>

      <div className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-lg space-y-2">
        {showBanner && (
          <div
            role="alert"
            className="flex items-center gap-3 rounded-xl border border-red-400 bg-graphite-800 p-3 text-sm text-chalk-100 shadow-lg"
          >
            <p className="flex-1">
              {unsavedCount > 0
                ? `${unsavedCount} change${unsavedCount === 1 ? "" : "s"} not saved. Check your connection and the red boxes.`
                : error}
            </p>
            <button
              onClick={unsavedCount > 0 ? retrySaves : () => setError(null)}
              className="h-11 shrink-0 rounded-lg border border-graphite-700 px-4 font-medium text-iron-400 active:bg-graphite-700"
            >
              {unsavedCount > 0 ? "Retry" : "Dismiss"}
            </button>
          </div>
        )}
        {showRest && <RestTimer endsAt={restEndsAt} onChange={changeRest} />}
      </div>

      <ConfirmDialog
        open={confirmDiscard}
        title="Nothing logged yet"
        message="No sets are marked as done. Discard this workout, or keep going?"
        confirmLabel="Discard"
        cancelLabel="Keep going"
        onConfirm={deleteWorkout}
        onCancel={() => setConfirmDiscard(false)}
      />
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
