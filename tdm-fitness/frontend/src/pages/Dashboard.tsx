import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { api } from "../lib/api";
import type { DashboardStats } from "../lib/types";
import { formatShortDate } from "../lib/format";
import Card from "../components/Card";
import { TrendingDown, TrendingUp, Minus, Trophy, Flame } from "lucide-react";

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.dashboard().then(setStats).catch((e) => setError(e.message));
  }, []);

  if (error) {
    return <p className="p-6 text-red-400">{error}</p>;
  }
  if (!stats) {
    return <p className="p-6 text-chalk-500">Loading…</p>;
  }

  const { weight, workouts } = stats;
  const TrendIcon =
    weight.change === null ? Minus : weight.change < 0 ? TrendingDown : weight.change > 0 ? TrendingUp : Minus;

  return (
    <div className="space-y-4 p-4 pb-24">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-chalk-100">Dashboard</h1>
        <Link to="/prs" className="flex items-center gap-1.5 text-sm text-pr">
          <Trophy size={18} />
          PRs
        </Link>
      </div>

      {/* Weight overview */}
      <Card>
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-xs uppercase tracking-wide text-chalk-500">Current weight</p>
            <p className="text-3xl font-bold tabular text-chalk-100">
              {weight.current ?? "—"}
              {weight.current !== null && <span className="text-base text-chalk-500"> lb</span>}
            </p>
          </div>
          {weight.change !== null && (
            <div
              className={`flex items-center gap-1 text-sm font-medium ${
                weight.change < 0 ? "text-iron-400" : weight.change > 0 ? "text-pr" : "text-chalk-500"
              }`}
            >
              <TrendIcon size={16} />
              <span className="tabular">
                {weight.change > 0 ? "+" : ""}
                {weight.change} lb
              </span>
            </div>
          )}
        </div>

        {weight.history.length > 1 && (
          <div className="mt-3 h-32">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weight.history}>
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fill: "#8f8d89", fontSize: 11 }}
                  axisLine={{ stroke: "#2a2e33" }}
                  tickLine={false}
                  minTickGap={30}
                />
                <YAxis hide domain={["dataMin - 2", "dataMax + 2"]} />
                <Tooltip
                  contentStyle={{ background: "#1f2226", border: "1px solid #2a2e33", borderRadius: 8 }}
                  labelFormatter={(v) => formatShortDate(v as string)}
                  formatter={(v: number) => [`${v} lb`, "Trend"]}
                />
                <Line
                  type="monotone"
                  dataKey="rollingAverage"
                  stroke="#7f9cb8"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="weight"
                  stroke="#5c7fa0"
                  strokeWidth={1}
                  strokeOpacity={0.4}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        {weight.history.length === 0 && (
          <p className="mt-2 text-sm text-chalk-500">
            No weight entries yet.{" "}
            <Link to="/weight" className="text-iron-400 underline">
              Log your first one
            </Link>
            .
          </p>
        )}
      </Card>

      {/* Workout stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="text-center">
          <p className="text-2xl font-bold tabular text-chalk-100">{workouts.thisWeek}</p>
          <p className="text-xs text-chalk-500">This week</p>
        </Card>
        <Card className="text-center">
          <p className="text-2xl font-bold tabular text-chalk-100">{workouts.thisMonth}</p>
          <p className="text-xs text-chalk-500">This month</p>
        </Card>
        <Card className="text-center">
          <p className="text-2xl font-bold tabular text-chalk-100">{workouts.total}</p>
          <p className="text-xs text-chalk-500">All time</p>
        </Card>
      </div>

      {/* Nutrition summary */}
      <Card>
        <p className="mb-4 text-xs uppercase tracking-wide text-chalk-500 flex items-center gap-2">
          <Flame size={14} />
          Today's Nutrition
        </p>
        {workouts.nutrition.progress.calories.consumed === 0 &&
         workouts.nutrition.progress.protein.consumed === 0 &&
         workouts.nutrition.progress.carbs.consumed === 0 &&
         workouts.nutrition.progress.fat.consumed === 0 ? (
          <p className="text-sm text-chalk-500">
            No food entries yet.{" "}
            <Link to="/food" className="text-iron-400 underline">
              Log your first one
            </Link>
            .
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-chalk-500 mb-1">Calories</p>
              <p className="text-2xl font-bold tabular text-chalk-100">
                {workouts.nutrition.progress.calories.consumed.toLocaleString()} / {workouts.nutrition.progress.calories.goal.toLocaleString()}
              </p>
              <p className="text-sm tabular text-iron-400">
                {workouts.nutrition.progress.calories.remaining >= 0 ? '+' : ''}
                {workouts.nutrition.progress.calories.remaining.toLocaleString()} remaining
              </p>
            </div>
            <div>
              <p className="text-xs text-chalk-500 mb-1">Protein</p>
              <p className="text-2xl font-bold tabular text-chalk-100">
                {workouts.nutrition.progress.protein.consumed.toLocaleString()} / {workouts.nutrition.progress.protein.goal.toLocaleString()}g
              </p>
              <p className="text-sm tabular text-iron-400">
                {workouts.nutrition.progress.protein.remaining >= 0 ? '+' : ''}
                {workouts.nutrition.progress.protein.remaining.toLocaleString()}g remaining
              </p>
            </div>
            <div>
              <p className="text-xs text-chalk-500 mb-1">Carbohydrates</p>
              <p className="text-2xl font-bold tabular text-chalk-100">
                {workouts.nutrition.progress.carbs.consumed.toLocaleString()} / {workouts.nutrition.progress.carbs.goal.toLocaleString()}g
              </p>
              <p className="text-sm tabular text-iron-400">
                {workouts.nutrition.progress.carbs.remaining >= 0 ? '+' : ''}
                {workouts.nutrition.progress.carbs.remaining.toLocaleString()}g remaining
              </p>
            </div>
            <div>
              <p className="text-xs text-chalk-500 mb-1">Fat</p>
              <p className="text-2xl font-bold tabular text-chalk-100">
                {workouts.nutrition.progress.fat.consumed.toLocaleString()} / {workouts.nutrition.progress.fat.goal.toLocaleString()}g
              </p>
              <p className="text-sm tabular text-iron-400">
                {workouts.nutrition.progress.fat.remaining >= 0 ? '+' : ''}
                {workouts.nutrition.progress.fat.remaining.toLocaleString()}g remaining
              </p>
            </div>
          </div>
        )}
      </Card>

      <Card>
        <p className="mb-2 text-xs uppercase tracking-wide text-chalk-500">Push / Pull / Legs frequency</p>
        <div className="flex gap-4">
          {(["Push", "Pull", "Legs"] as const).map((type) => (
            <div key={type} className="flex-1">
              <p className="text-lg font-semibold tabular text-chalk-100">
                {workouts.frequencyByType[type]}
              </p>
              <p className="text-xs text-chalk-500">{type}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Recent workouts */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs uppercase tracking-wide text-chalk-500">Recent workouts</p>
          <Link to="/history" className="text-xs text-iron-400">
            See all
          </Link>
        </div>
        {workouts.recent.length === 0 && (
          <p className="text-sm text-chalk-500">No workouts logged yet.</p>
        )}
        <div className="space-y-2">
          {workouts.recent.map((w) => (
            <Link key={w.id} to={`/workout/${w.id}`}>
              <Card className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-chalk-100">
                    {w.workoutType} · {formatShortDate(w.date)}
                  </p>
                  <p className="text-xs text-chalk-500">{w.exerciseNames.join(", ")}</p>
                </div>
                <p className="text-sm tabular text-chalk-500">{w.totalVolume.toLocaleString()} lb</p>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
