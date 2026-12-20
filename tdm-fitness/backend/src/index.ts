import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import { exercisesRouter } from "./routes/exercises.js";
import { workoutsRouter } from "./routes/workouts.js";
import { weightRouter } from "./routes/weight.js";
import { statsRouter } from "./routes/stats.js";
import { csvImportRouter } from "./routes/csvImport.js";
import { nutritionRouter } from "./routes/nutrition.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

app.use(cors());
app.use(express.json({ limit: "5mb" }));

// --- API routes ---
// Phase 3 will add a real DB-backed route here. For now this just proves
// the container is alive and reachable.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api/exercises", exercisesRouter);
app.use("/api/workouts", workoutsRouter);
app.use("/api/weight", weightRouter);
app.use("/api/stats", statsRouter);
app.use("/api/import", csvImportRouter);
app.use("/api/nutrition", nutritionRouter);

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
