import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Trophy } from "lucide-react";
import { api } from "../lib/api";
import type { PrRecord, WorkoutType } from "../lib/types";
import { formatDate } from "../lib/format";
import Card from "../components/Card";

const types: WorkoutType[] = ["Push", "Pull", "Legs"];

export default function PRs() {
  const navigate = useNavigate();
  const [prs, setPrs] = useState<PrRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.prs().then(setPrs).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="p-6 text-red-400">{error}</p>;
  if (!prs) return <p className="p-6 text-chalk-500">Loading...</p>;

  return (
    <div className="p-4 pb-24">
      <button onClick={() => navigate(-1)} className="mb-4 flex items-center gap-1 text-chalk-500">
        <ArrowLeft size={18} />
        Back
      </button>

      <div className="mb-4 flex items-center gap-2">
        <Trophy size={22} className="text-pr" />
        <h1 className="text-xl font-bold text-chalk-100">Personal Records</h1>
      </div>

      {prs.length === 0 && (
        <p className="text-chalk-500">
          No records yet - log a few workouts and your all-time bests will show up here.
        </p>
      )}

      {types.map((type) => {
        const typePrs = prs.filter((p) => p.exercise.workoutType === type);
        if (typePrs.length === 0) return null;

        return (
          <div key={type} className="mb-5">
            <p className="mb-2 text-xs uppercase tracking-wide text-chalk-500">{type}</p>
            <div className="space-y-2">
              {typePrs.map((p) => (
                <Link key={p.exercise.id} to={`/exercises/${p.exercise.id}`} className="block">
                  <Card>
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-chalk-100">{p.exercise.name}</p>
                      <p className="text-sm tabular text-pr">
                        {p.bestWeight > 0 ? `Est. 1RM ${p.bestOneRepMax}` : `${p.bestReps} reps`}
                      </p>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-chalk-500">
                      <span>
                        Best weight:{" "}
                        <span className="tabular text-chalk-300">{p.bestWeight > 0 ? `${p.bestWeight} lb` : "bodyweight"}</span> (
                        {formatDate(p.bestWeightDate)})
                      </span>
                      <span>
                        Best reps: <span className="tabular text-chalk-300">{p.bestReps}</span> (
                        {formatDate(p.bestRepsDate)})
                      </span>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
