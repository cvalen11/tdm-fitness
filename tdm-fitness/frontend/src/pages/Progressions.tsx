import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trophy } from "lucide-react";
import { api } from "../lib/api";
import type { Progression } from "../lib/types";
import { formatMetric, todayIso } from "../lib/format";
import Card from "../components/Card";
import Chips from "../components/Chips";
import Sparkline from "../components/Sparkline";

const GROUPS = (["All", "Push", "Pull", "Legs", "Cardio"] as const).map((g) => ({ id: g, name: g }));
type Group = (typeof GROUPS)[number]["id"];

const STATUSES = [
  { id: "climbing", name: "Climbing", count: "climbing", color: "text-emerald-400" },
  { id: "steady", name: "Steady", count: "steady", color: "text-chalk-300" },
  { id: "stalled", name: "Stalled", count: "stalled", color: "text-orange-300" },
  { id: "returning", name: "Back from a break", count: "back from a break", color: "text-iron-400" },
  { id: "new", name: "Just started", count: "just started", color: "text-chalk-500" },
  { id: "paused", name: "Paused", count: "paused", color: "text-chalk-500" },
] as const;

export default function Progressions() {
  const [items, setItems] = useState<Progression[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [group, setGroup] = useState<Group>("All");

  useEffect(() => {
    api.progressions(todayIso()).then(setItems).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!items) return <p className="p-6 text-chalk-500">Loading…</p>;

  // Biggest gains first, with anything not done lately at the end.
  const shown = items
    .filter((i) => group === "All" || i.group === group)
    .sort(
      (a, b) =>
        Number(a.status === "paused") - Number(b.status === "paused") ||
        (b.percent ?? -Infinity) - (a.percent ?? -Infinity) ||
        a.name.localeCompare(b.name)
    );
  const counts = STATUSES.map((s) => ({ ...s, n: shown.filter((i) => i.status === s.id).length })).filter((s) => s.n > 0);

  return (
    <div className="p-4 pb-24">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-xl font-bold text-chalk-100">Progressions</h1>
        <Link to="/prs" className="-mr-2 flex h-11 items-center gap-1.5 px-2 text-sm text-pr">
          <Trophy size={18} aria-hidden="true" />
          PRs
        </Link>
      </div>

      <Chips label="Show" options={GROUPS} value={group} onChange={setGroup} />

      {shown.length === 0 ? (
        <p className="mt-6 text-chalk-500">
          {group === "Cardio" ? "No cardio logged yet." : "Nothing logged here yet."}{" "}
          <Link to="/workout/start" className="text-iron-400 underline">
            {group === "Cardio" ? "Log some" : "Start a workout"}
          </Link>
          .
        </p>
      ) : (
        <>
          <p className="my-3 text-sm tabular text-chalk-500">{counts.map((s) => `${s.n} ${s.count}`).join(" · ")}</p>
          <Card className="!py-1">
            <ul className="divide-y divide-graphite-700">
              {shown.map((i) => (
                <Row key={i.id} item={i} />
              ))}
            </ul>
          </Card>
          <div className="mt-3 space-y-1 text-xs text-chalk-500">
            <p>Each line compares your first session with your latest one.</p>
            <p>Climbing: a new best within 2 weeks of your latest session.</p>
            <p>Stalled: 4 weeks or more, and at least 3 sessions, without a new best. Breaks don't count.</p>
            <p>Back from a break: your first 2 sessions after 4 weeks or more off.</p>
            <p>Paused: not done in the last 4 weeks.</p>
          </div>
        </>
      )}
    </div>
  );
}

function percentText({ percent, metric }: Progression): string | null {
  if (percent === null) return null;
  const n = Math.round(Math.abs(percent));
  if (n === 0) return "Same";
  const word = metric.lowerIsBetter ? (percent > 0 ? " faster" : " slower") : "";
  return `${percent > 0 ? "↑" : "↓"} ${n}%${word}`;
}

function Row({ item }: { item: Progression }) {
  const { metric, first, latest, values } = item;
  const status = STATUSES.find((s) => s.id === item.status)!;
  const percent = percentText(item);
  const show = (v: number) => formatMetric(v, metric.format);

  return (
    <li>
      <Link
        to={item.activity ? `/progressions/cardio/${item.activity}` : `/exercises/${item.exerciseId}`}
        className="flex items-center gap-3 py-3 active:bg-graphite-800"
      >
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold leading-snug text-chalk-100">{item.name}</span>
          <span className="block text-xs tabular text-chalk-500">
            {values.length > 1 ? `${show(first)} → ${show(latest)}` : show(latest)} {metric.unit}
          </span>
        </span>
        <Sparkline values={values} lowerIsBetter={metric.lowerIsBetter} />
        <span className="w-[6.25rem] shrink-0 text-right">
          {percent && <span className="block text-sm font-medium tabular text-chalk-100">{percent}</span>}
          <span className={`block text-xs ${status.color}`}>
            {status.name}
            {item.status === "stalled" && ` ${item.weeksSinceBest} wks`}
          </span>
        </span>
      </Link>
    </li>
  );
}
