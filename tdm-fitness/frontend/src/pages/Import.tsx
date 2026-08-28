import { useRef, useState } from "react";
import { Upload, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { api } from "../lib/api";
import type { CsvPreviewResponse } from "../lib/types";

type ImportKind = "weight" | "workouts" | "food";

export default function Import() {
  const [kind, setKind] = useState<ImportKind>("weight");
  const [csvText, setCsvText] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<CsvPreviewResponse<any> | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [committing, setCommitting] = useState(false);
  const [commitResult, setCommitResult] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function reset() {
    setCsvText(null);
    setFileName(null);
    setPreview(null);
    setCommitResult(null);
    setError(null);
  }

  async function handleFile(file: File) {
    reset();
    setFileName(file.name);
    const text = await file.text();
    setCsvText(text);

    try {
      const result =
        kind === "weight"
          ? await api.previewWeightCsv(text)
          : kind === "workouts"
          ? await api.previewWorkoutCsv(text)
          : await api.previewFoodCsv(text);
      setPreview(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to preview CSV");
    }
  }

  async function commit() {
    if (!csvText) return;
    setCommitting(true);
    setError(null);
    try {
      const result =
        kind === "weight"
          ? await api.commitWeightCsv(csvText, skipDuplicates)
          : kind === "workouts"
          ? await api.commitWorkoutCsv(csvText, skipDuplicates)
          : await api.commitFoodCsv(csvText, skipDuplicates);
      setCommitResult(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
    } finally {
      setCommitting(false);
    }
  }

  const hasInvalid = ((preview?.invalidRows ?? 0) as number) > 0;

  return (
    <div className="p-4 pb-24">
      <h1 className="mb-4 text-xl font-bold text-chalk-100">Import CSV</h1>

      <div className="mb-4 flex gap-2">
        {(["weight", "workouts", "food"] as ImportKind[]).map((k) => (
          <button
            key={k}
            onClick={() => {
              setKind(k);
              reset();
            }}
            className={`flex-1 rounded-lg py-2.5 text-sm font-medium capitalize ${
              kind === k ? "bg-iron-500 text-graphite-950" : "border border-graphite-700 text-chalk-300"
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      <div className="mb-4 rounded-xl border border-graphite-700 bg-graphite-900 p-3 text-xs text-chalk-500">
        {kind === "weight" ? (
          <p>Expected columns: <code className="text-chalk-300">date, weight, notes</code></p>
        ) : kind === "food" ? (
          <p>
            Expected columns:{" "}
            <code className="text-chalk-300">
              name,source,barcode,baseUnit,servingSize,servingDescription,calories,protein,fat,carbs
            </code>
          </p>
        ) : (
          <p>
            Expected columns:{" "}
            <code className="text-chalk-300">
              date, workout_type, exercise, set_number, weight, reps, notes
            </code>
          </p>
        )}
      </div>

      {!fileName && (
        <button
          onClick={() => fileInput.current?.click()}
          className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-graphite-700 py-10 text-chalk-500 active:bg-graphite-800"
        >
          <Upload size={28} />
          <span>Tap to choose a CSV file</span>
        </button>
      )}
      <input
        ref={fileInput}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />

      {fileName && (
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm text-chalk-300">{fileName}</p>
          <button onClick={reset} className="text-xs text-chalk-500 underline">
            Choose different file
          </button>
        </div>
      )}

      {error && <p className="mb-3 text-red-400">{error}</p>}

      {preview && !commitResult && (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-graphite-800 py-2">
              <p className="text-lg font-bold tabular text-iron-400">{preview.validRows}</p>
              <p className="text-xs text-chalk-500">Valid</p>
            </div>
            <div className="rounded-lg bg-graphite-800 py-2">
              <p className="text-lg font-bold tabular text-red-400">{preview.invalidRows}</p>
              <p className="text-xs text-chalk-500">Invalid</p>
            </div>
            <div className="rounded-lg bg-graphite-800 py-2">
              <p className="text-lg font-bold tabular text-pr">{preview.duplicateRows}</p>
              <p className="text-xs text-chalk-500">Duplicates</p>
            </div>
          </div>

          <div className="mb-4 max-h-72 space-y-1 overflow-y-auto">
            {preview.results?.map((r: any) => (
              <div
                key={r.row}
                className="flex items-start gap-2 rounded-lg border border-graphite-700 px-3 py-2 text-xs"
              >
                {r.valid ? (
                  r.isDuplicate ? (
                    <AlertTriangle size={14} className="mt-0.5 shrink-0 text-pr" />
                  ) : (
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-iron-400" />
                  )
                ) : (
                  <XCircle size={14} className="mt-0.5 shrink-0 text-red-400" />
                )}
                <div>
                  <span className="text-chalk-500">Row {r.row}: </span>
                  {r.valid ? (
                    <span className={r.isDuplicate ? "text-pr" : "text-chalk-300"}>
                      {r.isDuplicate ? "Likely duplicate - " : ""}
                      {JSON.stringify(r.data)}
                    </span>
                  ) : (
                    <span className="text-red-400">{r.error}</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {hasInvalid ? (
            <p className="mb-3 text-sm text-red-400">
              Fix or remove the invalid rows in your CSV and re-upload before importing.
            </p>
          ) : (
            <>
              {(typeof preview.duplicateRows === 'number' ? (preview.duplicateRows as number) > 0 : false) && (
                <label className="mb-3 flex items-center gap-2 text-sm text-chalk-300">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                  />
                  Skip likely duplicates
                </label>
              )}
              <button
                onClick={commit}
                disabled={committing}
                className="w-full rounded-xl bg-iron-500 py-3.5 text-lg font-semibold text-graphite-950 disabled:opacity-50"
              >
                {committing ? "Importing..." : "Import " + preview.validRows + " rows"}
              </button>
            </>
          )}
        </>
      )}

      {commitResult && (
        <div className="rounded-xl border border-iron-600 bg-graphite-900 p-4 text-center">
          <CheckCircle2 size={28} className="mx-auto mb-2 text-iron-400" />
          <p className="text-chalk-100">Import complete</p>
          <div className="mt-2 flex justify-center gap-4 text-sm text-chalk-500">
            {Object.entries(commitResult).map(([key, value]) => (
              <span key={key}>
                {value} {key}
              </span>
            ))}
          </div>
          <button onClick={reset} className="mt-3 text-sm text-iron-400 underline">
            Import another file
          </button>
        </div>
      )}
    </div>
  );
}
