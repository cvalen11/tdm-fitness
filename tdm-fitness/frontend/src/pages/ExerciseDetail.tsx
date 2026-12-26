import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "../lib/api";
import type { ExerciseStats, MetricSeries } from "../lib/types";
import { formatDate } from "../lib/format";
import Card from "../components/Card";
import ProgressPanel from "../components/ProgressPanel";

/** The ways to chart a lift. Bodyweight exercises only have reps. */
function liftMetrics({ progression, bestWeight }: ExerciseStats): MetricSeries[] {
  if (progression.length === 0) return [];
  const series = (
    key: "estimatedOneRepMax" | "topWeight" | "volume" | "topReps",
    label: string,
    unit: string
  ): MetricSeries => ({
    key,
    label,
    unit,
    format: "number",
    lowerIsBetter: false,
    points: progression
      .filter((p) => p[key] > 0)
      .map((p) => {
        // Same formula as the backend's estimateOneRepMax.
        const oneRepMax = (s: { weight: number; reps: number }) => (s.reps <= 1 ? s.weight : s.weight * (1 + s.reps / 30));
        const top = p.sets.reduce((a, b) => (oneRepMax(b) > oneRepMax(a) ? b : a));
        return {
          id: p.workoutId,
          date: p.date,
          value: p[key],
          detail: key === "estimatedOneRepMax" ? `${top.weight} × ${top.reps}` : undefined,
        };
      }),
  });
  return bestWeight > 0
    ? [
        series("estimatedOneRepMax", "Strength", "lb est. max"),
        series("topWeight", "Weight", "lb"),
        series("volume", "Volume", "lb lifted"),
      ]
    : [series("topReps", "Reps", "reps")];
}

export default function ExerciseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [stats, setStats] = useState<ExerciseStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .exerciseStats(Number(id))
      .then(setStats)
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!stats) return <p className="p-6 text-chalk-500">Loading...</p>;

  return (
    <div className="p-4 pb-24">
      <button onClick={() => navigate(-1)} className="mb-4 flex items-center gap-1 text-chalk-500">
        <ArrowLeft size={18} />
        Back
      </button>

      <h1 className="text-xl font-bold text-chalk-100">{stats.exercise.name}</h1>
      <p className="mb-4 text-sm text-chalk-500">{stats.exercise.workoutType}</p>

      <ProgressPanel metrics={liftMetrics(stats)} />

      <div className="mt-4 grid grid-cols-3 gap-3">
        <Card className="text-center">
          <p className="text-2xl font-bold tabular text-chalk-100">{stats.bestWeight}</p>
          <p className="text-xs text-chalk-500">Best weight</p>
        </Card>
        <Card className="text-center">
          <p className="text-2xl font-bold tabular text-chalk-100">{stats.bestReps}</p>
          <p className="text-xs text-chalk-500">Best reps</p>
        </Card>
        <Card className="text-center border-pr/40">
          <p className="text-2xl font-bold tabular text-pr">{stats.bestOneRepMax}</p>
          <p className="text-xs text-chalk-500">Est. 1RM</p>
        </Card>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-xs uppercase tracking-wide text-chalk-500">History</p>
        <div className="space-y-2">
          {[...stats.progression].reverse().map((p) => (
            <Card key={p.workoutId}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-chalk-100">{formatDate(p.date)}</p>
                <p className="text-xs tabular text-chalk-500">Est. 1RM {p.estimatedOneRepMax}</p>
              </div>
              <p className="mt-1 text-sm tabular text-chalk-300">
                {p.sets.map((s) => (s.weight > 0 ? `${s.weight}x${s.reps}` : `${s.reps} reps`)).join(", ")}
              </p>
            </Card>
          ))}
        </div>
        {stats.progression.length === 0 && (
          <p className="text-sm text-chalk-500">No history for this exercise yet.</p>
        )}
      </div>
    </div>
  );
}
