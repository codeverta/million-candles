// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

// URL harus identik dengan situs Next.js lama: tanpa trailing slash, dan
// /about disajikan dari about.html (bukan about/index.html).
export default defineConfig({
  site: "https://souvenirlilin.id",
  output: "static",
  trailingSlash: "never",
  build: { format: "file" },
  // React hanya untuk /invoice (island client:only); halaman lain tanpa framework JS.
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
});
