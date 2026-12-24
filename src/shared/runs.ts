import { addTasks, isScratch, log, mapOutput, mapTask, nameOf, newTask, releaseTask, removeTask, settleTask, uid } from "./apply";
import { notify } from "./notices";
import type { ChangedUnit } from "./outputs";
import type { ActorId, Priority, Project, Run } from "./types";

export interface ProposedTask { title: string; owner: ActorId; due: string; priority: Priority; description: string }
export interface RunResult { changes: ChangedUnit[]; tasks: ProposedTask[]; reply: string; /** Bahan yang disebut agent sebagai dasar jawabannya. */ sources?: string[] }

const patchRun = (p: Project, id: string, change: Partial<Run>): Project => ({ ...p, runs: p.runs.map((r) => (r.id === id ? { ...r, ...change } : r)) });
const running = (p: Project, id: string) => p.runs.find((r) => r.id === id && r.state === "jalan");

/** Hanya yang masih antre yang bisa dimulai, jadi yang sudah dibatalkan tidak hidup lagi. */
export const beginRun = (p: Project, id: string) => (p.runs.some((r) => r.id === id && r.state === "antre") ? patchRun(p, id, { state: "jalan" }) : p);
export const addStep = (p: Project, id: string, step: string): Project => {
  const run = running(p, id);
  return !run || run.steps.at(-1) === step ? p : patchRun(p, id, { steps: [...run.steps, step].slice(-20) });
};

export function finishRun(p: Project, id: string, result: RunResult): Project {
  const run = running(p, id);
  if (!run) return p;
  let next = patchRun(p, id, { state: "selesai", reply: result.reply, sources: result.sources, endedAt: Date.now() });
  const replacedTasks = new Set<string>();
  if (run.outputId && result.changes.length) {
    const sources = result.sources ?? p.context.filter((c) => run.steps.some((s) => s.includes(c.name))).map((c) => c.name);
    next = mapOutput(next, run.outputId, (o) => {
      const units = [...o.units];
      for (const { unitId, content } of result.changes) {
        const draft = { content, requestedBy: run.requestedBy, agentId: run.agentId, sources, taskId: run.taskId };
        const i = units.findIndex((u) => u.id === unitId);
        if (i < 0) units.push({ id: unitId, official: null, draft, history: [] });
        else { const old = units[i].draft?.taskId; if (old && old !== run.taskId) replacedTasks.add(old); units[i] = { ...units[i], draft }; }
      }
      return { ...o, units };
    });
    next = log(next, run.agentId, `mengirim draf ${result.changes.map((c) => c.content.heading).join(", ").slice(0, 120)}`);
  }
  const about = next.tasks.find((t) => t.id === run.aboutTaskId);
  if (about && result.reply) next = mapTask(next, about.id, { comments: [...about.comments, { id: uid(), from: run.agentId, text: result.reply, at: Date.now() }].slice(-100) });
  // Draf lama yang tergantikan tidak perlu direview lagi.
  for (const taskId of replacedTasks) next = settleTask(next, taskId);
  if (result.tasks.length) {
    next = addTasks(next, result.tasks.map((t) => newTask(t, run.agentId)));
    next = log(next, run.agentId, `membagi pekerjaan menjadi ${result.tasks.length} tugas`);
  }
  // Pertanyaan biasa cukup dijawab di obrolan, jadi tugas sementaranya tidak ditinggal di papan.
  const answered = isScratch(next, run) && !result.changes.length && !result.tasks.length;
  next = answered ? removeTask(next, run.taskId) : settleTask(next, run.taskId);
  return notify(p, next, run.agentId);
}

export function failRun(p: Project, id: string, reason: string): Project {
  const run = p.runs.find((r) => r.id === id && (r.state === "jalan" || r.state === "antre"));
  if (!run) return p;
  const next = releaseTask(patchRun(p, id, { state: "gagal", reply: reason, endedAt: Date.now() }), run);
  return log(next, run.agentId, `gagal mengerjakan permintaan ${nameOf(p, run.requestedBy)}`);
}

/** Setelah server menyala lagi, pekerjaan yang terputus ditandai gagal supaya tidak terlihat berjalan selamanya. */
export const failInterrupted = (p: Project): Project =>
  p.runs.filter((r) => r.state === "jalan" || r.state === "antre").reduce((acc, r) => failRun(acc, r.id, "Pekerjaan ini terputus. Kirim lagi permintaannya."), p);

