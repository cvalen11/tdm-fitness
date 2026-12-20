import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { todayIso } from "../lib/format";
import type { WorkoutType } from "../lib/types";

const types: { type: WorkoutType; blurb: string }[] = [
  { type: "Push", blurb: "Chest, shoulders, triceps" },
  { type: "Pull", blurb: "Back, biceps, rear delts" },
  { type: "Legs", blurb: "Quads, hamstrings, glutes" },
  { type: "Upper", blurb: "Push + Pull in one session" },
];

export default function StartWorkout() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState<WorkoutType | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(type: WorkoutType) {
    setCreating(type);
    setError(null);
    try {
      // Created immediately, not just held in local state, so a closed
      // tab or dead phone battery mid-workout doesn't lose anything.
      // useDefaults pre-adds this type's default exercises with last
      // session's weights (reps blank) and a note of last session's reps.
      const workout = await api.createWorkout({
        date: todayIso(),
        workoutType: type,
        useDefaults: true,
      });
      navigate(`/workout/${workout.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start workout");
      setCreating(null);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-64px)] flex-col justify-center p-4 pb-24">
      <h1 className="mb-1 text-2xl font-bold text-chalk-100">Start a workout</h1>
      <p className="mb-6 text-chalk-500">What are you training today?</p>

      {error && <p className="mb-4 text-red-400">{error}</p>}

      <div className="space-y-3">
        {types.map(({ type, blurb }) => (
          <button
            key={type}
            onClick={() => start(type)}
            disabled={creating !== null}
            className="w-full rounded-xl border border-graphite-700 bg-graphite-900 p-5 text-left active:bg-graphite-800 disabled:opacity-50"
          >
            <p className="text-xl font-semibold text-chalk-100">
              {creating === type ? "Starting…" : type}
            </p>
            <p className="text-sm text-chalk-500">{blurb}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
