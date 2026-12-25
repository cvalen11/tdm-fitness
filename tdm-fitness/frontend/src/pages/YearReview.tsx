import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../lib/api";
import type { YearReview as Review } from "../lib/types";
import { formatWeight } from "../lib/format";
import BackButton from "../components/BackButton";
import Card from "../components/Card";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function YearReview() {
  const { year } = useParams();
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setReview(null);
    api.yearReview(Number(year)).then(setReview).catch((e) => setError(e.message));
  }, [year]);

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!review) return <p className="p-6 text-chalk-500">Loading…</p>;

  const mostInMonth = Math.max(...review.byMonth, 1);
  const busiest = review.byMonth.indexOf(Math.max(...review.byMonth));

  const facts: { label: string; value: string; note?: string }[] = [
    { label: "New records", value: String(review.prCount) },
    { label: "Best streak", value: `${review.bestStreakWeeks} week${review.bestStreakWeeks === 1 ? "" : "s"}` },
  ];
  if (review.topWeekday) {
    facts.push({ label: "Favorite day", value: DAYS[review.topWeekday.day], note: `${review.topWeekday.workouts} workouts` });
  }
  if (review.favoriteExercise) {
    facts.push({ label: "Most done", value: review.favoriteExercise.name, note: `${review.favoriteExercise.sets} sets` });
  }
  if (review.weightChange !== null) {
    facts.push({ label: "Body weight", value: `${review.weightChange > 0 ? "+" : ""}${review.weightChange} lb` });
  }
  if (review.foodDays > 0) {
    facts.push({ label: "Food logged", value: `${review.foodDays} day${review.foodDays === 1 ? "" : "s"}` });
  }

  return (
    <div className="space-y-4 p-4 pb-24">
      <div>
        <BackButton />
        <h1 className="text-3xl font-bold text-chalk-100">Your {review.year}</h1>
      </div>

      {review.workouts === 0 ? (
        <p className="text-chalk-500">No workouts were logged in {review.year}.</p>
      ) : (
        <>
          <Card className="border-pr/50 text-center">
            <p className="text-5xl font-bold tabular text-pr">{review.workouts}</p>
            <p className="text-chalk-100">workout{review.workouts === 1 ? "" : "s"}</p>
            <p className="mt-1 text-sm text-chalk-500">
              {review.sets.toLocaleString()} sets and {review.reps.toLocaleString()} reps over {review.daysTrained} days
            </p>
          </Card>

          <Card className="text-center">
            <p className="text-3xl font-bold tabular text-chalk-100">{Math.round(review.volume).toLocaleString()} lb</p>
            <p className="text-chalk-300">lifted in total{review.comparison ? `, ${review.comparison}` : ""}</p>
          </Card>

          <Card>
            <h2 className="mb-3 text-xs uppercase tracking-wide text-chalk-500">Workouts per month</h2>
            <div className="flex h-28 items-end gap-1.5">
              {review.byMonth.map((n, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end">
                  <span className="sr-only">
                    {MONTHS[i]}: {n}
                  </span>
                  <span className="text-[11px] tabular text-chalk-300" aria-hidden="true">
                    {n || ""}
                  </span>
                  <div
                    className={`w-full rounded-t ${i === busiest ? "bg-pr" : "bg-iron-500"}`}
                    style={{ height: `${(n / mostInMonth) * 70}%` }}
                  />
                  <span className="mt-1 text-[11px] text-chalk-500" aria-hidden="true">
                    {MONTHS[i][0]}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-sm text-chalk-300">Busiest month: {MONTHS[busiest]}</p>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            {facts.map((f) => (
              <Card key={f.label}>
                <p className="text-xs text-chalk-500">{f.label}</p>
                <p className="text-lg font-semibold text-chalk-100">{f.value}</p>
                {f.note && <p className="text-xs text-chalk-500">{f.note}</p>}
              </Card>
            ))}
          </div>

          {review.bestLifts.length > 0 && (
            <Card>
              <h2 className="text-xs uppercase tracking-wide text-chalk-500">Biggest lifts</h2>
              <p className="mb-2 text-xs text-chalk-500">Estimated 1RM, and the gain since your first session of the year</p>
              <ul className="space-y-2">
                {review.bestLifts.map((l) => (
                  <li key={l.exerciseId} className="flex items-baseline justify-between gap-3">
                    <span className="text-chalk-100">{l.name}</span>
                    <span className="shrink-0 tabular text-chalk-300">
                      {formatWeight(l.oneRepMax)} lb
                      {l.gain > 0 && <span className="ml-2 text-sm text-pr">+{formatWeight(l.gain)}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
