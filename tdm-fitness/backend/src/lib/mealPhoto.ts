// Estimates the calories and macros of a plate from a photo, using Google
// Gemini's free tier. Called from the server only, so the key never reaches
// the phone. The photo is passed straight through: it's never written to disk
// or the DB. Free means a Google project with no billing account linked;
// past the limit Google then answers with an error instead of charging.
import { round } from "./nutrition.js";

// Free models, tried in this order. The first estimated calories best of ten in
// a food photo study, with the second close behind
// (doi.org/10.64898/2026.07.26.740845). Newer Flash models (3.6, 3.8) left free requests hanging when tried in
// December 2026.
const MODELS = ["gemini-3-flash-preview", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
const API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
// Phones give up on a silent request after about a minute.
const TOTAL_MS = 55_000;
const ATTEMPT_MS = 25_000;
const MIN_ATTEMPT_MS = 3_000;

export type Range = { low: number; likely: number; high: number };
export type MealEstimate = {
  items: {
    name: string;
    portion: string;
    grams: number;
    calories: Range;
    protein: Range;
    carbs: Range;
    fat: Range;
  }[];
  notes: string;
};

const range = (description: string) => ({
  type: "object",
  description,
  properties: { low: { type: "number" }, likely: { type: "number" }, high: { type: "number" } },
  required: ["low", "likely", "high"],
});

const SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "Short food name, e.g. 'Grilled chicken thigh'" },
          portion: { type: "string", description: "Portion in everyday terms, e.g. '2 pieces' or 'about 1 cup'" },
          grams: { type: "number", description: "Most likely edible weight as served, in grams (mL for drinks)" },
          calories: range("kcal"),
          protein: range("grams"),
          carbs: range("grams, including fiber"),
          fat: range("grams"),
        },
        required: ["name", "portion", "grams", "calories", "protein", "carbs", "fat"],
      },
    },
    notes: {
      type: "string",
      description:
        "One or two short sentences: the assumptions that move the numbers most. If there is no food, say so.",
    },
  },
  required: ["items", "notes"],
};

const SYSTEM = `You estimate the nutrition of a meal from one photo, for a personal food diary.

List each distinct food or drink that is part of the meal as its own item. Keep a mixed dish (curry, burrito, casserole) as one item, and list sauces, dressings, toppings and cooking fat separately only when they add meaningful calories; otherwise count them in the food they are on. Never count the same calories twice. Leave out food that is clearly in the background or on someone else's plate.

Judge portion size from things of known size in the photo, such as cutlery, a standard dinner plate, cans or hands, and allow for depth and for food hidden underneath. Large portions are easy to underestimate.

For every number give low, likely and high, for the whole portion shown (not per 100 g). Low to high should be the range you would expect the true value to fall in about 9 times out of 10, given what the photo can't show: weight, oil or butter, sugar, fat content of the meat. Make it narrow for something countable or packaged and wide for something mixed or hidden. Likely is your best single estimate, not automatically the midpoint. Keep the likely calories consistent with the likely macros (4 kcal per gram of protein and carbs, 9 per gram of fat, 7 per gram of alcohol).

The person may add a note about the meal. Trust it over the photo for ingredients, amounts and cooking method.

If the photo shows no food or drink, return an empty items list.`;

/** Something the user can act on; the message is shown as is. */
export class MealPhotoError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

type GeminiError = { code?: string | number; status?: string; message?: string };

/** Errors come as { error } or, when the key is refused early, as [{ error }]. */
function readError(body: unknown): GeminiError {
  const first = (Array.isArray(body) ? body[0] : body) as { error?: GeminiError } | null | undefined;
  return first?.error ?? {};
}

function errorFor(model: string, status: number, body: unknown): MealPhotoError {
  const err = readError(body);
  const reason = `${err.code ?? ""} ${err.status ?? ""} ${err.message ?? ""}`.trim();
  console.error(`${model} refused a meal photo (HTTP ${status}): ${reason}`);

  if (status === 429) {
    return new MealPhotoError(
      err.code === "quota_exceeded"
        ? "Today's free Gemini photos are used up. They reset at midnight Pacific time."
        : "Gemini's free limit was reached. Wait a minute and try again. If it keeps happening, today's free photos are used up.",
      503
    );
  }
  // A bad key is a 401, or a 400 that says the key isn't valid.
  if (status === 401 || (status === 400 && /api key/i.test(err.message ?? ""))) {
    return new MealPhotoError(
      "Google didn't accept the Gemini key. Check GEMINI_API_KEY on the server. A new key can take a minute to start working.",
      503
    );
  }
  if (status === 403) {
    return new MealPhotoError(
      "Google won't let this key use Gemini's free tier. The server log has the reason.",
      503
    );
  }
  if (status >= 500) {
    return new MealPhotoError("Gemini is busy right now. Try again in a moment.", 503);
  }
  return new MealPhotoError(
    "Gemini couldn't process this. Try a different photo. If that fails too, the server log has the reason.",
    502
  );
}

/** True when another model may still answer: this one is gone, used up or down. */
const worthTryingNext = (status: number) => status === 404 || status === 429 || status >= 500;

/** Asks each model in turn until one answers, all within TOTAL_MS. */
async function callGemini(key: string, request: object): Promise<unknown> {
  const deadline = Date.now() + TOTAL_MS;
  let failure = new MealPhotoError("Gemini took too long to answer. Try again.", 503);

  for (const model of MODELS) {
    const left = deadline - Date.now();
    if (left < MIN_ATTEMPT_MS) break;
    const signal = AbortSignal.timeout(Math.min(left, ATTEMPT_MS));
    let status: number;
    let data: unknown = null;
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key, "Api-Revision": "2026-05-20" },
        body: JSON.stringify({ model, ...request }),
        signal,
      });
      status = res.status;
      const text = await res.text();
      try {
        data = JSON.parse(text);
      } catch {
        // Not JSON, e.g. a proxy's error page. The status says enough.
      }
      if (res.ok) return data;
    } catch {
      if (!signal.aborted) {
        throw new MealPhotoError("The server couldn't reach Gemini. Check its internet connection.", 503);
      }
      console.error(`${model} didn't answer a meal photo in time`);
      failure = new MealPhotoError("Gemini took too long to answer. Try again.", 503);
      continue;
    }
    failure = errorFor(model, status, data);
    if (!worthTryingNext(status)) break;
  }
  throw failure;
}

type Interaction = {
  status?: string;
  steps?: { type?: string; content?: { type?: string; text?: string }[] }[];
};

function outputText(interaction: Interaction): string {
  return (interaction.steps ?? [])
    .filter((s) => s.type === "model_output")
    .flatMap((s) => s.content ?? [])
    .filter((c) => c.type === "text")
    .map((c) => c.text ?? "")
    .join("");
}

function toNumber(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("expected a number");
  return Math.max(0, v);
}

/** Checks a range, puts its three numbers in order and rounds them. */
function toRange(v: unknown, digits = 0): Range {
  const r = (v ?? {}) as Record<string, unknown>;
  const [low, likely, high] = [r.low, r.likely, r.high]
    .map((n) => round(toNumber(n), digits))
    .sort((a, b) => a - b);
  return { low, likely, high };
}

function toEstimate(raw: unknown): MealEstimate {
  const { items, notes } = (raw ?? {}) as Record<string, unknown>;
  if (!Array.isArray(items)) throw new Error("no items list");
  return {
    notes: typeof notes === "string" ? notes.trim() : "",
    items: items.map((v) => {
      const i = (v ?? {}) as Record<string, unknown>;
      return {
        name: String(i.name ?? "").trim().slice(0, 200) || "Food",
        portion: String(i.portion ?? "").trim(),
        grams: Math.max(1, Math.round(toNumber(i.grams))),
        calories: toRange(i.calories),
        protein: toRange(i.protein, 1),
        carbs: toRange(i.carbs, 1),
        fat: toRange(i.fat, 1),
      };
    }),
  };
}

/** `image` is a base64 JPEG. An empty items list means no food was seen. */
export async function estimateMeal(image: string, note: string | null): Promise<MealEstimate> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw new MealPhotoError(
      "Photo estimates aren't set up yet. Add a free Gemini key as GEMINI_API_KEY on the server and restart the app.",
      503
    );
  }

  const interaction = (await callGemini(key, {
    // Otherwise Google keeps the photo and answer for later retrieval.
    store: false,
    system_instruction: SYSTEM,
    input: [
      { type: "text", text: note ? `Estimate this meal. My note about it: ${note}` : "Estimate this meal." },
      { type: "image", data: image, mime_type: "image/jpeg" },
    ],
    response_format: { type: "text", mime_type: "application/json", schema: SCHEMA },
    generation_config: { thinking_level: "medium" },
  })) as Interaction | null;

  try {
    if (interaction?.status !== "completed") throw new Error("not completed");
    return toEstimate(JSON.parse(outputText(interaction)));
  } catch (err) {
    console.error(`Unusable meal estimate (status ${interaction?.status}):`, err);
    throw new MealPhotoError("Gemini's answer came back incomplete. Try again.", 502);
  }
}
