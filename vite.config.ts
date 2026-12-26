import { defineConfig } from 'vite'
import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from '@vitejs/plugin-react'
// https://vite.dev/config/
export default defineConfig({
  server: {
    host: true,
    // port: 8080,
    port: 5173,
    proxy: {
      "/v1/functions": {
        target: "http://localhost:8888",
        changeOrigin: true,
      },
      "/api/jobs/arbeitnow": {
        target: "https://www.arbeitnow.com",
        changeOrigin: true,
        rewrite: () => "/api/job-board-api",
      },
      "/api/jobs/remoteok": {
        target: "https://remoteok.com",
        changeOrigin: true,
        rewrite: () => "/api",
      },
    },
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
