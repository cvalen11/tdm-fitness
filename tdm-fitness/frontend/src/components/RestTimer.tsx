import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { playRestOver } from "../lib/rest";

const SHOW_OVER_MS = 8000;

/** Countdown bar between sets. Clears itself a few seconds after time is up. */
export default function RestTimer({
  endsAt,
  onChange,
}: {
  endsAt: number;
  onChange: (endsAt: number | null) => void;
}) {
  const [now, setNow] = useState(Date.now());
  const secondsLeft = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const over = secondsLeft === 0;

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [endsAt]);

  useEffect(() => {
    if (!over) return;
    playRestOver();
    const t = setTimeout(() => onChange(null), SHOW_OVER_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  const button = "h-11 rounded-lg border border-graphite-700 px-3 text-sm font-medium active:bg-graphite-700";

  return (
    <div
      className={`flex items-center gap-2 rounded-xl border bg-graphite-800 p-2 pl-3 shadow-lg ${
        over ? "border-pr" : "border-iron-600"
      }`}
    >
      <Timer size={20} className={over ? "text-pr" : "text-iron-400"} />
      <p className="flex-1 text-chalk-100" role="timer">
        {over ? (
          <span className="font-semibold text-pr">Rest over. Next set!</span>
        ) : (
          <>
            <span className="text-sm text-chalk-300">Rest </span>
            <span className="text-xl font-bold tabular">
              {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
            </span>
          </>
        )}
      </p>
      <span className="sr-only" aria-live="polite">
        {over ? "Rest over" : ""}
      </span>
      {!over && (
        <button
          onClick={() => onChange(endsAt + 30_000)}
          className={`${button} text-chalk-300`}
          aria-label="Add 30 seconds"
        >
          +30s
        </button>
      )}
      <button onClick={() => onChange(null)} className={`${button} text-iron-400`}>
        {over ? "OK" : "Skip"}
      </button>
    </div>
  );
}
