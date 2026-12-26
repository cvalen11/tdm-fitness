import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, FileUp, Star, ChevronUp, ChevronDown } from "lucide-react";
import { api } from "../lib/api";
import type { Exercise, ExerciseType } from "../lib/types";
import BackButton from "../components/BackButton";

const types: ExerciseType[] = ["Push", "Pull", "Legs"];

// A type's default exercises, in the order they're added to a new workout.
function defaultsFor(all: Exercise[], type: ExerciseType): Exercise[] {
  return all
    .filter((e) => e.workoutType === type && e.isDefault)
    .sort((a, b) => a.defaultOrder - b.defaultOrder || a.name.localeCompare(b.name));
}

export default function ExerciseLibrary() {
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<ExerciseType>("Push");
  const [error, setError] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  // Runs a change, then refreshes. Failures show above the list.
  async function run(change: () => Promise<unknown>): Promise<boolean> {
    setActionError(null);
    try {
      await change();
      return true;
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "That didn't save. Try again.");
      return false;
    } finally {
      reload();
    }
  }

  function reload() {
    api.listExercises(true).then(setExercises).catch((e) => setError(e.message));
  }

  useEffect(reload, []);

  async function addExercise() {
    if (!newName.trim()) return;
    if (!(await run(() => api.createExercise({ name: newName.trim(), workoutType: newType })))) return;
    setNewName("");
    setShowAdd(false);
  }

  async function toggleActive(ex: Exercise) {
    await run(() => api.updateExercise(ex.id, { isActive: !ex.isActive }));
  }

  async function toggleDefault(ex: Exercise) {
    await run(() => api.updateExercise(ex.id, { isDefault: !ex.isDefault }));
  }

  // Swap an exercise with its neighbour in its type's default list, then
  // renumber that list 1..n so the order stays clean.
  async function moveDefault(type: ExerciseType, index: number, direction: -1 | 1) {
    if (!exercises) return;
    const list = defaultsFor(exercises, type);
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    await run(() =>
      Promise.all(
        list
          .map((ex, i) => ({ ex, order: i + 1 }))
          .filter(({ ex, order }) => ex.defaultOrder !== order)
          .map(({ ex, order }) => api.updateExercise(ex.id, { defaultOrder: order }))
      )
    );
  }

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!exercises) return <p className="p-6 text-chalk-500">Loading...</p>;

  return (
    <div className="p-4 pb-24">
      <BackButton />
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-chalk-100">Exercise Library</h1>
        <div className="flex gap-2">
          <Link
            to="/import"
            className="flex items-center gap-1 rounded-lg border border-graphite-700 px-3 py-1.5 text-sm text-chalk-300"
          >
            <FileUp size={16} />
            Import
          </Link>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="flex items-center gap-1 rounded-lg border border-iron-600 px-3 py-1.5 text-sm text-iron-400"
          >
            <Plus size={16} />
            Add
          </button>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="mb-3 text-sm text-red-400">
          {actionError}
        </p>
      )}

      {showAdd && (
        <div className="mb-4 rounded-xl border border-graphite-700 bg-graphite-900 p-3">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Exercise name"
            aria-label="Exercise name"
            className="mb-2 w-full rounded-lg border border-graphite-700 bg-graphite-800 p-3 text-chalk-100 placeholder:text-chalk-500"
          />
          <div className="mb-3 flex gap-2">
            {types.map((t) => (
              <button
                key={t}
                onClick={() => setNewType(t)}
                className={`flex-1 rounded-lg py-2 text-sm font-medium ${
                  newType === t
                    ? "bg-iron-500 text-graphite-950"
                    : "border border-graphite-700 text-chalk-300"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <button
            onClick={addExercise}
            className="w-full rounded-lg bg-iron-500 py-2.5 font-medium text-graphite-950"
          >
            Add Exercise
          </button>
        </div>
      )}

      <p className="mb-4 text-xs text-chalk-500">
        <Star size={12} className="inline fill-iron-400 text-iron-400" /> Starred exercises are added
        automatically when you start that workout, in the order shown.
      </p>

      {types.map((type) => (
        <div key={type} className="mb-5">
          <p className="mb-2 text-xs uppercase tracking-wide text-chalk-500">{type}</p>
          <div className="space-y-1.5">
            {[
              ...defaultsFor(exercises, type),
              ...exercises.filter((e) => e.workoutType === type && !e.isDefault),
            ].map((ex, i, all) => {
              const defaultCount = all.filter((e) => e.isDefault).length;
              return (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-lg border border-graphite-700 bg-graphite-900 px-3 py-2.5"
                >
                  <button
                    onClick={() => toggleDefault(ex)}
                    className="mr-2 p-1"
                    aria-label={`Default exercise: ${ex.name}`}
                    aria-pressed={ex.isDefault}
                    title={ex.isDefault ? "Default - added automatically" : "Not a default"}
                  >
                    <Star
                      size={18}
                      className={ex.isDefault ? "fill-iron-400 text-iron-400" : "text-chalk-500"}
                    />
                  </button>
                  <Link
                    to={`/exercises/${ex.id}`}
                    className={`flex-1 ${ex.isActive ? "text-chalk-100" : "text-chalk-500 line-through"}`}
                  >
                    {ex.name}
                  </Link>
                  {ex.isDefault && (
                    <div className="flex">
                      <button
                        onClick={() => moveDefault(type, i, -1)}
                        disabled={i === 0}
                        className="p-1 text-chalk-500 disabled:opacity-30"
                        aria-label={`Move ${ex.name} up`}
                      >
                        <ChevronUp size={18} />
                      </button>
                      <button
                        onClick={() => moveDefault(type, i, 1)}
                        disabled={i === defaultCount - 1}
                        className="p-1 text-chalk-500 disabled:opacity-30"
                        aria-label={`Move ${ex.name} down`}
                      >
                        <ChevronDown size={18} />
                      </button>
                    </div>
                  )}
                  <button
                    onClick={() => toggleActive(ex)}
                    className="ml-3 text-xs text-chalk-500 underline"
                  >
                    {ex.isActive ? "Deactivate" : "Reactivate"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
