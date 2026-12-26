import { useState } from "react";
import { api } from "../lib/api";
import type { Activity, CardioDetails, CardioSession } from "../lib/types";
import { ACTIVITIES, EFFORTS, activityOf, describeCardio } from "../lib/cardio";
import { todayIso } from "../lib/format";
import Chips from "./Chips";
import ConfirmDialog from "./ConfirmDialog";
import Sheet from "./nutrition/Sheet";

const text = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));
const number = (s: string) => (s.trim() === "" ? null : Number(s));

const NO_DETAILS: CardioDetails = {
  distance: null,
  level: null,
  floors: null,
  speed: null,
  incline: null,
  rounds: null,
  workSeconds: null,
  restSeconds: null,
  bestSeconds: null,
};

/** Logs a cardio session, or edits one when `session` is given. */
export default function CardioSheet({
  session,
  past,
  onClose,
  onSaved,
}: {
  session?: CardioSession;
  /** Newest first, for "last time". */
  past: CardioSession[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [activity, setActivity] = useState<Activity>(session?.activity ?? past[0]?.activity ?? "jogging");
  const [date, setDate] = useState(session?.date ?? todayIso());
  const [minutes, setMinutes] = useState(session ? String(Math.floor(session.durationSeconds / 60)) : "");
  const [seconds, setSeconds] = useState(session?.durationSeconds ? text(session.durationSeconds % 60 || null) : "");
  const [details, setDetails] = useState<Partial<Record<keyof CardioDetails, string>>>(() =>
    session
      ? Object.fromEntries(activityOf(session.activity).fields.map((f) => [f.key, text(session[f.key])]))
      : {}
  );
  const [effort, setEffort] = useState<number | null>(session?.effort ?? null);
  const [heartRate, setHeartRate] = useState(text(session?.heartRate));
  const [calories, setCalories] = useState(text(session?.calories));
  const [notes, setNotes] = useState(session?.notes ?? "");
  const [showMore, setShowMore] = useState(Boolean(session?.heartRate || session?.calories || session?.notes));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { fields } = activityOf(activity);
  const last = past.find((p) => p.activity === activity && p.id !== session?.id && p.date <= date);

  function changeActivity(next: Activity) {
    if (next === activity) return;
    setActivity(next);
    // A distance in miles or a level means something else elsewhere.
    setDetails({});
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
    const durationSeconds = Math.round((number(minutes) ?? 0) * 60 + (number(seconds) ?? 0));
    if (!(durationSeconds > 0)) return setError("Enter how long you went.");
    if (!date || date > todayIso()) return setError("Pick today or an earlier day.");
    const data = {
      ...NO_DETAILS,
      ...Object.fromEntries(fields.map((f) => [f.key, number(details[f.key] ?? "")])),
      date,
      activity,
      durationSeconds,
      effort,
      heartRate: number(heartRate),
      calories: number(calories),
      notes: notes.trim() || null,
    };
    run(() => (session ? api.updateCardio(session.id, data) : api.logCardio(data)));
  }

  return (
    <Sheet title={session ? "Edit cardio" : "Log cardio"} onClose={onClose}>
      <form onSubmit={save} noValidate className="mx-auto max-w-lg space-y-5">
        <Chips label="Activity" options={ACTIVITIES} value={activity} onChange={changeActivity} />

        {last && (
          <p className="text-sm tabular text-chalk-500">
            Last time: <span className="text-chalk-300">{describeCardio(last)}</span>
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Minutes" value={minutes} onChange={setMinutes} />
          <NumberField label="Seconds" value={seconds} onChange={setSeconds} whole />
          {fields.map((f) => (
            <NumberField
              key={f.key}
              label={f.label}
              whole={f.whole}
              value={details[f.key] ?? ""}
              onChange={(v) => setDetails((d) => ({ ...d, [f.key]: v }))}
            />
          ))}
        </div>
        <p className="!mt-2 text-xs text-chalk-500">Only the time is required.</p>

        <div>
          <p className="field-label">How hard was it?</p>
          <Chips
            label="How hard was it?"
            options={EFFORTS.map((name, i) => ({ id: String(i + 1), name }))}
            value={effort === null ? null : String(effort)}
            // Tapping the chosen one again clears it.
            onChange={(id) => setEffort(Number(id) === effort ? null : Number(id))}
          />
        </div>

        <label className="block">
          <span className="field-label">Day</span>
          <input
            type="date"
            value={date}
            max={todayIso()}
            onChange={(e) => setDate(e.target.value)}
            className="field"
          />
        </label>

        {showMore ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Avg heart rate" value={heartRate} onChange={setHeartRate} whole />
              <NumberField label="Calories" value={calories} onChange={setCalories} whole />
            </div>
            <label className="block">
              <span className="field-label">Notes</span>
              <input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className="field" />
            </label>
          </>
        ) : (
          <button type="button" onClick={() => setShowMore(true)} className="h-11 text-sm text-iron-400">
            + Heart rate, calories, notes
          </button>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? "Saving…" : "Save"}
        </button>
        {session && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
            className="w-full py-2 font-medium text-red-400"
          >
            Delete this session
          </button>
        )}
      </form>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this session?"
        message="This cardio session will be permanently removed."
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (session) run(() => api.deleteCardio(session.id));
        }}
      />
    </Sheet>
  );
}

function NumberField({
  label,
  value,
  onChange,
  whole = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  whole?: boolean;
}) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      <input
        type="number"
        inputMode={whole ? "numeric" : "decimal"}
        min={0}
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field tabular"
      />
    </label>
  );
}
