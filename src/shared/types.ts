/** Id anggota atau id agent. Keduanya bisa memiliki tugas dan mengirim pesan. */
export type ActorId = string;

export interface Member { id: ActorId; name: string; role: "Ketua" | "Anggota"; color: string }

export const agentRoles = ["umum", "penulis", "desainer", "reviewer"] as const;
export type AgentRole = (typeof agentRoles)[number];
export interface Agent { id: ActorId; handle: string; name: string; role: AgentRole; instruction: string }

export const layouts = ["cover", "poin", "angka", "tabel"] as const;
export interface Content { heading: string; body: string; layout?: (typeof layouts)[number] }
export interface Draft { content: Content; requestedBy: ActorId; agentId: ActorId; sources: string[]; taskId: string }
/** Satu bagian dokumen atau satu slide. `official` null berarti bagian ini belum pernah disetujui. */
export interface Unit { id: string; official: Content | null; draft: Draft | null; history: Content[] }
export interface Output { id: string; name: string; type: "doc" | "slides"; units: Unit[] }

export const taskStatuses = ["todo", "jalan", "review", "selesai"] as const;
export type TaskStatus = (typeof taskStatuses)[number];
export const priorities = ["rendah", "sedang", "tinggi"] as const;
export type Priority = (typeof priorities)[number];
export interface ChecklistItem { id: string; text: string; done: boolean }
export interface Comment { id: string; from: ActorId; text: string; at: number }
export interface Task {
  id: string; title: string; description: string; owner: ActorId; requestedBy: ActorId;
  status: TaskStatus; priority: Priority; start: string; due: string; blocked: string;
  dependsOn: string[]; checklist: ChecklistItem[]; comments: Comment[];
  outputId?: string; unitId?: string;
}

export type RunState = "antre" | "jalan" | "selesai" | "gagal" | "dibatalkan";
export interface Run {
  id: string; agentId: ActorId; taskId: string; requestedBy: ActorId; thread: string; prompt: string;
  outputId?: string; unitId?: string; state: RunState; steps: string[]; reply: string; createdAt: number; endedAt?: number;
}

/** `thread` berisi "grup" atau id anggota pemilik thread. */
export interface Message { id: string; thread: string; from: ActorId; text: string; at: number; runId?: string }
export interface ContextItem { id: string; name: string; text: string; addedBy: ActorId }
export interface Activity { id: string; actor: ActorId; text: string; at: number }

export interface Project {
  id: string; name: string; goal: string; icon: string; members: Member[]; agents: Agent[];
  outputs: Output[]; tasks: Task[]; messages: Message[]; runs: Run[]; context: ContextItem[]; activity: Activity[];
}
