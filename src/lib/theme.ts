import { useLayoutEffect, useSyncExternalStore } from "react";

/** Tema awal dipasang oleh skrip kecil di index.html sebelum halaman tampil, supaya tidak berkedip. */
const root = document.documentElement;
const listeners = new Set<() => void>();
const set = (dark: boolean) => { root.classList.toggle("dark", dark); for (const l of listeners) l(); };
const saved = () => { try { return localStorage.getItem("synapse-theme"); } catch { return null; } };
const system = matchMedia("(prefers-color-scheme: dark)");
let lightOnly = 0;
const restore = () => { const t = saved(); set(!lightOnly && (t ? t === "dark" : system.matches)); };
system.addEventListener("change", restore);

/** Halaman depan selalu terang. Pilihan tema pengguna kembali berlaku begitu ia masuk ke aplikasi. */
export const useLightOnly = () => useLayoutEffect(() => { lightOnly++; restore(); return () => { lightOnly--; restore(); }; }, []);

export const useDark = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => root.classList.contains("dark"));
export function setDark(dark: boolean) {
  try { localStorage.setItem("synapse-theme", dark ? "dark" : "light"); } catch { /* pilihan hanya berlaku sampai halaman ditutup */ }
  set(dark);
}
