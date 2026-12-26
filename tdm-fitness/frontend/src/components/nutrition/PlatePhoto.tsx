import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { api } from "../../lib/api";
import type { Meal, MealEstimate } from "../../lib/types";
import { MEAL_LABELS, fmt } from "../../lib/nutrition";
import { fmtRange, photoToJpeg, rangesAt, sumRanges } from "../../lib/mealPhoto";
import Card from "../Card";

/** What you've changed about one estimated item before logging it. */
type Choice = { included: boolean; grams: string };

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Photo of a plate -> Gemini's estimate -> review -> log the items. */
export default function PlatePhoto({
  date,
  meal,
  onLogged,
}: {
  date: string;
  meal: Meal;
  onLogged: (what: string) => void;
}) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [estimate, setEstimate] = useState<MealEstimate | null>(null);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [busy, setBusy] = useState<"estimating" | "logging" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      setPhoto(await photoToJpeg(file));
      setEstimate(null);
    } catch {
      setError("Couldn't read that photo. Try another one.");
    } finally {
      // Let the same photo be chosen again.
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function run() {
    if (!photo) return;
    setBusy("estimating");
    setError(null);
    try {
      const result = await api.estimateMeal({ image: photo.slice(photo.indexOf(",") + 1), note: note.trim() });
      setEstimate(result);
      setChoices(result.items.map((i) => ({ included: true, grams: String(i.grams) })));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't estimate that photo");
    } finally {
      setBusy(null);
    }
  }

  const rows = (estimate?.items ?? []).map((item, i) => {
    const { included, grams: text } = choices[i];
    const grams = Number(text);
    const valid = Number.isFinite(grams) && grams > 0;
    return { item, included, text, grams, valid, ranges: rangesAt(item, valid ? grams : 0) };
  });
  const chosen = rows.filter((r) => r.included);
  const total = sumRanges(chosen.map((r) => r.ranges));

  function change(index: number, update: Partial<Choice>) {
    setError(null);
    setChoices((all) => all.map((c, i) => (i === index ? { ...c, ...update } : c)));
  }

  async function log() {
    const bad = chosen.find((r) => !r.valid);
    if (bad) return setError(`Enter the grams for ${bad.item.name}, or untick it.`);
    setBusy("logging");
    setError(null);
    try {
      const { logged } = await api.logEstimatedMeal({
        date,
        meal,
        items: chosen.map(({ item, grams, ranges }) => ({
          name: item.name,
          grams,
          calories: Math.round(ranges.calories.likely),
          protein: round1(ranges.protein.likely),
          carbs: round1(ranges.carbs.likely),
          fat: round1(ranges.fat.likely),
        })),
      });
      onLogged(`${logged} item${logged === 1 ? "" : "s"} to ${MEAL_LABELS[meal]}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't log that");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* No "capture": the phone then offers the camera and the photo library. */}
      <label
        className={`block cursor-pointer focus-within:ring-2 focus-within:ring-iron-400 ${
          photo
            ? "relative overflow-hidden rounded-xl"
            : "flex flex-col items-center gap-2 rounded-xl border border-dashed border-iron-600 px-4 py-10 text-center text-iron-400 active:bg-graphite-800"
        } ${busy ? "pointer-events-none opacity-60" : ""}`}
      >
        {photo ? (
          <>
            <img src={photo} alt="Your meal" className="max-h-64 w-full object-cover" />
            <span className="absolute bottom-2 right-2 rounded-lg bg-graphite-950/80 px-3 py-1.5 text-sm text-chalk-100">
              Change photo
            </span>
          </>
        ) : (
          <>
            <Camera size={32} aria-hidden="true" />
            <span className="font-medium">Take or choose a photo</span>
            <span className="text-xs text-chalk-500">
              Get the whole plate in, from a slight angle. A fork or hand next to it helps judge size.
            </span>
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          disabled={busy !== null}
          className="sr-only"
          onChange={(e) => onPhoto(e.target.files?.[0])}
        />
      </label>

      {estimate && estimate.items.length === 0 && (
        <p role="status" className="text-sm text-chalk-300">
          No food found in this photo. {estimate.notes}
        </p>
      )}

      {rows.length > 0 && (
        <>
          <Card>
            <p className="text-xs uppercase tracking-wide text-chalk-500">Whole plate</p>
            <p className="text-3xl font-bold tabular text-chalk-100">
              {fmtRange(total.calories)}
              <span className="text-base font-normal text-chalk-500"> kcal</span>
            </p>
            <p className="text-sm tabular text-chalk-300">Most likely {fmt(total.calories.likely)}</p>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {(["protein", "carbs", "fat"] as const).map((k) => (
                <div key={k}>
                  <p className="text-[11px] capitalize text-chalk-500">{k}</p>
                  <p className="tabular text-chalk-100">{fmtRange(total[k])} g</p>
                  <p className="text-xs tabular text-chalk-500">likely {fmt(total[k].likely)}</p>
                </div>
              ))}
            </div>
            {estimate?.notes && <p className="mt-4 text-sm text-chalk-300">{estimate.notes}</p>}
          </Card>

          <div>
            <p className="field-label">On the plate</p>
            <ul className="space-y-1.5">
              {rows.map(({ item, included, text, valid, ranges }, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 rounded-lg border border-graphite-700 bg-graphite-900 px-3 py-2.5"
                >
                  <label className={`flex min-w-0 flex-1 items-start gap-3 ${included ? "" : "opacity-50"}`}>
                    <input
                      type="checkbox"
                      checked={included}
                      onChange={(e) => change(i, { included: e.target.checked })}
                      className="mt-1 h-5 w-5 shrink-0 accent-iron-500"
                    />
                    <span className="min-w-0">
                      <span className="block text-chalk-100">{item.name}</span>
                      <span className="block text-xs text-chalk-500">{item.portion}</span>
                      <span className="mt-1 block text-sm tabular text-chalk-300">{fmtRange(ranges.calories)} kcal</span>
                      <span className="block text-xs tabular text-chalk-500">
                        P {fmtRange(ranges.protein)} · C {fmtRange(ranges.carbs)} · F {fmtRange(ranges.fat)} g
                      </span>
                    </span>
                  </label>
                  <label className="flex shrink-0 items-center gap-1.5 text-sm text-chalk-500">
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="any"
                      value={text}
                      disabled={!included}
                      onChange={(e) => change(i, { grams: e.target.value })}
                      aria-label={`Grams of ${item.name}`}
                      aria-invalid={included && !valid}
                      className={`field w-20 px-2 text-right tabular disabled:opacity-50 ${
                        included && !valid ? "border-red-400" : ""
                      }`}
                    />
                    g
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-chalk-500">
              Untick anything you didn't eat, or correct a weight. The likely numbers are what gets logged.
            </p>
          </div>
        </>
      )}

      {photo && (
        <label className="block">
          <span className="field-label">Anything the photo doesn't show? (optional)</span>
          <textarea
            value={note}
            maxLength={500}
            rows={2}
            disabled={busy !== null}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Rice cooked with butter, chicken was 150 g"
            className="field"
          />
        </label>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
      {busy === "estimating" && (
        <p role="status" className="text-center text-sm text-chalk-300">
          Gemini is looking at your plate. This can take up to a minute.
        </p>
      )}

      {photo && (
        <div className="flex flex-col gap-2">
          {rows.length > 0 && (
            <button onClick={log} disabled={busy !== null || chosen.length === 0} className="btn-primary w-full">
              {busy === "logging"
                ? "Adding…"
                : `Add to ${MEAL_LABELS[meal]} · ${fmt(total.calories.likely)} kcal`}
            </button>
          )}
          <button
            onClick={run}
            disabled={busy !== null}
            className={`w-full ${estimate ? "btn-secondary" : "btn-primary"}`}
          >
            {busy === "estimating" ? "Estimating…" : estimate ? "Estimate again" : "Estimate calories"}
          </button>
        </div>
      )}
      <p className="text-center text-xs text-chalk-500">
        The photo goes to Google Gemini's free tier. Google may use it to improve its products and have people review
        it, so keep faces and personal papers out of the shot. This app doesn't keep it.
      </p>
    </div>
  );
}
