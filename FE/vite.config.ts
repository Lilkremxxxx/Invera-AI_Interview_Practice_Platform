import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { verifyModels } from "./pinned-models";
import { fetchSpeechModels } from "./speech-models";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    { name: "pinned-models", buildStart: () => verifyModels() },
    { name: "speech-models", apply: "build" as const, buildStart: () => fetchSpeechModels() },
    mode === "development" && componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Every lazy route needs this helper; unpinned, Rollup put it in "motion" and so in every page.
          if (id.includes("vite/preload-helper")) {
            return "vendor";
          }

          if (!id.includes("node_modules")) {
            return undefined;
          }

          if (id.includes("react-router-dom")) {
            return "router";
          }

          if (id.includes("@tanstack/react-query")) {
            return "query";
          }

          if (id.includes("@radix-ui")) {
            return "radix";
          }

          if (
            id.includes("react-hook-form") ||
            id.includes("@hookform") ||
            id.includes("zod")
          ) {
            return "forms";
          }

          if (id.includes("recharts") || id.includes("d3-")) {
            return "charts";
          }

          // Lazy: three and motion must not join "vendor", which every page loads.
          if (id.includes("/node_modules/three/")) {
            return "three";
          }

          if (/\/node_modules\/(motion|framer-motion|motion-dom|motion-utils)\//.test(id)) {
            return "motion";
          }

          return "vendor";
        },
      },
    },
  },
}));
