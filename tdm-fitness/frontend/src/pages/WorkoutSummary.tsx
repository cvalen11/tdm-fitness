import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Award, Flame, Trophy } from "lucide-react";
import { api } from "../lib/api";
import type { WorkoutResult } from "../lib/types";
import { formatShortDate, formatWeight, todayIso } from "../lib/format";
import Card from "../components/Card";
import Confetti from "../components/Confetti";
import WeekDots from "../components/WeekDots";

function prText(pr: WorkoutResult["prs"][number]): string {
  if (pr.kind === "weight") return `${formatWeight(pr.value)} lb, up from ${formatWeight(pr.previous)}`;
  if (pr.kind === "oneRepMax") {
    return `Est. 1RM ${formatWeight(pr.value)} lb, up from ${formatWeight(pr.previous)}`;
  }
  return `${pr.value} reps, up from ${pr.previous}`;
}

export default function WorkoutSummary() {
  const { id } = useParams();
  const location = useLocation();
  const justFinished = (location.state as { justFinished?: boolean } | null)?.justFinished ?? false;
  const [result, setResult] = useState<WorkoutResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.workoutResult(Number(id), todayIso()).then(setResult).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!result) return <p className="p-6 text-chalk-500">Loading…</p>;

  const { previous, prs, milestones, streak, weeklyGoal } = result;
  const difference = previous ? result.volume - previous.volume : 0;
  const celebrate = prs.length > 0 || milestones.length > 0;
  const toGo = weeklyGoal - streak.thisWeek;

  const stats = [
    { label: "Sets done", value: `${result.setsDone}/${result.setsPlanned}` },
    { label: "Volume (lb)", value: Math.round(result.volume).toLocaleString() },
    ...(result.durationMinutes ? [{ label: "Minutes", value: String(result.durationMinutes) }] : []),
  ];

  return (
    <div className="space-y-4 p-4 pb-24">
      {justFinished && celebrate && <Confetti />}

      <div className="pt-4 text-center">
        <h1 className="text-2xl font-bold text-chalk-100">
          {justFinished ? "Workout complete" : "Workout summary"}
        </h1>
        <p className="text-chalk-500">
          {result.workoutType} · {formatShortDate(result.date)}
        </p>
      </div>

      <div className={`grid gap-3 ${stats.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {stats.map((s) => (
          <Card key={s.label} className="text-center">
            <p className="text-xl font-bold tabular text-chalk-100">{s.value}</p>
            <p className="text-xs text-chalk-500">{s.label}</p>
          </Card>
        ))}
      </div>

      {previous && (
        <p className="text-center text-sm text-chalk-300">
          {Math.round(difference) === 0 ? (
            "Same volume as"
          ) : (
            <>
              <span className={`font-semibold tabular ${difference > 0 ? "text-pr" : "text-chalk-100"}`}>
                {Math.abs(Math.round(difference)).toLocaleString()} lb {difference > 0 ? "more" : "less"}
              </span>{" "}
              than
            </>
          )}{" "}
          your last {result.workoutType} ({formatShortDate(previous.date)})
        </p>
      )}

      {prs.length > 0 && (
        <Card className="border-pr/50">
          <h2 className="mb-2 flex items-center gap-2 font-semibold text-pr">
            <Trophy size={18} aria-hidden="true" />
            {prs.length} new record{prs.length === 1 ? "" : "s"}
          </h2>
          <ul className="space-y-2">
            {prs.map((pr) => (
              <li key={pr.exerciseId}>
                <p className="font-medium text-chalk-100">{pr.name}</p>
                <p className="text-sm tabular text-chalk-300">{prText(pr)}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {milestones.length > 0 && (
        <Card className="border-pr/50">
          <h2 className="mb-2 flex items-center gap-2 font-semibold text-pr">
            <Award size={18} aria-hidden="true" />
            Milestone{milestones.length === 1 ? "" : "s"} reached
          </h2>
          <ul className="space-y-2">
            {milestones.map((m) => (
              <li key={m.id}>
                <p className="font-medium text-chalk-100">{m.title}</p>
                <p className="text-sm text-chalk-300">{m.detail}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {justFinished && (
        <Card>
          <div className="flex items-center justify-between gap-3">
            <WeekDots done={streak.thisWeek} goal={weeklyGoal} />
            {streak.current > 0 && (
              <p className="flex items-center gap-1 text-sm font-medium text-pr">
                <Flame size={16} aria-hidden="true" />
                {streak.current}-week streak
              </p>
            )}
          </div>
          <p className="mt-2 text-sm text-chalk-300">
            {toGo > 0 ? `${toGo} more this week to hit your goal.` : "Weekly goal reached."}
          </p>
        </Card>
      )}

      <Card>
        <h2 className="mb-2 text-xs uppercase tracking-wide text-chalk-500">What you did</h2>
        {result.exercises.length === 0 && <p className="text-sm text-chalk-500">No sets were logged.</p>}
        <ul className="space-y-2">
          {result.exercises.map((e) => (
            <li key={e.exerciseId}>
              <p className="text-sm font-medium text-chalk-100">
                {e.name}
                {e.isFirstTime && <span className="ml-2 text-xs font-normal text-iron-400">First time</span>}
              </p>
              <p className="text-sm tabular text-chalk-500">
                {e.sets
                  .map((s) => (s.weight > 0 ? `${formatWeight(s.weight)}×${s.reps}` : `${s.reps} reps`))
                  .join(", ")}
              </p>
            </li>
          ))}
        </ul>
      </Card>

      <Link to="/" className="btn-primary block w-full text-center text-lg">
        Done
      </Link>
      <Link to={`/workout/${result.id}`} className="btn-secondary block w-full text-center">
        Edit this workout
      </Link>
    </div>
  );
}
