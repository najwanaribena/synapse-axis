import { useLayoutEffect, useSyncExternalStore } from "react";

/** Tema awal dipasang oleh skrip kecil di index.html sebelum halaman tampil, supaya tidak berkedip. */
const root = document.documentElement;
const listeners = new Set<() => void>();
const set = (dark: boolean) => {
  root.classList.toggle("dark", dark);
  for (const l of listeners) l();
};
const saved = () => {
  try {
    return localStorage.getItem("synapse-theme");
  } catch {
    return null;
  }
};
const system = matchMedia("(prefers-color-scheme: dark)");
let lightOnly = 0;
const restore = () => {
  const t = saved();
  set(!lightOnly && (t ? t === "dark" : system.matches));
};
system.addEventListener("change", restore);

/** Halaman depan selalu terang. Pilihan tema pengguna kembali berlaku begitu ia masuk ke aplikasi. */
export const useLightOnly = () =>
  useLayoutEffect(() => {
    lightOnly++;
    restore();
    return () => {
      lightOnly--;
      restore();
    };
  }, []);

/** Bentuk tombol, warna, dan huruf di dalam aplikasi. Dipasang di <html> supaya dialog dan menu ikut memakainya. */
export const useAppLook = () =>
  useLayoutEffect(() => {
    root.classList.add("app");
    return () => root.classList.remove("app");
  }, []);

export const useDark = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => root.classList.contains("dark"),
  );
export type ThemeChoice = "system" | "light" | "dark";
export const useThemeChoice = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => (saved() ?? "system") as ThemeChoice,
  );
export function setTheme(choice: ThemeChoice) {
  try {
    if (choice === "system") localStorage.removeItem("synapse-theme");
    else localStorage.setItem("synapse-theme", choice);
  } catch {
    /* pilihan hanya berlaku sampai halaman ditutup */
  }
  set(choice === "system" ? system.matches : choice === "dark");
}
