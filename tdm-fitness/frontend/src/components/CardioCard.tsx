import type { CardioSession } from "../lib/types";
import { EFFORTS, activityOf, describeCardio } from "../lib/cardio";
import { formatDate } from "../lib/format";

/** One logged cardio session. Tap to edit. */
export default function CardioCard({ session, onOpen }: { session: CardioSession; onOpen: () => void }) {
  const extras = [
    session.effort !== null && EFFORTS[session.effort - 1],
    session.heartRate !== null && `${session.heartRate} bpm`,
    session.calories !== null && `${session.calories} kcal`,
  ].filter(Boolean);

  return (
    <button
      onClick={onOpen}
      className="block w-full rounded-xl border border-graphite-700 bg-graphite-900 p-4 text-left active:bg-graphite-800"
    >
      <span className="flex items-center justify-between">
        <span className="font-semibold text-chalk-100">
          {activityOf(session.activity).name}
          <span className="ml-2 rounded-full border border-graphite-700 px-2 py-0.5 text-xs font-medium text-chalk-500">
            Cardio
          </span>
        </span>
        <span className="text-sm tabular text-chalk-500">{formatDate(session.date)}</span>
      </span>
      <span className="mt-1 block text-sm tabular text-chalk-300">{describeCardio(session)}</span>
      {extras.length > 0 && <span className="mt-2 block text-xs text-chalk-500">{extras.join(" · ")}</span>}
      {session.notes && <span className="mt-2 block text-xs italic text-chalk-500">"{session.notes}"</span>}
    </button>
  );
}
