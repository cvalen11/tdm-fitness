import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight, HeartPulse, Library } from "lucide-react";
import { api } from "../lib/api";
import { formatShortDate, todayIso } from "../lib/format";
import { useStartWorkout } from "../lib/useStartWorkout";
import type { CardioSession, DashboardStats, WorkoutType } from "../lib/types";
import CardioSheet from "../components/CardioSheet";
import PastWorkouts from "../components/PastWorkouts";

const types: { type: WorkoutType; blurb: string }[] = [
  { type: "Push", blurb: "Chest, shoulders, triceps" },
  { type: "Pull", blurb: "Back, biceps, rear delts" },
  { type: "Legs", blurb: "Quads, hamstrings, glutes" },
  { type: "Upper", blurb: "Push + Pull in one session" },
];

export default function StartWorkout() {
  const { start, starting, error } = useStartWorkout();
  const [info, setInfo] = useState<DashboardStats["workouts"] | null>(null);
  const [cardio, setCardio] = useState<CardioSession[] | null>(null);
  const [cardioError, setCardioError] = useState<string | null>(null);
  // "new" = logging one, a session = editing it.
  const [cardioSheet, setCardioSheet] = useState<CardioSession | "new" | null>(null);
  const { hash } = useLocation();
  const past = useRef<HTMLElement>(null);

  // "See all" on Home links straight to the past workouts.
  useEffect(() => {
    if (hash === "#past") past.current?.scrollIntoView();
  }, [hash]);

  useEffect(() => {
    // Only adds hints; starting a workout works without it.
    api.dashboard(todayIso()).then((d) => setInfo(d.workouts)).catch(() => {});
  }, []);

  function loadCardio() {
    api
      .listCardio()
      .then((list) => {
        setCardio(list);
        setCardioError(null);
      })
      .catch((e) => setCardioError(e.message));
  }
  useEffect(loadCardio, []);

  const open = info?.open;

  return (
    <div className="p-4 pb-24">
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

      <div className="grid grid-cols-2 gap-3">
        {types.map(({ type, blurb }) => (
          <button
            key={type}
            onClick={() => start(type)}
            disabled={starting !== null}
            className="flex flex-col items-start gap-2 rounded-xl border border-graphite-700 bg-graphite-900 p-4 text-left active:bg-graphite-800 disabled:opacity-50"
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

      <button
        onClick={() => setCardioSheet("new")}
        className="mt-3 flex w-full items-center gap-3 rounded-xl border border-graphite-700 bg-graphite-900 p-4 text-left active:bg-graphite-800"
      >
        <HeartPulse size={24} className="shrink-0 text-iron-400" aria-hidden="true" />
        <span>
          <span className="block text-lg font-semibold text-chalk-100">Log cardio</span>
          <span className="block text-sm text-chalk-500">Optional. Doesn't change what's up next.</span>
        </span>
      </button>

      <Link
        to="/exercises"
        className="mt-4 flex h-11 items-center justify-center gap-2 text-sm text-iron-400"
      >
        <Library size={18} aria-hidden="true" />
        Exercise library
      </Link>

      {/* min-h lets "See all" scroll here before the list has loaded. */}
      <section ref={past} id="past" className="mt-6 min-h-screen scroll-mt-4">
        <h2 className="mb-3 text-lg font-semibold text-chalk-100">Past workouts</h2>
        <PastWorkouts cardio={cardio} cardioError={cardioError} onOpenCardio={setCardioSheet} />
      </section>

      {cardioSheet && (
        <CardioSheet
          session={cardioSheet === "new" ? undefined : cardioSheet}
          past={cardio ?? []}
          onClose={() => setCardioSheet(null)}
          onSaved={() => {
            setCardioSheet(null);
            loadCardio();
          }}
        />
      )}
    </div>
  );
}
