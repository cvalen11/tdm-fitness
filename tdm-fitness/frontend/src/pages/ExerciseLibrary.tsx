import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, FileUp } from "lucide-react";
import { api } from "../lib/api";
import type { Exercise, WorkoutType } from "../lib/types";

const types: WorkoutType[] = ["Push", "Pull", "Legs"];

export default function ExerciseLibrary() {
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<WorkoutType>("Push");
  const [error, setError] = useState<string | null>(null);

  function reload() {
    api.listExercises(true).then(setExercises).catch((e) => setError(e.message));
  }

  useEffect(reload, []);

  async function addExercise() {
    if (!newName.trim()) return;
    await api.createExercise({ name: newName.trim(), workoutType: newType });
    setNewName("");
    setShowAdd(false);
    reload();
  }

  async function toggleActive(ex: Exercise) {
    await api.updateExercise(ex.id, { isActive: !ex.isActive });
    reload();
  }

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!exercises) return <p className="p-6 text-chalk-500">Loading...</p>;

  return (
    <div className="p-4 pb-24">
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

      {showAdd && (
        <div className="mb-4 rounded-xl border border-graphite-700 bg-graphite-900 p-3">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Exercise name"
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

      {types.map((type) => (
        <div key={type} className="mb-5">
          <p className="mb-2 text-xs uppercase tracking-wide text-chalk-500">{type}</p>
          <div className="space-y-1.5">
            {exercises
              .filter((e) => e.workoutType === type)
              .map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-lg border border-graphite-700 bg-graphite-900 px-3 py-2.5"
                >
                  <Link
                    to={`/exercises/${ex.id}`}
                    className={`flex-1 ${ex.isActive ? "text-chalk-100" : "text-chalk-500 line-through"}`}
                  >
                    {ex.name}
                  </Link>
                  <button
                    onClick={() => toggleActive(ex)}
                    className="ml-3 text-xs text-chalk-500 underline"
                  >
                    {ex.isActive ? "Deactivate" : "Reactivate"}
                  </button>
                </div>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
