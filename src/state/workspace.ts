import type { Command, Member, Presence, Project } from "@/shared";
import { createContext, useContext } from "react";

/** Mengajak orang ke project. Hanya orang di organisasinya yang bisa diajak, dan `suggest` berisi yang belum ikut. */
export interface InviteMethod {
  org: string; suggest: { id: string; name: string }[]; add: (personId: string) => Promise<boolean>;
  /** Halaman untuk mengundang orang ke organisasi. Kosong kalau pengguna tidak boleh mengundang. */ orgPeople?: string; /** Semua orang di organisasi otomatis ikut. */ open: boolean; setOpen: (open: boolean) => Promise<boolean>;
}

export interface Workspace {
  invite: InviteMethod;
  project: Project;
  me: Member;
  /** Mengirim perubahan. Hasilnya false kalau ditolak; pesannya sudah ditampilkan ke pengguna. */
  send: (command: Command) => Promise<boolean>;
  /** Siapa yang online dan status mereka. Dibaca lewat `usePresence`. */
  people: Presence[];
  /** Membuka hasil dari sebuah tugas, langsung di bagian yang berubah. */
  openResult: (taskId: string) => void;
  openTask: (taskId: string) => void;
}
export const WorkspaceContext = createContext<Workspace | null>(null);
export const useWorkspace = () => useContext(WorkspaceContext)!;
