import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "./api";
import { todayIso } from "./format";
import type { WorkoutType } from "./types";

/** Starts a workout and opens it. */
export function useStartWorkout() {
  const navigate = useNavigate();
  const [starting, setStarting] = useState<WorkoutType | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(type: WorkoutType) {
    setStarting(type);
    setError(null);
    try {
      // Created immediately, not just held in local state, so a closed
      // tab or dead phone battery mid-workout doesn't lose anything.
      // useDefaults pre-adds this type's default exercises with last
      // session's weights (reps blank) and a note of last session's reps.
      const workout = await api.createWorkout({ date: todayIso(), workoutType: type, useDefaults: true });
      navigate(`/workout/${workout.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start workout");
      setStarting(null);
    }
  }

  return { start, starting, error };
}
