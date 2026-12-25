import type { Command, Member, Presence, Project, Result } from "@/shared";
import { createContext, useContext } from "react";

/** Mengajak orang ke project. Hanya orang di organisasinya yang bisa diajak, dan `suggest` berisi yang belum ikut. */
export interface InviteMethod {
  org: string;
  suggest: { id: string; name: string }[];
  add: (personId: string) => Promise<boolean>;
  /** Halaman untuk mengundang orang ke organisasi. Kosong kalau pengguna tidak boleh mengundang. */ orgPeople?: string;
  /** Semua orang di organisasi otomatis ikut. */ open: boolean;
  setOpen: (open: boolean) => Promise<boolean>;
}

/** Benda yang sedang dibicarakan dengan agent. */
export interface About {
  outputId?: string;
  unitId?: string;
  taskId?: string;
  /** Teks yang diblok di dokumen. */ quote?: string;
}
/** Keadaan thread yang sedang dibuka, sama di halaman Agent dan di panel samping. */
export interface AgentDesk {
  /** Kosong berarti thread baru. */ thread: string;
  agentId: string;
  about: About | null;
  /** Bertambah setiap kotaknya perlu difokuskan. */ focus: number;
  /** Di layar kecil: menampilkan daftarnya. */ list: boolean;
  setAgentId: (id: string) => void;
  setAbout: (about: About | null) => void;
  /** Menampilkan thread, dan membuka panelnya kalau belum terlihat. */
  open: (thread: string, more?: { about?: About; agentId?: string; list?: boolean }) => void;
  /** Mengirim permintaan ke thread yang terlihat, atau ke thread baru. */
  ask: (text: string, more?: { about?: About; agentId?: string; fresh?: boolean }) => Promise<boolean>;
}

/** Jalur untuk berkenalan dengan peserta call lain. */
export interface Wire {
  /** Tanpa `to`, ke semua peserta. */ send: (to: string | undefined, data: object) => void;
  listen: (f: (from: string, data: unknown) => void) => () => void;
}

export interface Workspace {
  /** Logo organisasi, untuk kop surat dan sampul. */ logo?: string;
  agent: AgentDesk;
  invite: InviteMethod;
  project: Project;
  me: Member;
  /** Mengirim perubahan. Hasilnya false kalau ditolak; pesannya sudah ditampilkan ke pengguna. */
  send: (command: Command) => Promise<boolean>;
  /** Siapa yang online dan status mereka. Dibaca lewat `usePresence`. */
  people: Presence[];
  wire: Wire;
  /** Bertambah setiap kali sambungan ke server pulih. */
  opened: number;
  /** Membuka hasil dari sebuah tugas, langsung di bagian yang berubah. */
  openResult: (taskId: string) => void;
  openTask: (taskId: string) => void;
  /** Membuka yang dikerjakan agent. Hasilnya undefined kalau bendanya sudah tidak ada. */
  follow: (result: Result) => (() => void) | undefined;
}
export const WorkspaceContext = createContext<Workspace | null>(null);
export const useWorkspace = () => useContext(WorkspaceContext)!;
