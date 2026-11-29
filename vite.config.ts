import { defineConfig } from "vite";
export default defineConfig({
  root: "client",
  esbuild: { jsx: "automatic" },
  build: { outDir: "../dist/client", emptyOutDir: true },
  server: {
    port: 8911,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:8910" },
  },
});
