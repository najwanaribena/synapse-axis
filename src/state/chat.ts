import { type Channel, type Message, nameOf, type Project } from "@/shared";
import { useEffect, useSyncExternalStore } from "react";
import { useWorkspace } from "./workspace";

/** Obrolan yang sedang dibuka. `root` adalah pesan yang balasannya dibuka, `list` berarti layar kecil menampilkan daftar saluran. */
export interface Place { thread: string; root?: string; list?: boolean }
export interface ChatProps { place: Place; go: (place: Place) => void; onOpenNotes: () => void }

export const roomsOf = (p: Project): Pick<Channel, "id" | "name" | "agentId">[] => [{ id: "grup", name: "umum" }, ...p.channels];
export function roomName(p: Project, thread: string, me: string): string {
  const room = roomsOf(p).find((r) => r.id === thread), agent = p.agents[0]?.name ?? "agent";
  return room ? `#${room.name}` : thread === me ? `Aku & ${agent}` : `${nameOf(p, thread)} & ${agent}`;
}

const listeners = new Set<() => void>(), subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const keyOf = (project: string, me: string) => `synapse-read:${project}:${me}`;
const load = (key: string) => { try { return localStorage.getItem(key) ?? "{}"; } catch { return "{}"; } };
const parse = (raw: string): Record<string, number> => { try { return JSON.parse(raw); } catch { return {}; } };

/** Jumlah pesan yang belum dibaca di sebuah obrolan. Obrolan anggota lain dengan agent tidak dihitung. */
export function useUnread() {
  const { project, me } = useWorkspace();
  const read = parse(useSyncExternalStore(subscribe, () => load(keyOf(project.id, me.id))));
  const fresh = (m: Message) => m.from !== me.id && !m.event && m.at > (read[m.thread] ?? 0);
  const count = (thread: string) => project.messages.filter((m) => m.thread === thread && fresh(m)).length;
  return { count, total: [...roomsOf(project).map((r) => r.id), me.id].reduce((sum, id) => sum + count(id), 0) };
}

/** Menandai obrolan sudah dibaca selama terlihat di layar. */
export function useMarkRead(thread: string) {
  const { project, me } = useWorkspace();
  const last = project.messages.findLast((m) => m.thread === thread)?.at ?? 0;
  useEffect(() => {
    const mark = () => {
      const key = keyOf(project.id, me.id), read = parse(load(key));
      if (document.hidden || !last || (read[thread] ?? 0) >= last) return;
      try { localStorage.setItem(key, JSON.stringify({ ...read, [thread]: last })); } catch { /* tetap terhitung belum dibaca */ }
      for (const f of listeners) f();
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [project.id, me.id, thread, last]);
}
