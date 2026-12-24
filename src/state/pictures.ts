import { useSyncExternalStore } from "react";
import type { User } from "@/lib/api";
import { useSession } from "@/lib/session";

/** Gambar yang diunggah untuk organisasi atau project. Foto profil ada di akun, bukan di sini. Disimpan terpisah dari datanya supaya data itu tetap ringan, dan baru ada di browser ini. */
export type Owner = "org" | "project";
export type Shape = "icon" | "cover";
export type Pictures = Partial<Record<Shape, string>>;

const PREFIX = "synapse-picture:", none: Pictures = {};
/** Penyimpanan browser sekitar 5 juta huruf. Sisanya untuk tugas, dokumen, dan obrolan. */
const LIMIT = 2_500_000;
/** Logo organisasi contoh, berlaku sampai penggunanya memilih yang lain. */
const samples: Record<string, Pictures> = Object.fromEntries(["himpunan", "karier", "robotika"].map((id) => [`org:${id}`, { icon: `/org/${id}.svg` }]));
const sampleOf = (key: string) => samples[key.split(":").slice(2).join(":")];
const cache = new Map<string, Pictures>(), listeners = new Set<() => void>();
const keyOf = (user: User, owner: Owner, id: string) => `${PREFIX}${user.id}:${owner}:${id}`;
const notify = () => { for (const l of listeners) l(); };
window.addEventListener("storage", (e) => { if (e.key?.startsWith(PREFIX)) { cache.delete(e.key); notify(); } });

function read(key: string): Pictures {
  if (!cache.has(key)) { let saved = sampleOf(key) ?? none; try { saved = JSON.parse(localStorage.getItem(key) ?? "null") ?? saved; } catch { /* belum ada gambar */ } cache.set(key, saved); }
  return cache.get(key)!;
}
const usedBy = (skip: string) => { let total = 0; for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i)!; if (key.startsWith(PREFIX) && key !== skip) total += localStorage.getItem(key)!.length; } return total; };

/** Mengembalikan false kalau tempatnya tidak cukup. Gambar yang lama tetap dipakai. */
function write(key: string, next: Pictures): boolean {
  try {
    if (Object.keys(next).length || sampleOf(key)) { const text = JSON.stringify(next); if (usedBy(key) + text.length > LIMIT) return false; localStorage.setItem(key, text); } else localStorage.removeItem(key);
  } catch { return false; }
  cache.set(key, next); notify();
  return true;
}

export const picturesOf = (user: User, owner: Owner, id: string) => read(keyOf(user, owner, id));
export const savePicture = (user: User, owner: Owner, id: string, shape: Shape, url: string) => { const { [shape]: _, ...rest } = picturesOf(user, owner, id); return write(keyOf(user, owner, id), url ? { ...rest, [shape]: url } : rest); };
export const clearPictures = (user: User, owner: Owner, id: string) => write(keyOf(user, owner, id), none);
export const copyPictures = (user: User, owner: Owner, from: string, to: string) => write(keyOf(user, owner, to), picturesOf(user, owner, from));

export function usePictures(owner: Owner, id: string): Pictures {
  const { user } = useSession();
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => (user ? picturesOf(user, owner, id) : none));
}
