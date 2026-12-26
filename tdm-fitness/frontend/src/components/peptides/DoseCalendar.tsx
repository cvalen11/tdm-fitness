import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus } from "lucide-react";
import { api } from "../../lib/api";
import type { Peptide, PeptideCalendar, PeptideDose } from "../../lib/types";
import { formatDate, todayIso } from "../../lib/format";
import { addDays } from "../../lib/nutrition";
import { WEEKDAYS, formatMg, formatParts, formatUnits, peptideColors } from "../../lib/peptides";
import Card from "../Card";

type State = "taken" | "due" | "missed";

const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();

/** First day of the month `offset` months from the one `iso` is in. */
function monthStart(iso: string, offset = 0): string {
  const [y, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 10);
}

/** Month of doses taken, due and missed, with the chosen day's details. */
export default function DoseCalendar({
  peptides,
  onLog,
  onEdit,
}: {
  /** Replaced after every change, which also reloads the month. */
  peptides: Peptide[];
  onLog: (date: string, peptideId?: number) => void;
  onEdit: (dose: PeptideDose) => void;
}) {
  const today = todayIso();
  const [month, setMonth] = useState(monthStart(today));
  const [selected, setSelected] = useState(today);
  const [data, setData] = useState<PeptideCalendar | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = addDays(month, -weekday(month));
  const monthEnd = addDays(monthStart(month, 1), -1);
  const end = addDays(monthEnd, 6 - weekday(monthEnd));

  useEffect(() => {
    let current = true;
    api
      .peptideCalendar(start, end, today)
      .then((d) => {
        if (!current) return;
        setData(d);
        setError(null);
      })
      .catch((e) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [start, end, today, peptides]);

  function goTo(offset: number) {
    const next = monthStart(month, offset);
    setMonth(next);
    setSelected(next === monthStart(today) ? today : next);
  }

  const colors = peptideColors(peptides);
  const nameOf = (id: number) => peptides.find((p) => p.id === id)?.name ?? "Peptide";

  const marks = new Map<string, { peptideId: number; state: State }[]>();
  function mark(date: string, peptideId: number, state: State) {
    const day = marks.get(date) ?? [];
    if (!day.some((m) => m.peptideId === peptideId && m.state === state)) day.push({ peptideId, state });
    marks.set(date, day);
  }
  data?.doses.forEach((d) => mark(d.date, d.peptideId, "taken"));
  data?.missed.forEach((d) => mark(d.date, d.peptideId, "missed"));
  data?.due.forEach((d) => mark(d.date, d.peptideId, "due"));

  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);

  const dayDoses = data?.doses.filter((d) => d.date === selected) ?? [];
  const dayOpen = (marks.get(selected) ?? []).filter((m) => m.state !== "taken");
  const [y, m] = month.split("-").map(Number);
  const title = new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <Card>
      <div className="mb-2 flex items-center justify-between">
        <button
          onClick={() => goTo(-1)}
          className="flex h-11 w-11 items-center justify-center text-chalk-300"
          aria-label="Previous month"
        >
          <ChevronLeft size={20} />
        </button>
        <h2 aria-live="polite" className="font-semibold text-chalk-100">
          {title}
        </h2>
        <button
          onClick={() => goTo(1)}
          className="flex h-11 w-11 items-center justify-center text-chalk-300"
          aria-label="Next month"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {error && <p className="mb-2 text-sm text-red-400">{error}</p>}

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} aria-hidden="true" className="text-xs text-chalk-500">
            {d}
          </span>
        ))}
        {days.map((date) => {
          const dayMarks = marks.get(date) ?? [];
          const summary = dayMarks.map((x) => `${nameOf(x.peptideId)} ${x.state}`).join(", ");
          return (
            <button
              key={date}
              onClick={() => setSelected(date)}
              aria-pressed={date === selected}
              aria-label={`${formatDate(date)}${date === today ? ", today" : ""}: ${summary || "nothing"}`}
              className={`flex h-12 flex-col items-center gap-1 rounded-lg pt-1.5 text-sm ${
                date === selected ? "bg-graphite-700" : ""
              } ${date === today ? "ring-1 ring-chalk-300" : ""} ${
                date >= month && date <= monthEnd ? "text-chalk-100" : "text-chalk-500 opacity-60"
              }`}
            >
              <span className="tabular leading-none">{Number(date.slice(8))}</span>
              <span className="flex flex-wrap justify-center gap-0.5">
                {dayMarks.map((x) => (
                  <Mark key={`${x.peptideId}-${x.state}`} state={x.state} color={colors.get(x.peptideId)} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-chalk-500">
        {(["taken", "due", "missed"] as const).map((state) => (
          <span key={state} className="flex items-center gap-1.5 capitalize">
            <Mark state={state} color="#c9c7c1" />
            {state}
          </span>
        ))}
      </div>

      <div className="mt-4 border-t border-graphite-700 pt-3">
        <h3 className="mb-1 text-sm font-semibold text-chalk-100">
          {selected === today ? "Today" : formatDate(selected)}
        </h3>
        {data && dayDoses.length === 0 && dayOpen.length === 0 && (
          <p className="py-2 text-sm text-chalk-500">Nothing {selected > today ? "due" : "logged"}.</p>
        )}
        <ul>
          {dayDoses.map((d) => (
            <li key={d.id}>
              <button
                onClick={() => onEdit(d)}
                aria-label={`Edit ${nameOf(d.peptideId)} dose, ${formatMg(d.mg)}`}
                className="flex min-h-11 w-full items-center gap-2 py-2 text-left"
              >
                <Mark state="taken" color={colors.get(d.peptideId)} />
                <span className="min-w-0 flex-1">
                  <span className="block text-chalk-100">{nameOf(d.peptideId)}</span>
                  <span className="tabular block text-xs text-chalk-500">
                    {formatMg(d.mg)} · {formatUnits(d.units)}
                    {d.parts.length > 1 && ` · ${formatParts(d.parts)}`}
                    {d.notes && ` · ${d.notes}`}
                  </span>
                </span>
                <Pencil size={16} aria-hidden="true" className="text-chalk-500" />
              </button>
            </li>
          ))}
          {dayOpen.map((x) => (
            <li key={`${x.peptideId}-${x.state}`} className="flex min-h-11 items-center gap-2 py-2">
              <Mark state={x.state} color={colors.get(x.peptideId)} />
              <span className="min-w-0 flex-1">
                <span className="block text-chalk-100">{nameOf(x.peptideId)}</span>
                <span className="block text-xs capitalize text-chalk-500">{x.state}</span>
              </span>
              {selected <= today && (
                <button
                  onClick={() => onLog(selected, x.peptideId)}
                  aria-label={`Log ${nameOf(x.peptideId)}`}
                  className="h-11 px-3 text-sm text-iron-400"
                >
                  Log
                </button>
              )}
            </li>
          ))}
        </ul>
        {selected <= today && peptides.some((p) => p.isActive) && (
          <button onClick={() => onLog(selected)} className="flex h-11 items-center gap-1 text-sm text-iron-400">
            <Plus size={16} aria-hidden="true" />
            Log another dose
          </button>
        )}
      </div>
    </Card>
  );
}

/** Dot = taken, ring = due, cross = missed. */
function Mark({ state, color }: { state: State; color?: string }) {
  return (
    <svg viewBox="0 0 8 8" width="8" height="8" aria-hidden="true" className="shrink-0">
      {state === "taken" && <circle cx="4" cy="4" r="4" fill={color} />}
      {state === "due" && <circle cx="4" cy="4" r="3.2" fill="none" stroke={color} strokeWidth="1.5" />}
      {state === "missed" && <path d="M1 1l6 6M7 1l-6 6" stroke={color} strokeWidth="1.7" strokeLinecap="round" />}
    </svg>
  );
}
