import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, CalendarHeart, ChevronRight, Flame, Trophy } from "lucide-react";
import { api } from "../lib/api";
import type { Milestone, ProgressStats } from "../lib/types";
import { formatDate, todayIso } from "../lib/format";
import BackButton from "../components/BackButton";
import Card from "../components/Card";
import Heatmap from "../components/Heatmap";
import WeekDots from "../components/WeekDots";

export default function Progress() {
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.progress(todayIso()).then(setStats).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!stats) return <p className="p-6 text-chalk-500">Loading…</p>;

  const { streak, totals, milestones } = stats;
  const groups = [...new Set(milestones.map((m) => m.group))];

  return (
    <div className="space-y-4 p-4 pb-24">
      <div>
        <BackButton />
        <h1 className="text-xl font-bold text-chalk-100">Streaks & milestones</h1>
      </div>

      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xs uppercase tracking-wide text-chalk-500">Weekly streak</h2>
            <p className="flex items-center gap-2 text-3xl font-bold tabular text-chalk-100">
              <Flame size={26} className={streak.current > 0 ? "text-pr" : "text-chalk-500"} aria-hidden="true" />
              {streak.current} <span className="text-base font-normal text-chalk-500">week{streak.current === 1 ? "" : "s"}</span>
            </p>
          </div>
          <p className="text-sm text-chalk-500">Best: {streak.best}</p>
        </div>
        <div className="mt-3">
          <WeekDots done={streak.thisWeek} goal={streak.weeklyGoal} />
        </div>
        <p className="mt-2 text-sm text-chalk-500">
          {streak.thisWeek} of {streak.weeklyGoal} workouts this week.{" "}
          <Link to="/settings" className="text-iron-400 underline">
            Change goal
          </Link>
        </p>
      </Card>

      <Card>
        <h2 className="mb-2 text-xs uppercase tracking-wide text-chalk-500">Days trained</h2>
        <Heatmap dates={stats.days.map((d) => d.date)} today={todayIso()} />
      </Card>

      {totals.workouts > 0 && (
        <Card>
          <h2 className="text-xs uppercase tracking-wide text-chalk-500">Lifted all time</h2>
          <p className="text-2xl font-bold tabular text-chalk-100">
            {Math.round(totals.volume).toLocaleString()} <span className="text-base font-normal text-chalk-500">lb</span>
          </p>
          {totals.comparison && <p className="text-sm text-chalk-300">That's {totals.comparison}.</p>}
        </Card>
      )}

      <div className="space-y-2">
        <Row to="/prs" icon={<Trophy size={20} className="text-pr" />} label="Personal records" />
        {stats.years.map((y) => (
          <Row
            key={y}
            to={`/year/${y}`}
            icon={<CalendarHeart size={20} className="text-iron-400" />}
            label={`${y} in review`}
          />
        ))}
      </div>

      <div>
        <h2 className="mb-2 text-lg font-semibold text-chalk-100">Milestones</h2>
        <div className="space-y-3">
          {groups.map((g) => (
            <MilestoneGroup key={g} name={g} items={milestones.filter((m) => m.group === g)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function Row({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-xl border border-graphite-700 bg-graphite-900 p-4 active:bg-graphite-800"
    >
      {icon}
      <span className="flex-1 font-medium text-chalk-100">{label}</span>
      <ChevronRight size={18} className="text-chalk-500" aria-hidden="true" />
    </Link>
  );
}

/** What's been reached, plus only the next one, so the list stays short. */
function MilestoneGroup({ name, items }: { name: string; items: Milestone[] }) {
  const reached = items.filter((m) => m.achievedOn !== null).reverse();
  const next = items.find((m) => m.achievedOn === null);

  return (
    <Card>
      <h3 className="text-xs uppercase tracking-wide text-chalk-500">{name}</h3>
      {next && (
        <div className="mt-2">
          <div className="flex justify-between gap-3 text-sm">
            <p className="text-chalk-100">Next: {next.title}</p>
            <p className="shrink-0 tabular text-chalk-500">
              {next.progress.toLocaleString()} / {next.target.toLocaleString()}
            </p>
          </div>
          <div
            className="mt-1.5 h-2 overflow-hidden rounded-full bg-graphite-700"
            role="progressbar"
            aria-label={next.title}
            aria-valuenow={next.progress}
            aria-valuemin={0}
            aria-valuemax={next.target}
          >
            <div className="h-full rounded-full bg-iron-500" style={{ width: `${(next.progress / next.target) * 100}%` }} />
          </div>
        </div>
      )}
      {reached.length > 0 && (
        <ul className="mt-3 space-y-2">
          {reached.map((m) => (
            <li key={m.id} className="flex items-center gap-2 text-sm">
              <Award size={18} className="shrink-0 text-pr" aria-label="Reached" />
              <span className="flex-1 text-chalk-100">{m.title}</span>
              <span className="text-xs text-chalk-500">{formatDate(m.achievedOn!)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
