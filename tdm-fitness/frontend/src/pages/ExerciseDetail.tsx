import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { api } from "../lib/api";
import type { ExerciseStats } from "../lib/types";
import { formatShortDate, formatDate } from "../lib/format";
import Card from "../components/Card";

export default function ExerciseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [stats, setStats] = useState<ExerciseStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [metric, setMetric] = useState<"topWeight" | "estimatedOneRepMax" | "volume">(
    "estimatedOneRepMax"
  );

  useEffect(() => {
    api
      .exerciseStats(Number(id))
      .then(setStats)
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!stats) return <p className="p-6 text-chalk-500">Loading...</p>;

  const metricLabels = {
    topWeight: "Top weight",
    estimatedOneRepMax: "Estimated 1RM",
    volume: "Volume",
  };

  return (
    <div className="p-4 pb-24">
      <button onClick={() => navigate(-1)} className="mb-4 flex items-center gap-1 text-chalk-500">
        <ArrowLeft size={18} />
        Back
      </button>

      <h1 className="text-xl font-bold text-chalk-100">{stats.exercise.name}</h1>
      <p className="mb-4 text-sm text-chalk-500">{stats.exercise.workoutType}</p>

      <div className="grid grid-cols-3 gap-3">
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

      {stats.progression.length > 1 && (
        <Card className="mt-4">
          <div className="mb-2 flex gap-2">
            {(Object.keys(metricLabels) as (keyof typeof metricLabels)[]).map((m) => (
              <button
                key={m}
                onClick={() => setMetric(m)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  metric === m ? "bg-iron-500 text-graphite-950" : "border border-graphite-700 text-chalk-500"
                }`}
              >
                {metricLabels[m]}
              </button>
            ))}
          </div>
          <div className="h-40" role="img" aria-label={`${metricLabels[metric]} over time`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.progression}>
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fill: "#8f8d89", fontSize: 11 }}
                  axisLine={{ stroke: "#2a2e33" }}
                  tickLine={false}
                  minTickGap={30}
                />
                <YAxis hide domain={["dataMin - 5", "dataMax + 5"]} />
                <Tooltip
                  contentStyle={{ background: "#1f2226", border: "1px solid #2a2e33", borderRadius: 8 }}
                  labelFormatter={(v) => formatShortDate(v as string)}
                />
                <Line type="monotone" dataKey={metric} stroke="#7f9cb8" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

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
