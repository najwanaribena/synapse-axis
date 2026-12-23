import type { Command, TaskPatch } from "./commands";
import type { Activity, ActorId, Agent, Output, Project, Run, Task, Unit } from "./types";

export const uid = () => crypto.randomUUID();
/** Kesalahan yang pesannya aman ditampilkan ke pengguna. */
export class CommandError extends Error {}

const LIMITS = { messages: 400, runs: 80, activity: 100, tasks: 400, agents: 12, context: 40, outputs: 10, history: 10 };

export const findAgent = (p: Project, id: ActorId) => p.agents.find((a) => a.id === id);
export const nameOf = (p: Project, id: ActorId) => p.members.find((m) => m.id === id)?.name ?? findAgent(p, id)?.name ?? "Mantan anggota";
export const currentContent = (u: Unit) => (u.draft?.content ?? u.official)!;
export const isActive = (r: Run) => r.state === "antre" || r.state === "jalan";

export const log = (p: Project, actor: ActorId, text: string): Project => {
  const entry: Activity = { id: uid(), actor, text, at: Date.now() };
  return { ...p, activity: [entry, ...p.activity].slice(0, LIMITS.activity) };
};
export const mapTask = (p: Project, id: string, change: Partial<Task>): Project =>
  ({ ...p, tasks: p.tasks.map((t) => (t.id === id ? { ...t, ...change } : t)) });
export const mapOutput = (p: Project, id: string, f: (o: Output) => Output): Project =>
  ({ ...p, outputs: p.outputs.map((o) => (o.id === id ? f(o) : o)) });
export const mapUnit = (p: Project, outputId: string, unitId: string, f: (u: Unit) => Unit | null): Project =>
  mapOutput(p, outputId, (o) => ({ ...o, units: o.units.flatMap((u) => (u.id === unitId ? f(u) ?? [] : u)) }));
export const addMessage = (p: Project, thread: string, from: ActorId, text: string, runId?: string): Project =>
  ({ ...p, messages: [...p.messages, { id: uid(), thread, from, text, at: Date.now(), runId }].slice(-LIMITS.messages) });

export function newTask(values: TaskPatch & { title: string; owner: ActorId }, requestedBy: ActorId): Task {
  return { id: uid(), description: "", status: "todo", priority: "sedang", start: "", due: "", blocked: "", dependsOn: [], checklist: [], comments: [], requestedBy, ...values };
}

/** Status tugas mengikuti drafnya: masih "review" selama ada bagian yang menunggu persetujuan. */
export function settleTask(p: Project, taskId: string): Project {
  const waiting = p.outputs.some((o) => o.units.some((u) => u.draft?.taskId === taskId));
  return mapTask(p, taskId, { status: waiting ? "review" : "selesai" });
}

function pickOutput(p: Project, agent: Agent, text: string): string | undefined {
  if (agent.role === "reviewer") return undefined;
  const lower = text.toLowerCase();
  const named = p.outputs.find((o) => lower.includes(o.name.toLowerCase()));
  if (named) return named.id;
  const wantsSlides = agent.role === "desainer" || (agent.role === "umum" && /\bslides?\b|presentasi/.test(lower));
  return (p.outputs.find((o) => o.type === (wantsSlides ? "slides" : "doc")) ?? p.outputs[0])?.id;
}

function startRun(p: Project, actor: ActorId, c: { agentId: ActorId; prompt: string; thread?: string; outputId?: string; unitId?: string; taskId?: string }): Project {
  const agent = findAgent(p, c.agentId);
  if (!agent) throw new CommandError("Agent ini sudah tidak ada.");
  if (p.runs.filter(isActive).length >= 10) throw new CommandError("Antrean agent penuh. Tunggu sampai salah satu selesai.");
  if (c.outputId && !p.outputs.some((o) => o.id === c.outputId)) throw new CommandError("Hasil ini sudah tidak ada.");
  const existing = c.taskId ? p.tasks.find((t) => t.id === c.taskId) : undefined;
  if (c.taskId && !existing) throw new CommandError("Tugas ini sudah tidak ada.");
  if (existing && p.runs.some((r) => r.taskId === existing.id && isActive(r))) throw new CommandError("Tugas ini sedang dikerjakan.");
  const outputId = c.outputId ?? existing?.outputId ?? pickOutput(p, agent, `${existing?.title ?? ""} ${c.prompt}`);
  const firstLine = c.prompt.replace(/@\S+\s*/g, "").trim().split("\n")[0].slice(0, 100) || "Permintaan baru";
  const title = firstLine[0].toUpperCase() + firstLine.slice(1);
  const task = existing ?? { ...newTask({ title, owner: agent.id }, actor), outputId, unitId: c.unitId };
  const run: Run = { id: uid(), agentId: agent.id, taskId: task.id, requestedBy: actor, thread: c.thread ?? "grup", prompt: c.prompt, outputId, unitId: c.unitId, state: "antre", steps: [], reply: "", createdAt: Date.now() };
  const next: Project = {
    ...p, tasks: existing ? p.tasks.map((t) => (t.id === task.id ? { ...t, owner: agent.id, status: "jalan", outputId } : t)) : [{ ...task, status: "jalan" as const }, ...p.tasks],
    runs: [...p.runs, run].slice(-LIMITS.runs),
  };
  return addMessage(next, run.thread, agent.id, "", run.id);
}

export function mentionedAgent(p: Project, text: string): Agent | undefined {
  const handles = [...text.matchAll(/@([\w-]+)/g)].map((m) => m[1].toLowerCase());
  return p.agents.find((a) => handles.includes(a.handle));
}

export function makeHandle(p: Project, name: string): string {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "agent";
  let handle = base;
  for (let n = 2; p.agents.some((a) => a.handle === handle); n++) handle = `${base}-${n}`;
  return handle;
}

export function apply(p: Project, actor: ActorId, c: Command): Project {
  const me = p.members.find((m) => m.id === actor);
  if (!me) throw new CommandError("Kamu bukan anggota project ini.");
  const leaderOnly = () => { if (me.role !== "Ketua") throw new CommandError("Hanya Ketua yang bisa melakukan ini."); };
  const getTask = (id: string) => { const t = p.tasks.find((x) => x.id === id); if (!t) throw new CommandError("Tugas ini sudah tidak ada."); return t; };
  const getUnit = (outputId: string, unitId: string) => { const u = p.outputs.find((o) => o.id === outputId)?.units.find((x) => x.id === unitId); if (!u) throw new CommandError("Bagian ini sudah tidak ada."); return u; };
  const knownActor = (id: ActorId) => { if (!p.members.some((m) => m.id === id) && !findAgent(p, id)) throw new CommandError("Penanggung jawab ini tidak ada di project."); };
  const room = (list: unknown[], limit: number) => { if (list.length >= limit) throw new CommandError(`Batasnya ${limit}. Hapus yang tidak dipakai dulu.`); };

  switch (c.type) {
    case "message.send": {
      if (c.thread !== "grup" && !p.members.some((m) => m.id === c.thread)) throw new CommandError("Thread ini tidak ada.");
      const next = addMessage(p, c.thread, actor, c.text);
      const agent = mentionedAgent(p, c.text) ?? (c.thread === "grup" ? undefined : p.agents[0]);
      return agent ? startRun(next, actor, { agentId: agent.id, prompt: c.text, thread: c.thread }) : next;
    }
    case "run.start": {
      const agent = findAgent(p, c.agentId);
      const thread = c.thread ?? "grup";
      const next = c.taskId || !agent ? p : addMessage(p, thread, actor, `@${agent.handle} ${c.prompt}`);
      return startRun(next, actor, { ...c, thread });
    }
    case "run.cancel": {
      const run = p.runs.find((r) => r.id === c.runId);
      if (!run || !isActive(run)) throw new CommandError("Pekerjaan ini sudah berhenti.");
      if (run.requestedBy !== actor) leaderOnly();
      const next: Project = { ...p, runs: p.runs.map((r) => (r.id === run.id ? { ...r, state: "dibatalkan", endedAt: Date.now() } : r)) };
      return log(mapTask(next, run.taskId, { status: "todo" }), actor, `membatalkan pekerjaan ${nameOf(p, run.agentId)}`);
    }
    case "draft.approve": case "draft.reject": {
      leaderOnly();
      const { draft } = getUnit(c.outputId, c.unitId);
      if (!draft) throw new CommandError("Draf ini sudah direview.");
      const approve = c.type === "draft.approve";
      const next = mapUnit(p, c.outputId, c.unitId, (u) => approve
        ? { ...u, official: draft.content, draft: null, history: (u.official ? [...u.history, u.official] : u.history).slice(-LIMITS.history) }
        : u.official ? { ...u, draft: null } : null);
      return log(settleTask(next, draft.taskId), actor, `${approve ? "menyetujui" : "menolak draf"} ${draft.content.heading}`);
    }
    case "unit.restore": {
      leaderOnly();
      const unit = getUnit(c.outputId, c.unitId), previous = unit.history.at(-1);
      if (!previous || unit.draft) throw new CommandError("Tidak ada versi sebelumnya yang bisa dikembalikan.");
      return log(mapUnit(p, c.outputId, c.unitId, (u) => ({ ...u, official: previous, history: u.history.slice(0, -1) })), actor, `mengembalikan ${previous.heading} ke versi sebelumnya`);
    }
    case "output.add":
      room(p.outputs, LIMITS.outputs);
      return log({ ...p, outputs: [...p.outputs, { id: uid(), name: c.name, type: c.kind, units: [] }] }, actor, `membuat ${c.name}`);
    case "task.add":
      room(p.tasks, LIMITS.tasks); knownActor(c.task.owner);
      return log({ ...p, tasks: [newTask(c.task, actor), ...p.tasks] }, actor, `memberi tugas "${c.task.title}" ke ${nameOf(p, c.task.owner)}`);
    case "task.update": {
      const task = getTask(c.taskId);
      if (c.patch.owner) knownActor(c.patch.owner);
      if (c.patch.dependsOn?.includes(task.id)) throw new CommandError("Tugas tidak bisa menunggu dirinya sendiri.");
      const next = { ...task, ...c.patch };
      if (next.start && next.due && next.start > next.due) throw new CommandError("Tanggal mulai harus sebelum tenggat.");
      if (c.patch.status && c.patch.status !== "review" && task.status === "review" && p.outputs.some((o) => o.units.some((u) => u.draft?.taskId === task.id))) throw new CommandError("Tugas ini punya draf. Setujui atau tolak drafnya dulu.");
      if (c.patch.status === "selesai") next.blocked = "";
      const moved = c.patch.status && c.patch.status !== task.status;
      const updated = mapTask(p, task.id, next);
      return moved ? log(updated, actor, c.patch.status === "selesai" ? `menyelesaikan "${task.title}"` : `memindahkan "${task.title}"`) : updated;
    }
    case "task.delete": {
      const task = getTask(c.taskId);
      if (task.requestedBy !== actor) leaderOnly();
      if (p.runs.some((r) => r.taskId === task.id && isActive(r))) throw new CommandError("Batalkan dulu pekerjaan agent di tugas ini.");
      if (p.outputs.some((o) => o.units.some((u) => u.draft?.taskId === task.id))) throw new CommandError("Tugas ini punya draf. Setujui atau tolak drafnya dulu.");
      return log({ ...p, tasks: p.tasks.filter((t) => t.id !== task.id).map((t) => ({ ...t, dependsOn: t.dependsOn.filter((d) => d !== task.id) })) }, actor, `menghapus tugas "${task.title}"`);
    }
    case "task.comment": {
      const task = getTask(c.taskId);
      return mapTask(p, task.id, { comments: [...task.comments, { id: uid(), from: actor, text: c.text, at: Date.now() }].slice(-100) });
    }
    case "context.add":
      room(p.context, LIMITS.context);
      return log({ ...p, context: [...p.context, { id: uid(), name: c.name, text: c.text, addedBy: actor }] }, actor, `menambahkan konteks ${c.name}`);
    case "context.delete": {
      const item = p.context.find((x) => x.id === c.contextId);
      if (!item) throw new CommandError("Konteks ini sudah tidak ada.");
      if (item.addedBy !== actor) leaderOnly();
      return log({ ...p, context: p.context.filter((x) => x.id !== item.id) }, actor, `menghapus konteks ${item.name}`);
    }
    case "agent.add":
      room(p.agents, LIMITS.agents);
      return log({ ...p, agents: [...p.agents, { id: uid(), handle: makeHandle(p, c.name), name: c.name, role: c.role, instruction: c.instruction }] }, actor, `menambahkan agent ${c.name}`);
    case "agent.delete": {
      leaderOnly();
      const agent = findAgent(p, c.agentId);
      if (!agent) throw new CommandError("Agent ini sudah tidak ada.");
      if (p.agents[0].id === agent.id) throw new CommandError("Synapse adalah agent utama dan tidak bisa dihapus.");
      if (p.runs.some((r) => r.agentId === agent.id && isActive(r))) throw new CommandError("Agent ini sedang bekerja. Batalkan pekerjaannya dulu.");
      return log({ ...p, agents: p.agents.filter((a) => a.id !== agent.id) }, actor, `menghapus agent ${agent.name}`);
    }
  }
}
