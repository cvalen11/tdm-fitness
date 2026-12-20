import { Link } from "react-router-dom";
import type { Facts, NutritionGoals } from "../../lib/types";
import { fmt } from "../../lib/nutrition";

const ROWS: { key: keyof NutritionGoals & keyof Facts; label: string; unit: string }[] = [
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "fiber", label: "Fiber", unit: "g" },
];

function Bar({ value, goal }: { value: number; goal: number }) {
  const pct = Math.min(100, (value / goal) * 100);
  const over = value > goal * 1.05;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-graphite-700">
      <div className={`h-full rounded-full ${over ? "bg-pr" : "bg-iron-500"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Calories + macro totals for a day, with progress toward goals where set. */
export default function GoalBars({
  totals,
  goals,
  compact = false,
}: {
  totals: Facts;
  goals: NutritionGoals | null;
  compact?: boolean;
}) {
  const calGoal = goals?.calories ?? null;
  const left = calGoal === null ? null : calGoal - totals.calories;

  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-wide text-chalk-500">Calories</p>
          <p className="text-3xl font-bold tabular text-chalk-100">
            {fmt(totals.calories)}
            {calGoal !== null && <span className="text-base font-normal text-chalk-500"> / {calGoal}</span>}
          </p>
        </div>
        {left !== null && (
          <p className={`text-sm tabular ${left < 0 ? "text-pr" : "text-chalk-300"}`}>
            {left >= 0 ? `${fmt(left)} left` : `${fmt(-left)} over`}
          </p>
        )}
      </div>
      {calGoal !== null && (
        <div className="mt-2">
          <Bar value={totals.calories} goal={calGoal} />
        </div>
      )}

      <div className={`mt-4 grid gap-3 ${compact ? "grid-cols-2" : "grid-cols-4"}`}>
        {(compact ? ROWS.slice(0, 2) : ROWS).map(({ key, label, unit }) => {
          const value = totals[key] ?? 0;
          const goal = goals?.[key] ?? null;
          return (
            <div key={key}>
              <p className="text-sm tabular text-chalk-100">
                {fmt(value)}
                <span className="text-chalk-500">
                  {goal !== null ? ` / ${goal}` : ""}
                  {unit}
                </span>
              </p>
              <p className="mb-1 text-[11px] text-chalk-500">{label}</p>
              {goal !== null && goal > 0 && <Bar value={value} goal={goal} />}
            </div>
          );
        })}
      </div>

      {!goals?.calories && !compact && (
        <p className="mt-3 text-xs text-chalk-500">
          <Link to="/food/goals" className="text-iron-400 underline">
            Set daily goals
          </Link>{" "}
          to see how much you have left.
        </p>
      )}
    </div>
  );
}
