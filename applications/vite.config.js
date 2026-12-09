import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5575, strictPort: true },
  preview: { port: 5575, strictPort: true },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("@firebase/firestore")) return "firebase-firestore";
          if (id.includes("@firebase/auth")) return "firebase-auth";
          if (id.includes("recharts") || id.includes("/d3-")) return "charts";
          if (id.includes("framer-motion") || id.includes("/motion-"))
            return "motion";
        },
      },
    },
  },
  test: {
    pool: "threads",
    environment: "jsdom",
    setupFiles: "./src/test/setup.js",
    exclude: [
      "node_modules/**",
      "src/firebase/functions/**",
      "tests/firestore.rules.test.js",
      "tests/privatestack.rules.test.js",
      "tests/callable.integration.test.js",
    ],
  },
});
