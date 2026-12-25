import { addDays } from "../lib/nutrition";
import { formatDate } from "../lib/format";

const WEEKS = 20;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Calendar of trained days: one column per week, Sunday at the top. */
export default function Heatmap({ dates, today }: { dates: string[]; today: string }) {
  const counts = new Map<string, number>();
  for (const d of dates) counts.set(d, (counts.get(d) ?? 0) + 1);

  const [y, m, d] = today.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const start = addDays(today, -weekday - (WEEKS - 1) * 7);
  const weeks = Array.from({ length: WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, day) => addDays(start, w * 7 + day))
  );
  const trained = [...counts.keys()].filter((x) => x >= start && x <= today).length;
  const monthOf = (week: string[]) => Number(week[0].slice(5, 7)) - 1;

  return (
    <div role="img" aria-label={`Trained on ${trained} days in the last ${WEEKS} weeks`}>
      <div className="flex gap-[3px]">
        {weeks.map((week, i) => (
          <div key={week[0]} className="min-w-0 flex-1">
            <p className="h-4 overflow-visible whitespace-nowrap text-[11px] leading-4 text-chalk-500">
              {i < WEEKS - 1 && (i === 0 ? monthOf(week) === monthOf(weeks[2]) : monthOf(week) !== monthOf(weeks[i - 1]))
                ? MONTHS[monthOf(week)]
                : ""}
            </p>
            <div className="space-y-[3px]">
              {week.map((date) => {
                const n = counts.get(date) ?? 0;
                return (
                  <div
                    key={date}
                    title={`${formatDate(date)}: ${n === 0 ? "rest" : `${n} workout${n === 1 ? "" : "s"}`}`}
                    className={`aspect-square rounded-[3px] ${
                      date > today ? "opacity-0" : n > 0 ? "bg-pr" : "bg-graphite-700"
                    } ${date === today ? "ring-1 ring-chalk-300" : ""}`}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
