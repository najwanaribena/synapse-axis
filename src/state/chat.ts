import { type Channel, type Message, nameOf, type Project } from "@/shared";
import { useEffect, useSyncExternalStore } from "react";
import { useWorkspace, type Workspace } from "./workspace";

/** Obrolan yang sedang dibuka. `root` adalah pesan yang balasannya dibuka, `list` berarti layar kecil menampilkan daftar saluran. */
export interface Place {
  thread: string;
  root?: string;
  list?: boolean;
}
export interface ChatProps {
  place: Place;
  go: (place: Place) => void;
  onOpenNotes: () => void;
}

/** Obrolan pribadi dengan satu orang. Hanya terlihat oleh berdua. */
export const directThread = (person: string) => `orang:${person}`;
export const personOf = (thread: string) => (thread.startsWith("orang:") ? thread.slice(6) : "");
/** Yang bisa dikirimi pesan pribadi: anggota lain yang benar-benar punya akun. */
export const peopleOf = ({ project, people, me }: Pick<Workspace, "project" | "people" | "me">) =>
  project.members.filter((m) => m.id !== me.id && people.some((p) => p.id === m.id));

export const roomsOf = (p: Project): Pick<Channel, "id" | "name">[] => [
  { id: "grup", name: "umum" },
  ...p.channels,
];
export function roomName(p: Project, thread: string): string {
  if (personOf(thread)) return nameOf(p, personOf(thread));
  const room = roomsOf(p).find((r) => r.id === thread);
  return room ? `#${room.name}` : (p.threads.find((t) => t.id === thread)?.title ?? "Thread");
}
/** Kapan terakhir ada sesuatu: pesan baru, atau agent selesai menjawab. */
export const lastAt = (p: Project, thread: string) =>
  Math.max(
    p.messages.findLast((m) => m.thread === thread)?.at ?? 0,
    p.runs.findLast((r) => r.thread === thread)?.endedAt ?? 0,
  );

const listeners = new Set<() => void>(),
  subscribe = (f: () => void) => {
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  };
/** Pesan pribadi sama di semua project, jadi catatan bacanya juga satu. */
const keyOf = (project: string, me: string, thread = "") =>
  `synapse-read:${personOf(thread) ? "pribadi" : project}:${me}`;
const load = (key: string) => {
  try {
    return localStorage.getItem(key) ?? "{}";
  } catch {
    return "{}";
  }
};
const parse = (raw: string): Record<string, number> => {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
};

/** Jumlah pesan yang belum dibaca di saluran, dan apakah ada yang baru di thread yang diikuti pengguna. Hanya saluran yang dihitung ke angka di menu. */
export function useUnread() {
  const { project, people, me } = useWorkspace();
  const saved = (thread?: string) => load(keyOf(project.id, me.id, thread));
  const read = {
    ...parse(useSyncExternalStore(subscribe, () => saved())),
    ...parse(useSyncExternalStore(subscribe, () => saved(directThread("x")))),
  };
  const isNew = (m: Message) => m.from !== me.id && !m.event && m.at > (read[m.thread] ?? 0);
  const count = (thread: string) => project.messages.filter((m) => m.thread === thread && isNew(m)).length;
  return {
    count,
    fresh: (thread: string) =>
      lastAt(project, thread) > (read[thread] ?? 0) &&
      project.messages.some((m) => m.thread === thread && m.from === me.id),
    total: [
      ...roomsOf(project).map((r) => r.id),
      ...peopleOf({ project, people, me }).map((m) => directThread(m.id)),
    ].reduce((sum, id) => sum + count(id), 0),
  };
}

/** Menandai obrolan sudah dibaca selama terlihat di layar. */
export function useMarkRead(thread: string) {
  const { project, me } = useWorkspace();
  const last = lastAt(project, thread);
  useEffect(() => {
    const mark = () => {
      const key = keyOf(project.id, me.id, thread),
        read = parse(load(key));
      if (document.hidden || !last || (read[thread] ?? 0) >= last) return;
      try {
        localStorage.setItem(key, JSON.stringify({ ...read, [thread]: last }));
      } catch {
        /* tetap terhitung belum dibaca */
      }
      for (const f of listeners) f();
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [project.id, me.id, thread, last]);
}
