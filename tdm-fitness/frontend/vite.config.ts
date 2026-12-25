import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// During local dev, the frontend runs on :5173 and the backend on :4000.
// This proxy forwards /api calls so the browser only ever talks to :5173.
// In production, Express serves the built frontend directly - no proxy needed.
export default defineConfig({
  plugins: [react()],
  // App icons and the web manifest. Not the usual "public": that name is
  // git- and docker-ignored here, as the backend's build output folder.
  publicDir: "static",
  server: {
    host: true,
    proxy: {
      "/api": "http://localhost:4000",
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Split rarely-changing vendor code into its own chunk so it's
        // cached separately from app code - meaningful on a phone
        // re-fetching over the home wifi after every deploy.
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom"],
          charts: ["recharts"],
        },
      },
    },
  },
});
