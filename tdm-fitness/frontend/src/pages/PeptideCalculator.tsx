import { useState } from "react";
import { useNavigate } from "react-router-dom";
import BackButton from "../components/BackButton";
import DoseCalculator from "../components/peptides/DoseCalculator";
import PeptideSheet from "../components/peptides/PeptideSheet";
import { calculate, emptyDraft } from "../lib/peptides";

/** The calculator on its own, without saving anything. */
export default function PeptideCalculator() {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(emptyDraft);
  const [tracking, setTracking] = useState(false);

  return (
    <div className="p-4 pb-24">
      <BackButton />
      <h1 className="text-xl font-bold text-chalk-100">Peptide calculator</h1>
      <p className="mb-5 mt-1 text-sm text-chalk-500">
        This only does the maths. The dose itself is for you and your prescriber to decide.
      </p>
      <DoseCalculator draft={draft} onChange={setDraft} />
      {calculate(draft) && (
        <button onClick={() => setTracking(true)} className="btn-secondary mt-4 w-full">
          Track this vial
        </button>
      )}
      {tracking && (
        <PeptideSheet
          mode="new"
          draft={draft}
          onClose={() => setTracking(false)}
          onSaved={() => navigate("/peptides", { replace: true })}
        />
      )}
    </div>
  );
}
