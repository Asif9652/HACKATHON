import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Keep Vite from inheriting the legacy Tailwind 3 PostCSS config at the repo root.
  css: {
    postcss: {
      plugins: [],
    },
  },
  server: {
    port: 5173,
  },
});
