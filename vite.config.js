import { defineConfig } from "vite";
export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
    watch: { ignored: ["**/data/**", "**/public/world/**"] },
  },
  build: { target: "esnext", chunkSizeWarningLimit: 30000 },
  worker: { format: "es" },
});
