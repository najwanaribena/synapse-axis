import type { Command, Member, Project } from "@/shared";
import { createContext, useContext } from "react";

/** API memberi link undangan. Data contoh menambah anggota langsung, dan mengembalikan pesan kalau gagal. `suggest` berisi orang organisasi yang belum ikut. */
export type InviteMethod = { link: string } | {
  add: (personId: string) => string | undefined; org: string; suggest: { id: string; name: string }[];
  /** Halaman untuk mengundang orang ke organisasi. Kosong kalau pengguna bukan Pemilik atau Admin. */ orgPeople?: string; /** Semua orang di organisasi otomatis ikut. */ open: boolean; setOpen: (open: boolean) => void };

export interface Workspace {
  invite: InviteMethod;
  project: Project;
  me: Member;
  mode: "demo" | "live";
  /** Mengirim perubahan. Hasilnya false kalau ditolak; pesannya sudah ditampilkan ke pengguna. */
  send: (command: Command) => Promise<boolean>;
  online: { id: string; view: string }[];
  /** Membuka hasil dari sebuah tugas, langsung di bagian yang berubah. */
  openResult: (taskId: string) => void;
  openTask: (taskId: string) => void;
}
export const WorkspaceContext = createContext<Workspace | null>(null);
export const useWorkspace = () => useContext(WorkspaceContext)!;
