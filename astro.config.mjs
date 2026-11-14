import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export default defineConfig({
  site: productionHost ? `https://${productionHost}` : undefined,
  output: "static",
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: { include: ["lucide-react", "zod"] },
  },
  server: {
    port: 4321,
    host: true,
  },
  devToolbar: { enabled: false },
});
