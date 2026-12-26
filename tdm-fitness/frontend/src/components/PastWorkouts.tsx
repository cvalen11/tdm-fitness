import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import type { CardioSession, WorkoutSummary } from "../lib/types";
import { formatDate } from "../lib/format";
import CardioCard from "./CardioCard";
import Card from "./Card";

const PAGE_SIZE = 30;

const typeColors: Record<string, string> = {
  Push: "text-iron-400",
  Pull: "text-pr",
  Legs: "text-chalk-100",
  Upper: "text-chalk-300",
};

/** Every past workout and cardio session, newest first. Shown on the Workout page. */
export default function PastWorkouts({
  cardio,
  cardioError,
  onOpenCardio,
}: {
  /** Newest first; null while loading. */
  cardio: CardioSession[] | null;
  cardioError: string | null;
  onOpenCardio: (session: CardioSession) => void;
}) {
  const [workouts, setWorkouts] = useState<WorkoutSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listWorkouts(0, PAGE_SIZE)
      .then((page) => {
        setWorkouts(page);
        setHasMore(page.length === PAGE_SIZE);
      })
      .catch((e) => setError(e.message));
  }, []);

  async function loadMore() {
    if (!workouts) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await api.listWorkouts(workouts.length, PAGE_SIZE);
      setWorkouts([...workouts, ...page]);
      setHasMore(page.length === PAGE_SIZE);
    } catch {
      setMoreError("Couldn't load more. Check your connection and try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  if (error) {
    return (
      <p role="alert" className="text-red-400">
        {error}
      </p>
    );
  }
  if (!workouts) return <p className="text-chalk-500">Loading…</p>;

  // Workouts load a page at a time, so cardio older than the last one shown
  // waits for its page.
  const oldest = hasMore ? workouts[workouts.length - 1].date : "";
  const items = [
    ...(cardio ?? []).filter((c) => c.date >= oldest).map((c) => ({ date: c.date, cardio: c, workout: null })),
    ...workouts.map((w) => ({ date: w.date, cardio: null, workout: w })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      {cardioError && (
        <p role="alert" className="mb-3 text-sm text-red-400">
          Couldn't load cardio: {cardioError}
        </p>
      )}
      {items.length === 0 && <p className="text-chalk-500">No workouts yet. Start your first one above.</p>}

      <div className="space-y-2">
        {items.map(({ cardio: c, workout: w }) =>
          c ? (
            <CardioCard key={`cardio-${c.id}`} session={c} onOpen={() => onOpenCardio(c)} />
          ) : (
            <WorkoutCard key={w.id} workout={w} />
          )
        )}
      </div>

      {moreError && (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {moreError}
        </p>
      )}
      {hasMore && (
        <button onClick={loadMore} disabled={loadingMore} className="btn-secondary mt-4 w-full">
          {loadingMore ? "Loading…" : "Load older workouts"}
        </button>
      )}
    </div>
  );
}

function WorkoutCard({ workout: w }: { workout: WorkoutSummary }) {
  return (
    <Link to={`/workout/${w.id}`} className="block">
      <Card>
        <div className="flex items-center justify-between">
          <p className={`font-semibold ${typeColors[w.workoutType]}`}>
            {w.workoutType}
            {w.isOpen && (
              <span className="ml-2 rounded-full bg-iron-500 px-2 py-0.5 text-xs font-medium text-graphite-950">
                Open
              </span>
            )}
          </p>
          <p className="text-sm tabular text-chalk-500">{formatDate(w.date)}</p>
        </div>
        <p className="mt-1 text-sm text-chalk-300">
          {w.exerciseNames.length > 0 ? w.exerciseNames.join(", ") : "No exercises logged"}
        </p>
        <div className="mt-2 flex gap-4 text-xs text-chalk-500">
          <span>{w.exerciseCount} exercises</span>
          <span>{w.setCount} sets</span>
          <span className="tabular">{w.totalVolume.toLocaleString()} lb volume</span>
        </div>
        {w.notes && <p className="mt-2 text-xs italic text-chalk-500">"{w.notes}"</p>}
      </Card>
    </Link>
  );
}
