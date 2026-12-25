import { useState } from "react";
import { platesPerSide } from "../lib/plates";
import { formatWeight } from "../lib/format";
import { useDialog } from "../lib/useDialog";

const HEIGHTS: Record<number, string> = { 45: "h-24", 35: "h-20", 25: "h-16", 10: "h-12", 5: "h-10", 2.5: "h-8" };

/** Shows which plates to load on each side of the bar for a weight. */
export default function PlateDialog({
  weight,
  barWeight,
  onClose,
}: {
  weight: number;
  barWeight: number;
  onClose: () => void;
}) {
  const ref = useDialog<HTMLDivElement>(onClose);
  const [bar, setBar] = useState(barWeight);
  const bars = [...new Set([barWeight, 45, 35, 15])].sort((a, b) => b - a);
  const { plates, leftover } = platesPerSide(weight, bar);

  const summary = [...new Set(plates)]
    .map((p) => `${plates.filter((x) => x === p).length} × ${p}`)
    .join(", ");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="plates-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-2xl border border-graphite-700 bg-graphite-800 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none sm:rounded-2xl"
      >
        <h3 id="plates-title" className="text-lg font-semibold text-chalk-100">
          Plates for {formatWeight(weight)} lb
        </h3>

        {weight < bar ? (
          <p className="mt-3 text-chalk-300">That's lighter than the {bar} lb bar.</p>
        ) : plates.length === 0 && leftover === 0 ? (
          <p className="mt-3 text-chalk-300">Just the {bar} lb bar.</p>
        ) : (
          <>
            <div className="mt-4 flex h-24 items-center gap-1" aria-hidden="true">
              <div className="h-2 w-8 rounded-l bg-chalk-500" />
              {plates.map((p, i) => (
                <div
                  key={i}
                  className={`${HEIGHTS[p]} flex w-8 items-center justify-center rounded bg-iron-500 text-xs font-bold text-graphite-950`}
                >
                  {p}
                </div>
              ))}
              <div className="h-2 w-6 rounded-r bg-chalk-500" />
            </div>
            <p className="mt-3 text-chalk-100">
              Each side: <span className="font-semibold tabular">{summary || "nothing"}</span>
            </p>
            {leftover > 0 && (
              <p className="mt-1 text-sm text-pr">
                {formatWeight(leftover)} lb can't be made with standard plates.
              </p>
            )}
          </>
        )}

        <p className="field-label mt-5">Bar weight</p>
        <div className="flex gap-2">
          {bars.map((b) => (
            <button
              key={b}
              onClick={() => setBar(b)}
              aria-pressed={bar === b}
              className={`h-11 flex-1 rounded-lg text-sm font-medium ${
                bar === b ? "bg-iron-500 text-graphite-950" : "border border-graphite-700 text-chalk-300"
              }`}
            >
              {b} lb
            </button>
          ))}
        </div>
        <button onClick={onClose} className="btn-secondary mt-4 w-full">
          Close
        </button>
      </div>
    </div>
  );
}
