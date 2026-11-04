import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    {
      name: "development-csp",
      transformIndexHtml: (html) =>
        command === "serve"
          ? html.replace(/<meta\s+http-equiv="Content-Security-Policy"[^>]*>/, "")
          : html,
    },
  ],
  base: "./",
  server: { port: 5173, strictPort: true },
  build: { chunkSizeWarningLimit: 900 },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
}));
