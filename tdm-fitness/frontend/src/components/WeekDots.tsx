import { Check } from "lucide-react";

/** One circle per workout in the weekly goal, filled as they're done. */
export default function WeekDots({ done, goal }: { done: number; goal: number }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="img" aria-label={`${done} of ${goal} workouts this week`}>
      {Array.from({ length: goal }, (_, i) => (
        <span
          key={i}
          className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${
            i < done ? "border-pr bg-pr text-graphite-950" : "border-graphite-700"
          }`}
        >
          {i < done && <Check size={16} strokeWidth={3} />}
        </span>
      ))}
    </div>
  );
}
