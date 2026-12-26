import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Library } from "lucide-react";
import { api } from "../lib/api";
import { formatShortDate, todayIso } from "../lib/format";
import { useStartWorkout } from "../lib/useStartWorkout";
import type { DashboardStats, WorkoutType } from "../lib/types";

const types: { type: WorkoutType; blurb: string }[] = [
  { type: "Push", blurb: "Chest, shoulders, triceps" },
  { type: "Pull", blurb: "Back, biceps, rear delts" },
  { type: "Legs", blurb: "Quads, hamstrings, glutes" },
  { type: "Upper", blurb: "Push + Pull in one session" },
];

export default function StartWorkout() {
  const { start, starting, error } = useStartWorkout();
  const [info, setInfo] = useState<DashboardStats["workouts"] | null>(null);

  useEffect(() => {
    // Only adds hints; starting a workout works without it.
    api.dashboard(todayIso()).then((d) => setInfo(d.workouts)).catch(() => {});
  }, []);

  const open = info?.open;

  return (
    <div className="flex min-h-[calc(100vh-64px)] flex-col justify-center p-4 pb-24">
      {open && (
        <Link
          to={`/workout/${open.id}`}
          className="mb-6 flex items-center justify-between rounded-xl bg-iron-500 p-5 text-graphite-950 active:bg-iron-600"
        >
          <span>
            <span className="block text-xl font-semibold">Resume {open.workoutType}</span>
            <span className="block text-sm">
              {formatShortDate(open.date)} · {open.setsDone} set{open.setsDone === 1 ? "" : "s"} done
            </span>
          </span>
          <ChevronRight size={24} aria-hidden="true" />
        </Link>
      )}

      <h1 className="mb-1 text-2xl font-bold text-chalk-100">Start a {open ? "new " : ""}workout</h1>
      <p className="mb-6 text-chalk-500">
        {open ? `This closes your open ${open.workoutType} workout.` : "What are you training today?"}
      </p>

      {error && (
        <p role="alert" className="mb-4 text-red-400">
          {error}
        </p>
      )}

      <div className="space-y-3">
        {types.map(({ type, blurb }) => (
          <button
            key={type}
            onClick={() => start(type)}
            disabled={starting !== null}
            className="flex w-full items-center justify-between rounded-xl border border-graphite-700 bg-graphite-900 p-5 text-left active:bg-graphite-800 disabled:opacity-50"
          >
            <span>
              <span className="block text-xl font-semibold text-chalk-100">
                {starting === type ? "Starting…" : type}
              </span>
              <span className="block text-sm text-chalk-500">{blurb}</span>
            </span>
            {!open && info?.upNext?.workoutType === type && (
              <span className="rounded-full border border-pr px-3 py-1 text-xs font-medium text-pr">Up next</span>
            )}
          </button>
        ))}
      </div>

      <Link
        to="/exercises"
        className="mt-6 flex h-11 items-center justify-center gap-2 text-sm text-iron-400"
      >
        <Library size={18} aria-hidden="true" />
        Exercise library
      </Link>
    </div>
  );
}
