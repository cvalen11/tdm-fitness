import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import type { WorkoutSummary } from "../lib/types";
import { formatDate } from "../lib/format";
import Card from "../components/Card";

const typeColors: Record<string, string> = {
  Push: "text-iron-400",
  Pull: "text-pr",
  Legs: "text-chalk-100",
};

export default function History() {
  const [workouts, setWorkouts] = useState<WorkoutSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.listWorkouts().then(setWorkouts).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!workouts) return <p className="p-6 text-chalk-500">Loading...</p>;

  return (
    <div className="p-4 pb-24">
      <h1 className="mb-4 text-xl font-bold text-chalk-100">Workout History</h1>

      {workouts.length === 0 && (
        <p className="text-chalk-500">
          No workouts yet.{" "}
          <Link to="/workout/start" className="text-iron-400 underline">
            Start one
          </Link>
          .
        </p>
      )}

      <div className="space-y-2">
        {workouts.map((w) => (
          <Link key={w.id} to={`/workout/${w.id}`}>
            <Card>
              <div className="flex items-center justify-between">
                <p className={`font-semibold ${typeColors[w.workoutType]}`}>{w.workoutType}</p>
                <p className="text-sm tabular text-chalk-500">{formatDate(w.date)}</p>
              </div>
              <p className="mt-1 text-sm text-chalk-300">
                {(w.exerciseNames?.length ?? 0) > 0 ? (w.exerciseNames?.join(", ") ?? "No exercises logged") : "No exercises logged"}
              </p>
              <div className="mt-2 flex gap-4 text-xs text-chalk-500">
                <span>{w.exerciseCount ?? 0} exercises</span>
                <span>{w.setCount ?? 0} sets</span>
                <span className="tabular">{w.totalVolume?.toLocaleString() ?? 0} lb volume</span>
              </div>
              {w.notes && <p className="mt-2 text-xs italic text-chalk-500">"{w.notes}"</p>}
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
