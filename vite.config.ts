/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { syncOcrAssets } from "./scripts/sync-ocr-assets.mjs";
import { applySharePreview, classifySharePath, loadVenuePreview } from "./share-preview.mjs";

function sharePreviewPlugin(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    name: "eventhub-share-preview",
    async transformIndexHtml(html, ctx) {
      const pathname = (ctx.originalUrl || "/").split("?")[0];
      const classified = classifySharePath(pathname, "localhost");
      if (classified.kind !== "venue") return html;
      const preview = await loadVenuePreview({
        apiBase: env.VITE_API_URL || "",
        venueKey: classified.venueKey,
        pageUrl: `http://localhost:8080${pathname}`,
      });
      return applySharePreview(html, preview);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    sharePreviewPlugin(mode),
    {
      name: "same-origin-ocr-assets",
      buildStart() {
        syncOcrAssets();
      },
      configureServer() {
        syncOcrAssets();
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    globals: true,
    environment: "node",
  },
}));
