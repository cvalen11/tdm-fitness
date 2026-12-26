import express, { type ErrorRequestHandler } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import { exercisesRouter } from "./routes/exercises.js";
import { workoutsRouter } from "./routes/workouts.js";
import { cardioRouter } from "./routes/cardio.js";
import { weightRouter } from "./routes/weight.js";
import { statsRouter } from "./routes/stats.js";
import { csvImportRouter } from "./routes/csvImport.js";
import { nutritionRouter } from "./routes/nutrition.js";
import { settingsRouter } from "./routes/settings.js";
import { peptidesRouter } from "./routes/peptides.js";
import { authRouter } from "./routes/auth.js";
import { usersRouter } from "./routes/users.js";
import { requireAdmin, requireUser } from "./lib/auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

// Believe Caddy when it says a request came in over HTTPS, which decides how
// the login cookie is set (lib/auth.ts). Nothing else relies on proxy headers.
app.set("trust proxy", true);

// No CORS headers on purpose: the frontend is always same-origin (Express in
// production, Vite's proxy in dev), and allowing other sites would let any web
// page a signed-in person opens read or change their data.

// --- API routes ---
// Used by the container health check.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// The only routes that work signed out.
app.use("/api/auth", express.json({ limit: "10kb" }), authRouter);

// Everything below needs a login, and sees only that user's data (req.user).
app.use("/api", requireUser, express.json({ limit: "5mb" }));
app.use("/api/users", requireAdmin, usersRouter);
app.use("/api/exercises", exercisesRouter);
app.use("/api/workouts", workoutsRouter);
app.use("/api/cardio", cardioRouter);
app.use("/api/weight", weightRouter);
app.use("/api/stats", statsRouter);
app.use("/api/import", csvImportRouter);
app.use("/api/nutrition", nutritionRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/peptides", peptidesRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Errors raised before a route runs, mainly a body that isn't valid JSON.
const apiErrorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const status = typeof err.status === "number" && err.status < 500 ? err.status : 500;
  if (status === 500) console.error("Unhandled error:", err);
  res.status(status).json({ error: status === 500 ? "Something went wrong" : "Invalid request" });
};
app.use("/api", apiErrorHandler);

// --- Serve the built React frontend ---
// In production the Docker build copies the Vite build output into
// backend/public. Any route that isn't /api/* falls through to index.html
// so React Router (client-side routing) works on refresh.
const staticDir = path.join(__dirname, "..", "public");
app.use(express.static(staticDir));
app.get(/^(?!\/api).*/, (_req, res) => {
  res.sendFile(path.join(staticDir, "index.html"));
});

app.listen(PORT, () => {
  console.log(`TDM Fitness backend listening on port ${PORT}`);
});
