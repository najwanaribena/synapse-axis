import { perform } from "./actions";
import {
  isScratch,
  log,
  mapOutput,
  mapTask,
  nameOf,
  releaseTask,
  removeTask,
  settleTask,
  uid,
} from "./apply";
import { notify } from "./notices";
import { type ChangedUnit, isUnnamed } from "./outputs";
import type { Output, Project, Result, Run } from "./types";

export interface RunResult {
  /** Bagian yang ditulis agent, di dokumen mana pun. */ changes: (ChangedUnit & { outputId: string })[];
  /** Dokumen yang baru dibuatnya. Kalau `id` milik dokumen kosong bawaan, dokumen itu yang diisi dan diberi nama. */ created?: Pick<
    Output,
    "id" | "name" | "type"
  >[];
  /** Perintah untuk project, dibaca oleh `perform`. */ actions?: unknown[];
  reply: string;
  /** Bahan yang disebut agent sebagai dasar jawabannya. */ sources?: string[];
}

const patchRun = (p: Project, id: string, change: Partial<Run>): Project => ({
  ...p,
  runs: p.runs.map((r) => (r.id === id ? { ...r, ...change } : r)),
});
const running = (p: Project, id: string) => p.runs.find((r) => r.id === id && r.state === "jalan");

/** Hanya yang masih antre yang bisa dimulai, jadi yang sudah dibatalkan tidak hidup lagi. */
export const beginRun = (p: Project, id: string) =>
  p.runs.some((r) => r.id === id && r.state === "antre") ? patchRun(p, id, { state: "jalan" }) : p;
export const addStep = (p: Project, id: string, step: string): Project => {
  const run = running(p, id);
  return !run || run.steps.at(-1) === step ? p : patchRun(p, id, { steps: [...run.steps, step].slice(-20) });
};

/** Menaruh tulisan agent sebagai draf di dokumennya. */
function addDrafts(
  p: Project,
  run: Run,
  result: RunResult,
): { next: Project; did: Result[]; replacedTasks: Set<string> } {
  const did: Result[] = [],
    replacedTasks = new Set<string>(),
    sources = result.sources ?? [];
  const created = (result.created ?? []).filter((o) => result.changes.some((c) => c.outputId === o.id));
  const named = p.outputs.map((o) =>
    isUnnamed(o) ? { ...o, name: created.find((c) => c.id === o.id)?.name ?? o.name } : o,
  );
  let next: Project = {
    ...p,
    outputs: [
      ...named,
      ...created.filter((c) => !p.outputs.some((o) => o.id === c.id)).map((o) => ({ ...o, units: [] })),
    ],
  };
  for (const { id: outputId, name } of next.outputs) {
    const changes = result.changes.filter((c) => c.outputId === outputId);
    if (!changes.length) continue;
    next = mapOutput(next, outputId, (o) => {
      const units = [...o.units];
      for (const { unitId, content } of changes) {
        const draft = {
          id: run.id,
          content,
          requestedBy: run.requestedBy,
          agentId: run.agentId,
          sources,
          taskId: run.taskId,
        };
        const i = units.findIndex((u) => u.id === unitId);
        if (i < 0) units.push({ id: unitId, official: null, draft, history: [] });
        else {
          const old = units[i].draft?.taskId;
          if (old && old !== run.taskId) replacedTasks.add(old);
          units[i] = { ...units[i], draft };
        }
      }
      return { ...o, units };
    });
    const parts = changes
      .map((c) => c.content.heading)
      .join(", ")
      .slice(0, 120);
    did.push({
      text:
        changes.length > 3 || parts === name
          ? `Draf ${name}${changes.length > 1 ? `, ${changes.length} bagian` : ""}`
          : `Draf ${name}: ${parts}`,
      view: outputId,
      unitId: changes[0].unitId,
    });
    next = log(next, run.agentId, `mengirim draf ${parts}`);
  }
  if (result.changes.length) next = mapTask(next, run.taskId, { outputId: result.changes[0].outputId });
  return { next, did, replacedTasks };
}
/** Perintah agent yang akan ditolak kalau dijalankan sekarang, supaya agent sempat memperbaikinya. */
export function refusals(p: Project, id: string, result: RunResult): string[] {
  const run = running(p, id);
  return run && result.actions?.length
    ? perform(addDrafts(p, run, result).next, run, result.actions).failed
    : [];
}

export function finishRun(p: Project, id: string, result: RunResult): Project {
  const run = running(p, id);
  if (!run) return p;
  const { next: drafted, did, replacedTasks } = addDrafts(p, run, result),
    done = perform(drafted, run, result.actions ?? []);
  const reply = [
    result.reply,
    ...(done.failed.length ? [`Yang tidak bisa kulakukan: ${done.failed.join(" ")}`] : []),
  ].join("\n\n");
  let next = patchRun(done.project, id, {
    state: "selesai",
    reply,
    sources: result.sources,
    did: [...did, ...done.did],
    asks: done.asks.length ? done.asks : undefined,
    endedAt: Date.now(),
  });
  const about = next.tasks.find((t) => t.id === run.aboutTaskId);
  if (about && result.reply)
    next = mapTask(next, about.id, {
      comments: [
        ...about.comments,
        { id: uid(), from: run.agentId, text: result.reply, at: Date.now() },
      ].slice(-100),
    });
  // Draf lama yang tergantikan tidak perlu direview lagi.
  for (const taskId of replacedTasks) next = settleTask(next, taskId);
  // Tugas sementara hanya ditinggal di papan kalau ada draf yang perlu diperiksa.
  next =
    isScratch(next, run) && !result.changes.length
      ? removeTask(next, run.taskId)
      : settleTask(next, run.taskId);
  return notify(p, next, run.agentId, undefined, run.requestedBy);
}

export function failRun(p: Project, id: string, reason: string): Project {
  const run = p.runs.find((r) => r.id === id && (r.state === "jalan" || r.state === "antre"));
  if (!run) return p;
  const next = releaseTask(patchRun(p, id, { state: "gagal", reply: reason, endedAt: Date.now() }), run);
  return log(next, run.agentId, `gagal mengerjakan permintaan ${nameOf(p, run.requestedBy)}`);
}

/** Setelah server menyala lagi, pekerjaan yang terputus ditandai gagal supaya tidak terlihat berjalan selamanya. */
export const failInterrupted = (p: Project): Project =>
  p.runs
    .filter((r) => r.state === "jalan" || r.state === "antre")
    .reduce((acc, r) => failRun(acc, r.id, "Pekerjaan ini terputus. Kirim lagi permintaannya."), p);
