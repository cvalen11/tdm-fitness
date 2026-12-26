import { useState } from "react";
import { api } from "../../lib/api";
import type { Peptide, PeptideSchedule, VialInput } from "../../lib/types";
import { todayIso } from "../../lib/format";
import {
  UNITS_PER_ML,
  WEEKDAYS,
  calculate,
  draftFor,
  emptyDraft,
  plain,
  positive,
  type VialDraft,
} from "../../lib/peptides";
import ConfirmDialog from "../ConfirmDialog";
import Sheet from "../nutrition/Sheet";
import DoseCalculator, { NumberInput } from "./DoseCalculator";

type Props = {
  onClose: () => void;
  onSaved: () => void;
} & (
  | { mode: "new"; draft?: VialDraft }
  // "edit" changes the peptide and its vial in use, "vial" starts the next one.
  | { mode: "edit" | "vial"; peptide: Peptide }
);

type ScheduleChoice = "none" | "daily" | "interval" | "weekdays";

export default function PeptideSheet(props: Props) {
  const { mode, onClose, onSaved } = props;
  const peptide = props.mode === "new" ? null : props.peptide;
  const vial = peptide?.vials[0];
  const today = todayIso();

  const [name, setName] = useState(peptide?.name ?? "");
  const [draft, setDraft] = useState<VialDraft>(
    props.mode === "new" ? (props.draft ?? emptyDraft) : draftFor(props.peptide)
  );
  const [mixedOn, setMixedOn] = useState(mode === "edit" && vial ? vial.mixedOn : today);
  // Null until typed in: follows the water amount.
  const [unitsLeft, setUnitsLeft] = useState<string | null>(null);
  const [choice, setChoice] = useState<ScheduleChoice>(
    peptide ? (peptide.schedule === "interval" && peptide.intervalDays === 1 ? "daily" : peptide.schedule) : "daily"
  );
  const [interval, setInterval] = useState(String(peptide?.intervalDays && peptide.intervalDays > 1 ? peptide.intervalDays : 7));
  const [weekdays, setWeekdays] = useState<number[]>(peptide?.weekdays ?? []);
  const [startDate, setStartDate] = useState(peptide?.startDate ?? today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const waterMl = positive(draft.water);
  const usedUnits = mode === "edit" && vial ? vial.totalUnits - vial.unitsLeft : 0;
  const expectedLeft = waterMl === null ? "" : plain(Math.max(0, waterMl * UNITS_PER_ML - usedUnits), 1);

  // A new schedule starts today, so it can't turn past days into missed ones.
  function changeSchedule(change: () => void) {
    change();
    if (mode === "edit") setStartDate(today);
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
    const result = calculate(draft);
    if (mode !== "vial" && !name.trim()) return setError("Give it a name.");
    if (!result) return setError("Fill in the vial, water and dose.");
    if (result.doseMg > result.totalMg) return setError("The dose is more than the whole vial holds.");
    const isBlend = result.components.length > 1;
    if (isBlend && result.components.some((c) => !c.name)) return setError("Name each peptide in the blend.");
    if (!mixedOn) return setError("Enter the day the vial was mixed.");

    const vialInput: VialInput = {
      components: isBlend ? result.components : [{ name: name.trim(), mg: result.components[0].mg }],
      waterMl: result.waterMl,
      mixedOn,
    };
    if (unitsLeft !== null && unitsLeft.trim() !== "") vialInput.unitsLeft = Number(unitsLeft);
    const doseMg = result.doseMg;
    if (props.mode === "vial") return run(() => api.startVial(props.peptide.id, { doseMg, vial: vialInput }));

    const days = Number(interval);
    if (choice === "interval" && !(Number.isInteger(days) && days >= 1 && days <= 365)) {
      return setError("Days between doses must be a whole number from 1 to 365.");
    }
    if (choice === "weekdays" && weekdays.length === 0) return setError("Pick at least one day of the week.");
    if (!startDate) return setError("Enter a start date.");
    const schedule: PeptideSchedule = choice === "daily" ? "interval" : choice;
    const data = {
      name: name.trim(),
      doseMg,
      schedule,
      intervalDays: schedule === "interval" ? (choice === "daily" ? 1 : days) : null,
      weekdays: schedule === "weekdays" ? weekdays : [],
      startDate,
      vial: vialInput,
    };
    run(() => (props.mode === "edit" ? api.savePeptide(props.peptide.id, data) : api.createPeptide(data)));
  }

  const title = mode === "new" ? "Add a peptide" : mode === "edit" ? "Edit peptide" : `New vial of ${name}`;

  return (
    <Sheet title={title} onClose={onClose}>
      <form onSubmit={save} noValidate className="mx-auto max-w-lg space-y-5">
        {mode !== "vial" && (
          <label className="block">
            <span className="field-label">Name</span>
            <input
              value={name}
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. BPC-157"
              className="field"
            />
          </label>
        )}

        <DoseCalculator draft={draft} onChange={setDraft} />

        <div className="grid grid-cols-2 gap-3">
          <label className="block min-w-0">
            <span className="field-label">Mixed on</span>
            <input type="date" value={mixedOn} onChange={(e) => setMixedOn(e.target.value)} className="field" />
          </label>
          <div>
            <span aria-hidden="true" className="field-label">
              Units left now
            </span>
            <NumberInput
              value={unitsLeft ?? expectedLeft}
              onChange={setUnitsLeft}
              suffix="units"
              label="Units left in the vial now"
            />
          </div>
        </div>
        <p className="!mt-2 text-xs text-chalk-500">
          Change the units left if some is already used, or if the count no longer matches the vial.
        </p>

        {mode !== "vial" && (
          <section className="space-y-3">
            <label className="block">
              <span className="field-label">Schedule</span>
              <select
                value={choice}
                onChange={(e) => changeSchedule(() => setChoice(e.target.value as ScheduleChoice))}
                className="field"
              >
                <option value="daily">Every day</option>
                <option value="interval">Every few days</option>
                <option value="weekdays">Certain days of the week</option>
                <option value="none">No schedule</option>
              </select>
            </label>
            {choice === "interval" && (
              <div>
                <span aria-hidden="true" className="field-label">
                  Days between doses
                </span>
                <NumberInput
                  value={interval}
                  onChange={(v) => changeSchedule(() => setInterval(v))}
                  suffix="days"
                  label="Days between doses"
                />
                <p className="mt-1 text-xs text-chalk-500">Counted from your last dose, so 7 means once a week.</p>
              </div>
            )}
            {choice === "weekdays" && (
              <div role="group" aria-label="Days of the week" className="flex gap-1">
                {WEEKDAYS.map((label, d) => {
                  const on = weekdays.includes(d);
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        changeSchedule(() =>
                          setWeekdays(on ? weekdays.filter((x) => x !== d) : [...weekdays, d].sort())
                        )
                      }
                      className={`min-h-11 flex-1 rounded-lg border text-xs ${
                        on
                          ? "border-iron-500 bg-iron-500 font-semibold text-graphite-950"
                          : "border-graphite-700 text-chalk-300"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
            {choice !== "none" && (
              <label className="block">
                <span className="field-label">Schedule starts</span>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="field" />
                <span className="mt-1 block text-xs text-chalk-500">Days before this never count as missed.</span>
              </label>
            )}
          </section>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? "Saving…" : mode === "vial" ? "Start this vial" : "Save"}
        </button>

        {mode === "edit" && peptide && vial && (
          <div className="space-y-3 border-t border-graphite-700 pt-5">
            {peptide.vials.length > 1 && vial.doseCount === 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => api.deleteVial(vial.id))}
                className="btn-secondary w-full"
              >
                Remove this vial, go back to the last one
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(() => (peptide.isActive ? api.stopPeptide(peptide.id) : api.resumePeptide(peptide.id, today)))
              }
              className="btn-secondary w-full"
            >
              {peptide.isActive ? "Stop taking this (keeps history)" : "Start taking this again"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
              className="w-full py-3 font-medium text-red-400"
            >
              Delete with all its doses
            </button>
          </div>
        )}
      </form>
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${peptide?.name}?`}
        message="Its vials and every dose logged from them will be permanently removed."
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (peptide) run(() => api.deletePeptide(peptide.id));
        }}
      />
    </Sheet>
  );
}
