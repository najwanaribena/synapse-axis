import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Alamat API. Tanpa API, hanya halaman depan yang bisa dibuka. */
const api = process.env.API_URL ?? "http://127.0.0.1:4700";
/** API online hanya menerima permintaan dari alamatnya sendiri, jadi `bun run dev:online` menyamakan asalnya. */
const online = api.startsWith("https:") && { changeOrigin: true, headers: { origin: api } };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: { port: 5180, strictPort: true, proxy: { "/api": { target: api, ws: true, ...online } } },
});
