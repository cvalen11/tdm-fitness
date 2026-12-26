import { useState } from "react";
import { api } from "../../lib/api";
import type { Peptide, PeptideDose } from "../../lib/types";
import { formatShortDate, todayIso } from "../../lib/format";
import {
  formatMg,
  formatParts,
  formatUnits,
  mgForUnits,
  plain,
  positive,
  splitDose,
  toMg,
  unitsForMg,
  vialOn,
} from "../../lib/peptides";
import { useDialog } from "../../lib/useDialog";
import ConfirmDialog from "../ConfirmDialog";
import { NumberInput, Toggle } from "./DoseCalculator";

type AmountUnit = "mg" | "mcg" | "units";

/** Logs a dose, or edits one when `dose` is given. */
export default function DoseDialog({
  peptides,
  peptideId,
  date: initialDate,
  dose,
  onClose,
  onSaved,
}: {
  /** The ones to choose from. */
  peptides: Peptide[];
  peptideId: number;
  date: string;
  dose?: PeptideDose;
  onClose: () => void;
  onSaved: () => void;
}) {
  const ref = useDialog<HTMLFormElement>(onClose);
  const today = todayIso();
  const [selectedId, setSelectedId] = useState(peptideId);
  const peptide = peptides.find((p) => p.id === selectedId) ?? peptides[0];
  const [date, setDate] = useState(initialDate);
  // Null until chosen: follows the date.
  const [vialId, setVialId] = useState<number | null>(dose?.vialId ?? null);
  const vial = peptide.vials.find((v) => v.id === vialId) ?? vialOn(peptide, date);
  const [unit, setUnit] = useState<AmountUnit>("mg");
  const [amount, setAmount] = useState(plain(dose?.mg ?? peptide.doseMg));
  const [notes, setNotes] = useState(dose?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const n = positive(amount);
  const units = n === null ? null : unit === "units" ? n : unitsForMg(toMg(n, unit), vial);
  const mg = units === null ? null : mgForUnits(units, vial);
  const available = vial.unitsLeft + (dose && dose.vialId === vial.id ? dose.units : 0);

  function changePeptide(id: number) {
    setSelectedId(id);
    setVialId(null);
    setUnit("mg");
    setAmount(plain(peptides.find((p) => p.id === id)?.doseMg ?? 0));
  }

  function changeUnit(next: AmountUnit) {
    if (mg !== null && units !== null) {
      setAmount(next === "units" ? plain(units, 2) : plain(next === "mg" ? mg : mg * 1000));
    }
    setUnit(next);
  }

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't save. Try again.");
      setBusy(false);
    }
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (units === null) return setError("Enter the amount you took.");
    if (!date || date > today) return setError("Pick today or an earlier day.");
    const data = { vialId: vial.id, date, units, notes: notes.trim() || null };
    run(() => (dose ? api.updateDose(dose.id, data) : api.logDose(data)));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center">
      <form
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dose-title"
        tabIndex={-1}
        noValidate
        onSubmit={save}
        className="max-h-[90vh] w-full max-w-sm space-y-4 overflow-y-auto rounded-t-2xl border border-graphite-700 bg-graphite-800 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none sm:rounded-2xl"
      >
        <h3 id="dose-title" className="text-lg font-semibold text-chalk-100">
          {dose ? "Edit" : "Log"} {peptide.name}
        </h3>

        {!dose && peptides.length > 1 && (
          <label className="block">
            <span className="field-label">Peptide</span>
            <select value={peptide.id} onChange={(e) => changePeptide(Number(e.target.value))} className="field">
              {peptides.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span aria-hidden="true" className="text-xs uppercase tracking-wide text-chalk-500">
              Amount taken
            </span>
            <Toggle
              label="Amount unit"
              options={["mg", "mcg", "units"] as const}
              value={unit}
              onChange={changeUnit}
            />
          </div>
          <NumberInput value={amount} onChange={setAmount} suffix={unit} label={`Amount taken in ${unit}`} />
          {units !== null && mg !== null && (
            <p role="status" className="tabular mt-2 text-sm text-chalk-300">
              {unit === "units" ? formatMg(mg) : `Draw to ${formatUnits(units)}`}
              {vial.components.length > 1 && (
                <span className="block text-chalk-500">{formatParts(splitDose(mg, vial.components))}</span>
              )}
            </p>
          )}
          {units !== null && units > available + 0.05 && (
            <p className="mt-1 text-sm text-red-400">Only {formatUnits(available)} should be left in this vial.</p>
          )}
          {!dose && peptide.lastDose === date && (
            <p className="mt-1 text-sm text-red-400">A dose is already logged for this day.</p>
          )}
        </div>

        <label className="block">
          <span className="field-label">Day</span>
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="field" />
        </label>

        {peptide.vials.length > 1 && (
          <label className="block">
            <span className="field-label">From vial</span>
            <select value={vial.id} onChange={(e) => setVialId(Number(e.target.value))} className="field">
              {peptide.vials.map((v, i) => (
                <option key={v.id} value={v.id}>
                  Mixed {formatShortDate(v.mixedOn)} ({i === 0 ? "in use, " : ""}
                  {formatUnits(v.unitsLeft)} left)
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block">
          <span className="field-label">Notes (optional)</span>
          <input
            value={notes}
            maxLength={500}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. left side"
            className="field"
          />
        </label>

        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="btn-primary flex-1">
            {busy ? "Saving…" : dose ? "Save" : "Log dose"}
          </button>
        </div>
        {dose && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
            className="w-full py-2 font-medium text-red-400"
          >
            Delete this dose
          </button>
        )}
      </form>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this dose?"
        message="Its units go back into the vial's count."
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (dose) run(() => api.deleteDose(dose.id));
        }}
      />
    </div>
  );
}
