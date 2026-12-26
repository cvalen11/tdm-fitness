import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ComposedChart, Bar } from "recharts";
import { api } from "../lib/api";
import type { DashboardStats, NutritionDay, NutritionTrendPoint } from "../lib/types";
import { formatShortDate, todayIso } from "../lib/format";
import GoalBars from "../components/nutrition/GoalBars";
import Card from "../components/Card";
import WeekDots from "../components/WeekDots";
import { useStartWorkout } from "../lib/useStartWorkout";
import { ChevronRight, Flame, Play, Settings, TrendingDown, TrendingUp, Minus, Trophy } from "lucide-react";

function restedText(daysAgo: number): string {
  if (daysAgo === 0) return "last trained today";
  if (daysAgo === 1) return "last trained yesterday";
  return `last trained ${daysAgo} days ago`;
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [today, setToday] = useState<NutritionDay | null>(null);
  const [trend, setTrend] = useState<NutritionTrendPoint[]>([]);
  const { start, starting, error: startError } = useStartWorkout();

  useEffect(() => {
    api.dashboard(todayIso()).then(setStats).catch((e) => setError(e.message));
    // Nutrition is a bonus here - if it fails, the rest of the dashboard still shows.
    api.nutritionDay(todayIso()).then(setToday).catch(() => {});
    api.nutritionTrend(todayIso(), 30).then(setTrend).catch(() => {});
  }, []);

  // A chart of one or two days is mostly empty - wait until there is a trend to show.
  const trendHasData = trend.filter((p) => p.calories !== null).length >= 3;

  if (error) {
    return <p className="p-6 text-red-400">{error}</p>;
  }
  if (!stats) {
    return <p className="p-6 text-chalk-500">Loading…</p>;
  }

  const { weight, workouts, streak } = stats;
  const { open, upNext } = workouts;
  const [thisYear, thisMonth] = todayIso().split("-").map(Number);
  // Offered in December, and in January for the year that just ended.
  const reviewYear = thisMonth === 12 ? thisYear : thisMonth === 1 ? thisYear - 1 : null;
  const TrendIcon =
    weight.change === null ? Minus : weight.change < 0 ? TrendingDown : weight.change > 0 ? TrendingUp : Minus;

  return (
    <div className="space-y-4 p-4 pb-24">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-chalk-100">Dashboard</h1>
        <div className="flex items-center">
          <Link to="/prs" className="flex h-11 items-center gap-1.5 px-2 text-sm text-pr">
            <Trophy size={18} aria-hidden="true" />
            PRs
          </Link>
          <Link
            to="/settings"
            className="-mr-2 flex h-11 w-11 items-center justify-center text-chalk-300"
            aria-label="Settings"
          >
            <Settings size={20} />
          </Link>
        </div>
      </div>

      {/* The one thing to do next */}
      {open ? (
        <Link
          to={`/workout/${open.id}`}
          className="flex items-center justify-between rounded-xl bg-iron-500 p-4 text-graphite-950 active:bg-iron-600"
        >
          <span>
            <span className="block text-lg font-semibold">Resume {open.workoutType}</span>
            <span className="block text-sm">
              {formatShortDate(open.date)} · {open.setsDone} set{open.setsDone === 1 ? "" : "s"} done
            </span>
          </span>
          <ChevronRight size={22} aria-hidden="true" />
        </Link>
      ) : (
        upNext && (
          <Card className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-chalk-500">Up next</p>
              <p className="text-lg font-semibold text-chalk-100">{upNext.workoutType}</p>
              <p className="text-sm text-chalk-500">{restedText(upNext.daysAgo)}</p>
            </div>
            <button
              onClick={() => start(upNext.workoutType)}
              disabled={starting !== null}
              className="btn-primary flex items-center gap-2 px-5"
              aria-label={`Start ${upNext.workoutType}`}
            >
              <Play size={18} aria-hidden="true" />
              {starting ? "Starting…" : "Start"}
            </button>
          </Card>
        )
      )}
      {startError && (
        <p role="alert" className="text-sm text-red-400">
          {startError}
        </p>
      )}

      <Link to="/progress" className="block">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <WeekDots done={streak.thisWeek} goal={streak.weeklyGoal} />
            <span className="flex shrink-0 items-center gap-1 text-sm text-iron-400">
              Streaks & milestones
              <ChevronRight size={16} aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 flex items-center gap-1 text-sm text-chalk-300">
            {streak.current > 0 && <Flame size={16} className="text-pr" aria-hidden="true" />}
            {streak.thisWeek} of {streak.weeklyGoal} this week
            {streak.current > 0 && ` · ${streak.current}-week streak`}
          </p>
        </Card>
      </Link>

      {reviewYear !== null && workouts.total > 0 && (
        <Link to={`/year/${reviewYear}`} className="block">
          <Card className="flex items-center justify-between border-pr/50">
            <p className="font-semibold text-pr">See your {reviewYear} in review</p>
            <ChevronRight size={18} className="text-pr" aria-hidden="true" />
          </Card>
        </Link>
      )}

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
          <div className="mt-3 h-32" role="img" aria-label={`Weight trend, now ${weight.current} lb`}>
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

      {/* Today's nutrition */}
      {today && (
        <Link to="/food" className="block">
          <Card>
            <p className="mb-1 text-xs uppercase tracking-wide text-chalk-500">Today's food</p>
            <GoalBars totals={today.totals} goals={today.goals} compact />
          </Card>
        </Link>
      )}

      {/* Calories vs weight: 7-day averages so daily noise doesn't hide the trend */}
      {trendHasData && (
        <Card>
          <p className="text-xs uppercase tracking-wide text-chalk-500">Calories vs weight · 30 days</p>
          <div className="mb-1 mt-1 flex gap-4 text-[11px] text-chalk-500">
            <span><span className="text-iron-400">■</span> Daily calories</span>
            <span><span className="text-iron-400">—</span> 7-day avg</span>
            <span><span className="text-pr">—</span> Weight trend</span>
          </div>
          <div className="h-40" role="img" aria-label="Daily calories and weight trend over 30 days">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={trend}>
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fill: "#8f8d89", fontSize: 11 }}
                  axisLine={{ stroke: "#2a2e33" }}
                  tickLine={false}
                  minTickGap={30}
                />
                <YAxis yAxisId="cal" hide domain={[0, "dataMax + 200"]} />
                <YAxis yAxisId="wt" orientation="right" hide domain={["dataMin - 2", "dataMax + 2"]} />
                <Tooltip
                  contentStyle={{ background: "#1f2226", border: "1px solid #2a2e33", borderRadius: 8 }}
                  labelFormatter={(v) => formatShortDate(v as string)}
                  formatter={(v: number, name: string) =>
                    name === "weightAvg" ? [`${v} lb`, "Weight (7-day)"] : name === "caloriesAvg" ? [`${v} kcal`, "Calories (7-day)"] : [`${v} kcal`, "Calories"]
                  }
                />
                <Bar yAxisId="cal" dataKey="calories" fill="#456180" radius={[2, 2, 0, 0]} />
                <Line yAxisId="cal" type="monotone" dataKey="caloriesAvg" stroke="#7f9cb8" strokeWidth={2} dot={false} connectNulls />
                <Line yAxisId="wt" type="monotone" dataKey="weightAvg" stroke="#e0a530" strokeWidth={2} dot={false} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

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

      <Card>
        <p className="mb-2 text-xs uppercase tracking-wide text-chalk-500">Workout frequency</p>
        <div className="flex gap-4">
          {(["Push", "Pull", "Legs", "Upper"] as const).map((type) => (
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
          <Link to="/workout/start#past" className="text-xs text-iron-400">
            See all
          </Link>
        </div>
        {workouts.recent.length === 0 && (
          <p className="text-sm text-chalk-500">No workouts logged yet.</p>
        )}
        <div className="space-y-2">
          {workouts.recent.map((w) => (
            <Link key={w.id} to={`/workout/${w.id}`} className="block">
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
