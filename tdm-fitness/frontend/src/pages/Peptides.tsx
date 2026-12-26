import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calculator, Pencil, Plus } from "lucide-react";
import { api } from "../lib/api";
import type { Peptide, PeptideDose } from "../lib/types";
import { formatShortDate, todayIso } from "../lib/format";
import {
  describeDue,
  describeSchedule,
  formatMg,
  formatParts,
  formatUnits,
  peptideColors,
  splitDose,
  unitsForMg,
  wholeDoses,
} from "../lib/peptides";
import { fmt } from "../lib/nutrition";
import Card from "../components/Card";
import DoseCalendar from "../components/peptides/DoseCalendar";
import DoseDialog from "../components/peptides/DoseDialog";
import PeptideSheet from "../components/peptides/PeptideSheet";

type Open =
  | { kind: "add" }
  | { kind: "edit" | "vial"; peptide: Peptide }
  | { kind: "log"; peptideId: number; date: string }
  | { kind: "dose"; dose: PeptideDose };

export default function Peptides() {
  const today = todayIso();
  const [peptides, setPeptides] = useState<Peptide[] | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [error, setError] = useState<string | null>(null);

  function reload() {
    api
      .peptides(todayIso())
      .then((p) => {
        setPeptides(p);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }

  useEffect(reload, []);

  const close = () => setOpen(null);
  function saved() {
    close();
    reload();
  }

  const active = peptides?.filter((p) => p.isActive) ?? [];
  const stopped = peptides?.filter((p) => !p.isActive) ?? [];
  const colors = peptideColors(peptides ?? []);

  // Opens on the one still to take that day, if there's a choice.
  function logOn(date: string, peptideId?: number) {
    const id = peptideId ?? (active.find((p) => p.nextDue === date) ?? active[0])?.id;
    if (id !== undefined) setOpen({ kind: "log", peptideId: id, date });
  }

  return (
    <div className="space-y-4 p-4 pb-24">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-chalk-100">Peptides</h1>
        <div className="flex items-center gap-2">
          <Link to="/peptides/calculator" className="flex h-11 items-center gap-1.5 px-2 text-sm text-iron-400">
            <Calculator size={18} aria-hidden="true" />
            Calculator
          </Link>
          <button
            onClick={() => setOpen({ kind: "add" })}
            disabled={!peptides}
            className="flex items-center gap-1 rounded-lg border border-iron-600 px-3 py-1.5 text-sm text-iron-400"
          >
            <Plus size={16} aria-hidden="true" />
            Add
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-red-400">
          {error}
        </p>
      )}
      {!peptides && !error && <p className="text-chalk-500">Loading…</p>}

      {peptides?.length === 0 && (
        <Card>
          <p className="font-medium text-chalk-100">No peptides yet</p>
          <p className="mt-1 text-sm text-chalk-500">
            Add a vial to work out your dose, log it on the calendar and see how much is left.
          </p>
          <button onClick={() => setOpen({ kind: "add" })} className="btn-primary mt-4 w-full">
            Add a peptide
          </button>
        </Card>
      )}

      {active.map((p) => (
        <PeptideCard
          key={p.id}
          peptide={p}
          color={colors.get(p.id)}
          today={today}
          onLog={() => logOn(today, p.id)}
          onEdit={() => setOpen({ kind: "edit", peptide: p })}
          onNewVial={() => setOpen({ kind: "vial", peptide: p })}
        />
      ))}

      {peptides && peptides.length > 0 && (
        <DoseCalendar peptides={peptides} onLog={logOn} onEdit={(dose) => setOpen({ kind: "dose", dose })} />
      )}

      {stopped.length > 0 && (
        <section>
          <h2 className="mb-1 text-sm font-semibold text-chalk-500">Stopped</h2>
          {stopped.map((p) => (
            <button
              key={p.id}
              onClick={() => setOpen({ kind: "edit", peptide: p })}
              className="flex min-h-11 w-full items-center justify-between text-left text-chalk-300"
            >
              {p.name}
              <span className="text-xs text-chalk-500">{describeDue(p, today)}</span>
            </button>
          ))}
        </section>
      )}

      {open?.kind === "add" && <PeptideSheet mode="new" onClose={close} onSaved={saved} />}
      {(open?.kind === "edit" || open?.kind === "vial") && (
        <PeptideSheet mode={open.kind} peptide={open.peptide} onClose={close} onSaved={saved} />
      )}
      {open?.kind === "log" && (
        <DoseDialog
          // A stopped peptide's missed days can't come up, so active ones are enough.
          peptides={active}
          peptideId={open.peptideId}
          date={open.date}
          onClose={close}
          onSaved={saved}
        />
      )}
      {open?.kind === "dose" && peptides && (
        <DoseDialog
          peptides={peptides}
          peptideId={open.dose.peptideId}
          date={open.dose.date}
          dose={open.dose}
          onClose={close}
          onSaved={saved}
        />
      )}
    </div>
  );
}

function PeptideCard({
  peptide: p,
  color,
  today,
  onLog,
  onEdit,
  onNewVial,
}: {
  peptide: Peptide;
  color?: string;
  today: string;
  onLog: () => void;
  onEdit: () => void;
  onNewVial: () => void;
}) {
  const vial = p.vials[0];
  const units = unitsForMg(p.doseMg, vial);
  const dosesLeft = wholeDoses(vial.unitsLeft, units);
  const takenToday = p.lastDose === today;
  const low = dosesLeft <= 2;

  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-semibold text-chalk-100">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
            <span className="truncate">{p.name}</span>
          </h2>
          <p className={`text-sm ${p.daysLate > 0 ? "text-red-400" : "text-chalk-500"}`}>
            {takenToday ? "Taken today" : describeDue(p, today)}
          </p>
        </div>
        <button
          onClick={onEdit}
          aria-label={`Edit ${p.name}`}
          className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center text-chalk-500"
        >
          <Pencil size={18} />
        </button>
      </div>

      <p className="tabular mt-3 text-2xl font-bold text-chalk-100">
        {formatUnits(units)} <span className="text-sm font-normal text-chalk-500">= {formatMg(p.doseMg)}</span>
      </p>
      {vial.components.length > 1 && (
        <p className="tabular text-sm text-chalk-300">{formatParts(splitDose(p.doseMg, vial.components))}</p>
      )}
      <p className="text-xs text-chalk-500">{describeSchedule(p)}</p>

      <div className="mt-3">
        <div className="tabular mb-1 flex justify-between text-sm">
          <span className="text-chalk-100">
            {fmt(vial.unitsLeft, 1)} of {formatUnits(vial.totalUnits)} left
          </span>
          <span className={low ? "text-red-400" : "text-chalk-500"}>
            {dosesLeft} dose{dosesLeft === 1 ? "" : "s"}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-graphite-700">
          <div
            className={`h-full rounded-full ${low ? "bg-red-400" : "bg-iron-500"}`}
            style={{ width: `${Math.min(100, (vial.unitsLeft / vial.totalUnits) * 100)}%` }}
          />
        </div>
        <p className="mt-1 text-xs text-chalk-500">Mixed {formatShortDate(vial.mixedOn)}</p>
      </div>

      <div className="mt-4 flex gap-3">
        <button onClick={onNewVial} className="btn-secondary flex-1">
          New vial
        </button>
        <button onClick={onLog} className={`flex-1 ${takenToday ? "btn-secondary" : "btn-primary"}`}>
          {takenToday ? "Log another" : "Log dose"}
        </button>
      </div>
    </Card>
  );
}
