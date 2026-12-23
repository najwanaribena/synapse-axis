import type { NoticeKind } from "@/shared";
import { useSyncExternalStore } from "react";

/** Jenis pemberitahuan yang dimatikan di browser ini. */
const KEY = "synapse-mute";
const read = () => { try { return localStorage.getItem(KEY) ?? "[]"; } catch { return "[]"; } };
let raw = read();
const listeners = new Set<() => void>();
export function useMuted(): NoticeKind[] {
  const value = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => raw);
  try { return JSON.parse(value); } catch { return []; }
}
export function setMuted(kinds: NoticeKind[]) {
  raw = JSON.stringify(kinds);
  try { localStorage.setItem(KEY, raw); } catch { /* berlaku sampai halaman ditutup */ }
  for (const l of listeners) l();
}
