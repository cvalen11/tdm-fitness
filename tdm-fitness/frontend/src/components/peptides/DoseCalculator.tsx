import type { ReactNode } from "react";
import { Plus, X } from "lucide-react";
import { fmt } from "../../lib/nutrition";
import {
  calculate,
  formatMg,
  formatParts,
  formatUnits,
  plain,
  positive,
  splitDose,
  toMg,
  wholeDoses,
  type CalcResult,
  type MassUnit,
  type VialDraft,
} from "../../lib/peptides";
import Card from "../Card";
import Syringe from "./Syringe";

const DOSES_MG = [0.1, 0.25, 0.5, 1, 2, 2.5, 5, 7.5, 10, 12.5, 15];
const STRENGTHS_MG = [1, 5, 10, 15, 20, 50];
const WATER_ML = [0.5, 1, 1.5, 2, 2.5, 3];

/** Strength, water and dose, with the units to draw worked out below. */
export default function DoseCalculator({
  draft,
  onChange,
}: {
  draft: VialDraft;
  onChange: (draft: VialDraft) => void;
}) {
  const set = (changes: Partial<VialDraft>) => onChange({ ...draft, ...changes });
  const isBlend = draft.parts.length > 1;

  function setPart(index: number, changes: Partial<VialDraft["parts"][number]>) {
    set({ parts: draft.parts.map((p, i) => (i === index ? { ...p, ...changes } : p)) });
  }

  function setUnit(doseUnit: MassUnit) {
    const n = positive(draft.dose);
    const dose = n === null ? draft.dose : plain(doseUnit === "mg" ? toMg(n, draft.doseUnit) : toMg(n, draft.doseUnit) * 1000);
    set({ doseUnit, dose });
  }

  return (
    <div className="space-y-5">
      <Group title="Peptide in the vial">
        {isBlend ? (
          <div className="space-y-2">
            {draft.parts.map((part, i) => (
              <div key={i} className="flex gap-2">
                <input
                  value={part.name}
                  maxLength={100}
                  onChange={(e) => setPart(i, { name: e.target.value })}
                  placeholder={`Peptide ${i + 1}`}
                  aria-label={`Name of peptide ${i + 1}`}
                  className="field min-w-0 flex-1"
                />
                <NumberInput
                  value={part.mg}
                  onChange={(mg) => setPart(i, { mg })}
                  suffix="mg"
                  label={`Amount of peptide ${i + 1} in mg`}
                  className="w-28"
                />
                <button
                  type="button"
                  onClick={() => set({ parts: draft.parts.filter((_, j) => j !== i), doseOf: "all" })}
                  className="-mx-1 flex w-9 items-center justify-center text-chalk-500"
                  aria-label={`Remove peptide ${i + 1}`}
                >
                  <X size={18} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <ChipInput
            options={STRENGTHS_MG}
            value={draft.parts[0].mg}
            onChange={(mg) => setPart(0, { mg })}
            suffix="mg"
            label="Amount in the vial in mg"
          />
        )}
        {draft.parts.length < 8 && (
          <button
            type="button"
            onClick={() => set({ parts: [...draft.parts, { name: "", mg: "" }] })}
            className="flex h-11 items-center gap-1 text-sm text-iron-400"
          >
            <Plus size={16} aria-hidden="true" />
            {isBlend ? "Add another peptide" : "It's a blend"}
          </button>
        )}
      </Group>

      <Group title="Water added">
        <ChipInput
          options={WATER_ML}
          value={draft.water}
          onChange={(water) => set({ water })}
          suffix="mL"
          label="Water added in mL"
        />
      </Group>

      <Group
        title="Dose"
        action={
          <Toggle
            label="Dose unit"
            options={["mg", "mcg"] as const}
            value={draft.doseUnit}
            onChange={setUnit}
          />
        }
      >
        {isBlend && (
          <label className="mb-2 block">
            <span className="field-label">This dose is of</span>
            <select
              value={draft.doseOf}
              onChange={(e) => set({ doseOf: e.target.value === "all" ? "all" : Number(e.target.value) })}
              className="field"
            >
              <option value="all">The whole blend, added together</option>
              {draft.parts.map((p, i) => (
                <option key={i} value={i}>
                  Only {p.name.trim() || `peptide ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
        )}
        <ChipInput
          options={draft.doseUnit === "mg" ? DOSES_MG : DOSES_MG.filter((n) => n <= 2.5).map((n) => n * 1000)}
          value={draft.dose}
          onChange={(dose) => set({ dose })}
          suffix={draft.doseUnit}
          label={`Dose in ${draft.doseUnit}`}
        />
      </Group>

      <Result result={calculate(draft)} />
    </div>
  );
}

function Result({ result }: { result: CalcResult | null }) {
  if (!result) {
    return (
      <Card>
        <p className="text-sm text-chalk-500">Fill in the vial, water and dose to see how far to draw.</p>
      </Card>
    );
  }
  const { units, doseMg, totalMg, waterMl, components } = result;
  const doses = wholeDoses(totalMg, doseMg);
  const warning =
    doses < 1
      ? "This dose is more than the whole vial holds. Check mg and mcg."
      : units > 100
        ? "This is more than a 100-unit syringe holds. Less water makes the dose smaller to draw."
        : units < 2
          ? "This is too little to measure well. More water makes the dose easier to draw."
          : null;

  return (
    <Card>
      <p className="text-xs uppercase tracking-wide text-chalk-500">Draw syringe to</p>
      <p role="status" className="tabular mb-3 text-3xl font-bold text-chalk-100">
        {formatUnits(units)}
      </p>
      <Syringe units={units} />
      {warning && <p className="mt-2 text-sm text-red-400">{warning}</p>}
      <dl className="tabular mt-3 space-y-1 text-sm">
        <Row label="Dose">
          {fmt(doseMg, 3)} mg ({fmt(doseMg * 1000, 1)} mcg)
        </Row>
        {components.length > 1 && (
          <Row label="Made of">
            {formatParts(splitDose(doseMg, components).map((c, i) => ({ ...c, name: c.name || `Peptide ${i + 1}` })))}
          </Row>
        )}
        <Row label="Vial holds">
          {doses} dose{doses === 1 ? "" : "s"}
        </Row>
        <Row label="Concentration">{formatMg(totalMg / waterMl)}/mL</Row>
      </dl>
      <p className="mt-3 text-xs text-chalk-500">Units are for a U-100 insulin syringe (100 units = 1 mL).</p>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-chalk-500">{label}</dt>
      <dd className="text-right text-chalk-100">{children}</dd>
    </div>
  );
}

function Group({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-medium text-chalk-100">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function ChipInput({
  options,
  value,
  onChange,
  suffix,
  label,
}: {
  options: number[];
  value: string;
  onChange: (value: string) => void;
  suffix: string;
  label: string;
}) {
  return (
    <>
      <div className="mb-2 flex flex-wrap gap-2">
        {options.map((n) => {
          const selected = positive(value) === n;
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange(String(n))}
              aria-pressed={selected}
              className={`tabular min-h-10 rounded-lg border px-3 text-sm ${
                selected
                  ? "border-iron-500 bg-iron-500 font-semibold text-graphite-950"
                  : "border-graphite-700 text-chalk-300 active:bg-graphite-700"
              }`}
            >
              {n} {suffix}
            </button>
          );
        })}
      </div>
      <NumberInput value={value} onChange={onChange} suffix={suffix} label={label} placeholder="Other amount" />
    </>
  );
}

export function NumberInput({
  value,
  onChange,
  suffix,
  label,
  placeholder,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  suffix: string;
  label: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <input
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="field pr-14"
      />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-chalk-500">
        {suffix}
      </span>
    </div>
  );
}

export function Toggle<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg border border-graphite-700 p-0.5">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => o !== value && onChange(o)}
          aria-pressed={o === value}
          className={`min-h-9 rounded-md px-3 text-sm ${
            o === value ? "bg-graphite-700 font-semibold text-chalk-100" : "text-chalk-500"
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}
