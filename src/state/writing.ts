import { useState } from "react";
import type { Content } from "@/shared";

/** Tulisan yang sedang diedit. `base` menandai isi yang dilihat waktu mulai, kosong untuk bagian baru. */
export interface Writing { base: string; content: Content }
/** Disimpan di luar komponen, jadi tulisan tidak hilang waktu orang pindah halaman sebentar. */
const kept = new Map<string, Writing>();

export function useWriting(key: string) {
  const [, refresh] = useState(0);
  const set = (next: Writing | null) => { if (next) kept.set(key, next); else kept.delete(key); refresh((n) => n + 1); };
  return [kept.get(key) ?? null, set] as const;
}
