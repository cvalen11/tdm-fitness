import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import type { Settings as Values } from "../lib/types";
import { storeRestEnd } from "../lib/rest";
import { useUser } from "../lib/user";
import BackButton from "../components/BackButton";

const minutes = (s: number) => (s === 0 ? "Off" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

export default function Settings() {
  const user = useUser();
  const [values, setValues] = useState<Values | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.settings().then(setValues).catch((e) => setError(e.message));
  }, []);

  async function change(key: keyof Values, value: number) {
    if (!values) return;
    const previous = values;
    const next = { ...values, [key]: value };
    setValues(next);
    setStatus(null);
    setError(null);
    try {
      await api.saveSettings(next);
      setStatus("Saved");
    } catch (e) {
      setValues(previous);
      setError(`Couldn't save: ${e instanceof Error ? e.message : "try again"}`);
    }
  }

  async function logOut() {
    setError(null);
    try {
      await api.logOut();
      storeRestEnd(null);
      // A full load, so nothing of this account stays in memory.
      window.location.assign("/");
    } catch (e) {
      setError(`Couldn't log out: ${e instanceof Error ? e.message : "try again"}`);
    }
  }

  return (
    <div className="p-4 pb-24">
      <BackButton />
      <h1 className="mb-4 text-xl font-bold text-chalk-100">Settings</h1>
      {!values && !error && <p className="text-chalk-500">Loading…</p>}
      {values && (
        <div className="space-y-5">
          <Choice
            label="Weekly goal"
            hint="Workouts per week. Your streak counts weeks that reach it, so changing it also changes past weeks."
            value={values.weeklyGoal}
            options={[1, 2, 3, 4, 5, 6, 7]}
            format={(n) => `${n} workout${n === 1 ? "" : "s"}`}
            onChange={(n) => change("weeklyGoal", n)}
          />
          <Choice
            label="Rest timer"
            hint="Starts by itself each time you log a set."
            value={values.restSeconds}
            options={[0, 30, 60, 90, 120, 150, 180, 240, 300]}
            format={minutes}
            onChange={(n) => change("restSeconds", n)}
          />
          <Choice
            label="Bar weight"
            hint="Used by the plate calculator."
            value={values.barWeight}
            options={[15, 25, 35, 45, 55]}
            format={(n) => `${n} lb`}
            onChange={(n) => change("barWeight", n)}
          />
        </div>
      )}
      <p role="status" className="mt-4 text-sm text-iron-400">
        {status}
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-400">
          {error}
        </p>
      )}
      <section className="mt-6 space-y-3 border-t border-graphite-700 pt-5">
        <h2 className="font-medium text-chalk-100">Account</h2>
        <p className="text-sm text-chalk-500">Logged in as {user.username}</p>
        {user.isAdmin && (
          <Link to="/settings/people" className="btn-secondary block w-full text-center">
            People and invites
          </Link>
        )}
        <Link to="/settings/password" className="btn-secondary block w-full text-center">
          Change password
        </Link>
        <button onClick={logOut} className="btn-secondary w-full">
          Log out
        </button>
      </section>
      {!window.isSecureContext && (
        <p className="mt-6 text-sm text-chalk-500">
          Keeping the screen on during a workout only works when the app is opened over https://
        </p>
      )}
    </div>
  );
}

function Choice({
  label,
  hint,
  value,
  options,
  format,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  options: number[];
  format: (n: number) => string;
  onChange: (n: number) => void;
}) {
  const id = useId();
  const all = options.includes(value) ? options : [...options, value].sort((a, b) => a - b);
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium text-chalk-100">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-describedby={`${id}-hint`}
        className="field"
      >
        {all.map((n) => (
          <option key={n} value={n}>
            {format(n)}
          </option>
        ))}
      </select>
      <p id={`${id}-hint`} className="mt-1 text-xs text-chalk-500">
        {hint}
      </p>
    </div>
  );
}
