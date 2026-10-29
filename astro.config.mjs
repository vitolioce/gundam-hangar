import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  output: "static",
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: { include: ["lucide-react", "zod"] },
  },
  server: {
    port: 4321,
    host: "127.0.0.1",
  },
  devToolbar: { enabled: false },
});
