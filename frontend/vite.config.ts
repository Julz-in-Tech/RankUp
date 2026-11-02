/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  // Read BACKEND_PORT from the root .env that docker compose also uses.
  // (Only used here in the config; nothing from .env is sent to the browser.)
  const rootEnv = loadEnv(mode, "..", "");
  // 127.0.0.1, not "localhost": Docker publishes the API on IPv4 only.
  const backend = `http://127.0.0.1:${rootEnv.BACKEND_PORT || "8000"}`;

  // The browser only ever talks to Vite (one origin), and Vite forwards /api to
  // Django. That keeps session cookies first-party and avoids CORS entirely.
  const proxy = { "/api": { target: backend, changeOrigin: true } };

  return {
    plugins: [react()],
    server: { port: 5173, strictPort: true, proxy },
    preview: { port: 4173, strictPort: true, proxy },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.tsx"],
      css: false,
      restoreMocks: true,
      unstubGlobals: true,
    },
  };
});
