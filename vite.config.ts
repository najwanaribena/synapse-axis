import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Alamat API. Tanpa API, halaman depan dan /demo tetap jalan penuh. */
const api = process.env.API_URL ?? "http://127.0.0.1:4700";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: { port: 5180, strictPort: true, proxy: { "/api": { target: api, ws: true } } },
});
