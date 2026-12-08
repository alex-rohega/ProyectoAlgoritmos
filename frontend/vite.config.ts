import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import algorithmSourcePlugin from "./algorithm-source-plugin.mjs";

export default defineConfig({
  plugins: [react(), algorithmSourcePlugin()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
});
