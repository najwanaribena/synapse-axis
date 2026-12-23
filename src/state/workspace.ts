import type { Command, Member, Project } from "@/shared";
import { createContext, useContext } from "react";

export interface Workspace {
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
