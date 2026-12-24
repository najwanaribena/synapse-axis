import { notify } from "./notices";
import type { Command, TaskPatch } from "./commands";
import type { Activity, ActorId, Agent, Message, Output, Project, Rule, Run, Task, Unit } from "./types";

export const uid = () => crypto.randomUUID();
/** Kesalahan yang pesannya aman ditampilkan ke pengguna. */
export class CommandError extends Error {}

const LIMITS = { messages: 1000, runs: 80, activity: 100, tasks: 400, agents: 12, context: 40, outputs: 10, history: 10, sprints: 40, rules: 20, channels: 20 };

export const findAgent = (p: Project, id: ActorId) => p.agents.find((a) => a.id === id);
export const nameOf = (p: Project, id: ActorId) => p.members.find((m) => m.id === id)?.name ?? findAgent(p, id)?.name ?? "Mantan anggota";
export const currentContent = (u: Unit) => (u.draft?.content ?? u.official)!;
export const isActive = (r: Run) => r.state === "antre" || r.state === "jalan";

export const log = (p: Project, actor: ActorId, text: string): Project => {
  const entry: Activity = { id: uid(), actor, text, at: Date.now() };
  return { ...p, activity: [entry, ...p.activity].slice(0, LIMITS.activity) };
};
export const mapTask = (p: Project, id: string, change: Partial<Task>): Project =>
  ({ ...p, tasks: p.tasks.map((t) => (t.id === id ? { ...t, ...change, ...(change.status && change.status !== t.status && { doneAt: change.status === "selesai" ? Date.now() : undefined }) } : t)) });
/** Menambah tugas di urutan teratas dan memberinya nomor. */
export const addTasks = (p: Project, tasks: Task[]): Project => ({ ...p, lastNo: p.lastNo + tasks.length, tasks: [...tasks.map((t, i) => ({ ...t, no: p.lastNo + i + 1 })), ...p.tasks] });
export const codeOf = (p: Project, t: Task) => `${p.key}-${t.no}`;
/** Tugas yang dikerjakan orang atau agent, tanpa epic. */
export const workOf = (p: Project) => p.tasks.filter((t) => t.type !== "epic");
export const activeSprint = (p: Project) => p.sprints.find((s) => s.state === "aktif");
export const mapOutput = (p: Project, id: string, f: (o: Output) => Output): Project =>
  ({ ...p, outputs: p.outputs.map((o) => (o.id === id ? f(o) : o)) });
export const mapUnit = (p: Project, outputId: string, unitId: string, f: (u: Unit) => Unit | null): Project =>
  mapOutput(p, outputId, (o) => ({ ...o, units: o.units.flatMap((u) => (u.id === unitId ? f(u) ?? [] : u)) }));
export const addMessage = (p: Project, thread: string, from: ActorId, text: string, extra: Pick<Message, "runId" | "replyTo" | "event"> = {}): Project =>
  trimMessages({ ...p, messages: [...p.messages, { id: uid(), thread, from, text, at: Date.now(), ...extra }] });
/** Yang paling lama dibuang bersama balasannya, supaya tidak ada balasan tanpa pesan asal. */
function trimMessages(p: Project): Project {
  if (p.messages.length <= LIMITS.messages) return p;
  const gone = new Set(p.messages.slice(0, -LIMITS.messages).map((m) => m.id));
  return { ...p, messages: p.messages.filter((m) => !gone.has(m.id) && !gone.has(m.replyTo ?? "")) };
}
/** Riwayat pekerjaan yang lama dibuang, tetapi jawabannya dipindahkan ke pesannya supaya obrolan tidak menjadi kosong. */
function trimRuns(p: Project): Project {
  if (p.runs.length <= LIMITS.runs) return p;
  const gone = new Map(p.runs.slice(0, -LIMITS.runs).map((r) => [r.id, r.state === "dibatalkan" ? "Pekerjaan ini dibatalkan." : r.reply || "Selesai."]));
  return { ...p, runs: p.runs.slice(-LIMITS.runs), messages: p.messages.map((m) => { const text = m.runId && gone.get(m.runId); return text ? { ...m, text, runId: undefined } : m; }) };
}
export const removeTask = (p: Project, id: string): Project => ({ ...p, tasks: p.tasks.filter((t) => t.id !== id).map((t) => ({ ...t, epicId: t.epicId === id ? "" : t.epicId, dependsOn: t.dependsOn.filter((d) => d !== id) })) });
/** Tugas yang dibuat otomatis untuk satu permintaan, dan belum diisi apa pun oleh tim. */
export const isScratch = (p: Project, run: Run) => { const task = p.tasks.find((t) => t.id === run.taskId); return run.ownTask && !!task && !task.comments.length && !task.checklist.length; };
/** Permintaan yang batal atau gagal tidak meninggalkan tugas di papan, kecuali tugasnya memang sudah ada. */
export const releaseTask = (p: Project, run: Run): Project => (isScratch(p, run) ? removeTask(p, run.taskId) : mapTask(p, run.taskId, { status: "todo" }));

export function newTask(values: TaskPatch & { title: string; owner: ActorId }, requestedBy: ActorId): Task {
  return { id: uid(), no: 0, type: "task", epicId: "", sprintId: "", description: "", status: "todo", priority: "sedang", start: "", due: "", blocked: "", dependsOn: [], checklist: [], comments: [], requestedBy, ...values };
}

/** Tugas dan pesannya tetap ada, atas nama "Mantan anggota". */
export const dropMember = (p: Project, id: ActorId): Project => ({
  ...p, members: p.members.filter((m) => m.id !== id), messages: p.messages.filter((m) => m.thread !== id),
  calls: p.calls.map((c) => ({ ...c, people: c.people.filter((x) => x !== id) })).filter((c) => c.people.length),
});
/** Saluran bawaan untuk bertanya ke agent bersama-sama. */
export const askChannel = (agent: Agent | undefined, createdBy: ActorId) => (agent ? [{ id: "tanya", name: `tanya-${agent.handle}`, createdBy, agentId: agent.id }] : []);

/** Nama saluran selalu huruf kecil tanpa spasi, seperti #hari-lomba. */
export const channelName = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const isChannel = (p: Project, thread: string) => thread === "grup" || p.channels.some((c) => c.id === thread);

/** Status tugas mengikuti drafnya: masih "review" selama ada bagian yang menunggu persetujuan. */
export function settleTask(p: Project, taskId: string): Project {
  const waiting = p.outputs.some((o) => o.units.some((u) => u.draft?.taskId === taskId));
  return mapTask(p, taskId, { status: waiting ? "review" : "selesai" });
}

/** "Buat website dari proposal" menuju halaman web, bukan proposalnya: yang menentukan adalah benda yang diminta dibuat. */
const wantedKind = (text: string): Output["type"] | undefined => {
  const thing = text.match(/\b(?:buat|bikin|susun|rancang|desain|tulis|siap)\w*\s+(?:\S+\s+){0,3}?(slides?|presentasi|website|web|situs|landing|dokumen|proposal|laporan)\b/)?.[1];
  return !thing ? undefined : /^(slide|presentasi)/.test(thing) ? "slides" : /^(web|situs|landing)/.test(thing) ? "web" : "doc";
};

function pickOutput(p: Project, agent: Agent, text: string): string | undefined {
  if (agent.role === "reviewer") return undefined;
  const lower = text.toLowerCase(), wanted = wantedKind(lower);
  if (wanted === "web" || (wanted === "slides" && p.outputs.some((o) => o.type === "slides"))) return (p.outputs.find((o) => o.type === wanted && lower.includes(o.name.toLowerCase())) ?? p.outputs.find((o) => o.type === wanted))?.id;
  const named = p.outputs.find((o) => lower.includes(o.name.toLowerCase()));
  if (named) return named.id;
  const web = p.outputs.find((o) => o.type === "web");
  if (web && /\b(website|web|situs|landing)(nya)?\b/.test(lower)) return web.id;
  const wantsSlides = agent.role === "desainer" || (agent.role === "umum" && /\bslides?\b|presentasi/.test(lower));
  return (p.outputs.find((o) => o.type === (wantsSlides ? "slides" : "doc")) ?? p.outputs[0])?.id;
}

function startRun(p: Project, actor: ActorId, c: { agentId: ActorId; prompt: string; thread?: string; outputId?: string; unitId?: string; taskId?: string; aboutTaskId?: string; replyTo?: string }): Project {
  const agent = findAgent(p, c.agentId);
  if (!agent) throw new CommandError("Agent ini sudah tidak ada.");
  // Project baru belum punya halaman web, jadi wadahnya dibuat saat pertama kali diminta.
  if (!c.outputId && !c.taskId && agent.role !== "reviewer" && wantedKind(c.prompt.toLowerCase()) === "web" && !p.outputs.some((o) => o.type === "web")) {
    if (p.outputs.length >= LIMITS.outputs) throw new CommandError("Dokumennya sudah terlalu banyak untuk menambah halaman web.");
    p = { ...p, outputs: [...p.outputs, { id: uid(), name: "Halaman web", type: "web", units: [] }] };
  }
  if (p.runs.filter(isActive).length >= 10) throw new CommandError("Antrean agent penuh. Tunggu sampai salah satu selesai.");
  if (c.outputId && !p.outputs.some((o) => o.id === c.outputId)) throw new CommandError("Hasil ini sudah tidak ada.");
  const existing = c.taskId ? p.tasks.find((t) => t.id === c.taskId) : undefined;
  if (c.taskId && !existing) throw new CommandError("Tugas ini sudah tidak ada.");
  if (existing && p.runs.some((r) => r.taskId === existing.id && isActive(r))) throw new CommandError("Tugas ini sedang dikerjakan.");
  const outputId = c.outputId ?? existing?.outputId ?? pickOutput(p, agent, `${existing?.title ?? ""} ${c.prompt}`);
  const firstLine = c.prompt.replace(/@\S+\s*/g, "").trim().split("\n")[0].slice(0, 100) || "Permintaan baru";
  const title = firstLine[0].toUpperCase() + firstLine.slice(1);
  const task = existing ?? { ...newTask({ title, owner: agent.id }, actor), outputId, unitId: c.unitId, status: "jalan" as const };
  const run: Run = { id: uid(), agentId: agent.id, taskId: task.id, requestedBy: actor, thread: c.thread ?? "grup", prompt: c.prompt, outputId, unitId: c.unitId, aboutTaskId: c.aboutTaskId, replyTo: c.replyTo, ownTask: !existing, state: "antre", steps: [], reply: "", createdAt: Date.now() };
  const listed = existing ? mapTask(p, task.id, { owner: agent.id, status: "jalan", outputId }) : addTasks(p, [task]);
  const next = trimRuns({ ...listed, runs: [...p.runs, run] });
  return addMessage(next, run.thread, agent.id, "", { runId: run.id, replyTo: c.replyTo });
}

export function mentionedAgent(p: Project, text: string): Agent | undefined {
  const handles = [...text.matchAll(/(?<![\w.])@([\w-]+)/g)].map((m) => m[1].toLowerCase());
  return p.agents.find((a) => handles.includes(a.handle));
}

export function makeHandle(p: Project, name: string): string {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "agent";
  let handle = base;
  for (let n = 2; p.agents.some((a) => a.handle === handle); n++) handle = `${base}-${n}`;
  return handle;
}

/** Kode dari nama project: "Hackathon Nusantara" menjadi HACK. */
export const makeKey = (name: string) => (name.normalize("NFKD").toUpperCase().match(/[A-Z]+/)?.[0] ?? "SYN").slice(0, 4).padEnd(2, "X");

/** Project yang disimpan sebelum ada epic, sprint, dan otomasi dilengkapi saat dibuka. */
export function upgrade(p: Project): Project {
  if (p.key) return p.notices && p.channels ? p : { ...p, notices: p.notices ?? [], channels: p.channels ?? askChannel(p.agents[0], p.members[0].id), calls: p.calls ?? [] };
  const total = p.tasks.length;
  return { ...p, key: makeKey(p.name), lastNo: total, sprints: [], rules: [], notices: [], channels: askChannel(p.agents[0], p.members[0].id), calls: [], tasks: p.tasks.map((t, i) => ({ ...t, no: total - i, type: "task" as const, epicId: "", sprintId: "" })) };
}

function matches(rule: Rule, before: Task | undefined, now: Task): boolean {
  const { when } = rule;
  if (when.event === "dibuat") return !before && (when.type === "semua" ? now.type !== "epic" : now.type === when.type);
  if (when.event === "status") return !!before && before.status !== now.status && now.status === when.status;
  return !!now.blocked && !before?.blocked;
}

/** Menjalankan otomasi untuk tugas yang baru saja diubah orang. Akibatnya tidak memicu otomasi lain, jadi aturan tidak bisa berputar. */
function automate(before: Project, after: Project, actor: ActorId, taskId: string): Project {
  const old = before.tasks.find((t) => t.id === taskId);
  let p = after;
  for (const rule of after.rules) {
    const task = p.tasks.find((t) => t.id === taskId);
    if (!task || !rule.enabled || !matches(rule, old, task)) continue;
    const { then } = rule;
    try {
      if (then.do === "periksa") p = startRun(p, actor, { agentId: then.agentId, prompt: `Periksa ${codeOf(p, task)}: ${task.title}`, aboutTaskId: task.id });
      else if (then.do === "tugaskan") { if (!p.members.some((m) => m.id === then.owner) && !findAgent(p, then.owner)) continue; p = mapTask(p, task.id, { owner: then.owner }); }
      else if (then.do === "prioritas") p = mapTask(p, task.id, { priority: then.priority });
      else if (then.do === "komentar") p = mapTask(p, task.id, { comments: [...task.comments, { id: uid(), from: p.agents[0].id, text: then.text, at: Date.now() }] });
      else { const sprint = activeSprint(p); if (!sprint || task.type === "epic") continue; p = mapTask(p, task.id, { sprintId: sprint.id }); }
    } catch { continue; } // misalnya antrean agent penuh: perubahan aslinya tetap jadi
    p = log({ ...p, rules: p.rules.map((r) => (r.id === rule.id ? { ...r, count: r.count + 1, lastAt: Date.now() } : r)) }, p.agents[0].id, `menjalankan otomasi untuk ${codeOf(p, task)}`);
  }
  return p;
}

export function apply(p: Project, actor: ActorId, c: Command): Project {
  const next = change(p, actor, c);
  const taskId = c.type === "task.add" ? next.tasks[0].id : c.type === "task.update" ? c.taskId : "";
  return notify(p, taskId ? automate(p, next, actor, taskId) : next, actor, c);
}

function change(p: Project, actor: ActorId, c: Command): Project {
  const me = p.members.find((m) => m.id === actor);
  if (!me) throw new CommandError("Kamu bukan anggota project ini.");
  const leaderOnly = () => { if (me.role !== "Ketua") throw new CommandError("Hanya Ketua yang bisa melakukan ini."); };
  const getTask = (id: string) => { const t = p.tasks.find((x) => x.id === id); if (!t) throw new CommandError("Tugas ini sudah tidak ada."); return t; };
  const getUnit = (outputId: string, unitId: string) => { const u = p.outputs.find((o) => o.id === outputId)?.units.find((x) => x.id === unitId); if (!u) throw new CommandError("Bagian ini sudah tidak ada."); return u; };
  const knownActor = (id: ActorId) => { if (!p.members.some((m) => m.id === id) && !findAgent(p, id)) throw new CommandError("Penanggung jawab ini tidak ada di project."); };
  const getSprint = (id: string) => { const s = p.sprints.find((x) => x.id === id); if (!s) throw new CommandError("Sprint ini sudah tidak ada."); return s; };
  const checkPlace = (t: Task) => {
    if (t.epicId && !p.tasks.some((x) => x.id === t.epicId && x.type === "epic")) throw new CommandError("Kelompok ini sudah tidak ada.");
    if (t.type === "epic" && (t.epicId || t.sprintId)) throw new CommandError("Kelompok tidak bisa dimasukkan ke sprint atau kelompok lain.");
    if (t.sprintId && getSprint(t.sprintId).state === "selesai" && p.tasks.find((x) => x.id === t.id)?.sprintId !== t.sprintId) throw new CommandError("Sprint ini sudah selesai.");
  };
  const checkSpan = (t: Task) => { if (t.start && t.due && t.start > t.due) throw new CommandError("Tanggal mulai harus sebelum tenggat."); };
  /** Tugas yang saling menunggu tidak akan pernah bisa dimulai. */
  const checkWaits = (t: Task) => {
    if (t.dependsOn.includes(t.id)) throw new CommandError("Tugas tidak bisa menunggu dirinya sendiri.");
    const seen = new Set<string>(), queue = [...t.dependsOn];
    for (let id = queue.pop(); id; id = queue.pop()) {
      if (id === t.id) throw new CommandError("Tugas itu juga menunggu tugas ini, jadi keduanya tidak bisa saling menunggu.");
      if (!seen.has(id)) { seen.add(id); queue.push(...(p.tasks.find((x) => x.id === id)?.dependsOn ?? [])); }
    }
  };
  const checkDates = (start: string, end: string) => { if (start > end) throw new CommandError("Tanggal mulai harus sebelum tanggal selesai."); };
  const room = (list: unknown[], limit: number) => { if (list.length >= limit) throw new CommandError(`Batasnya ${limit}. Hapus yang tidak dipakai dulu.`); };

  switch (c.type) {
    case "message.send": {
      const channel = isChannel(p, c.thread);
      if (!channel && !p.members.some((m) => m.id === c.thread)) throw new CommandError("Obrolan ini sudah tidak ada.");
      const root = c.replyTo ? p.messages.find((m) => m.id === c.replyTo && m.thread === c.thread && !m.replyTo) : undefined;
      if (c.replyTo && !root) throw new CommandError("Pesan yang kamu balas sudah tidak ada.");
      const next = addMessage(p, c.thread, actor, c.text, { replyTo: c.replyTo });
      // Membalas pesan agent berarti bicara dengannya, jadi namanya tidak perlu disebut.
      const host = findAgent(p, p.channels.find((x) => x.id === c.thread)?.agentId ?? "");
      const agent = mentionedAgent(p, c.text) ?? host ?? (channel ? root && findAgent(p, root.from) : p.agents[0]);
      return agent ? startRun(next, actor, { agentId: agent.id, prompt: c.text, thread: c.thread, replyTo: c.replyTo }) : next;
    }
    case "message.delete": {
      const message = p.messages.find((m) => m.id === c.messageId);
      if (!message) throw new CommandError("Pesan ini sudah tidak ada.");
      if (message.from !== actor) leaderOnly();
      return { ...p, messages: p.messages.filter((m) => m.id !== message.id && m.replyTo !== message.id) };
    }
    case "channel.add": case "channel.update": {
      const name = channelName(c.name), current = c.type === "channel.update" ? p.channels.find((x) => x.id === c.channelId) : undefined;
      if (c.type === "channel.update" && !current) throw new CommandError("Saluran ini sudah tidak ada.");
      if (current && current.createdBy !== actor) leaderOnly();
      if (name.length < 2) throw new CommandError("Nama saluran minimal 2 huruf atau angka.");
      if (name === "umum" || p.channels.some((x) => x.name === name && x !== current)) throw new CommandError(`Saluran #${name} sudah ada.`);
      if (c.agentId && !findAgent(p, c.agentId)) throw new CommandError("Agent ini sudah tidak ada.");
      const agentId = c.agentId;
      if (current) return { ...p, channels: p.channels.map((x) => (x === current ? { ...x, name, agentId } : x)) };
      room(p.channels, LIMITS.channels);
      return log({ ...p, channels: [...p.channels, { id: uid(), name, createdBy: actor, agentId }] }, actor, `membuat saluran #${name}`);
    }
    case "channel.delete": {
      const channel = p.channels.find((x) => x.id === c.channelId);
      if (!channel) throw new CommandError("Saluran ini sudah tidak ada.");
      if (channel.createdBy !== actor) leaderOnly();
      const keep = (x: { thread: string }) => x.thread !== channel.id;
      return log({ ...p, channels: p.channels.filter((x) => x !== channel), messages: p.messages.filter(keep), calls: p.calls.filter(keep) }, actor, `menghapus saluran #${channel.name}`);
    }
    case "call.join": {
      if (!isChannel(p, c.thread)) throw new CommandError("Call hanya bisa dibuka di saluran.");
      // Satu orang hanya bisa berada di satu call.
      const others = p.calls.map((h) => ({ ...h, people: h.people.filter((id) => id !== actor) })).filter((h) => h.people.length);
      const running = others.find((h) => h.thread === c.thread);
      return { ...p, calls: running ? others.map((h) => (h === running ? { ...h, people: [...h.people, actor] } : h)) : [...others, { thread: c.thread, people: [actor], startedAt: Date.now() }] };
    }
    case "call.leave": {
      const call = p.calls.find((h) => h.thread === c.thread && h.people.includes(actor));
      if (!call) return p;
      const people = call.people.filter((id) => id !== actor);
      let next: Project = { ...p, calls: p.calls.flatMap((h) => (h !== call ? h : people.length ? { ...h, people } : [])) };
      if (!people.length) next = addMessage(next, c.thread, actor, `Call selesai, ${Math.max(1, Math.round((Date.now() - call.startedAt) / 60_000))} menit`, { event: true });
      return c.note ? addMessage(next, c.thread, actor, `Catatan call:\n${c.note}`) : next;
    }
    case "run.start": {
      const agent = findAgent(p, c.agentId);
      const thread = c.thread ?? "grup";
      if (!isChannel(p, thread) && !p.members.some((m) => m.id === thread)) throw new CommandError("Obrolan ini sudah tidak ada.");
      const next = c.taskId || !agent ? p : addMessage(p, thread, actor, `@${agent.handle} ${c.prompt}`);
      return startRun(next, actor, { ...c, thread });
    }
    case "run.cancel": {
      const run = p.runs.find((r) => r.id === c.runId);
      if (!run || !isActive(run)) throw new CommandError("Pekerjaan ini sudah berhenti.");
      if (run.requestedBy !== actor) leaderOnly();
      const next: Project = { ...p, runs: p.runs.map((r) => (r.id === run.id ? { ...r, state: "dibatalkan", endedAt: Date.now() } : r)) };
      return log(releaseTask(next, run), actor, `membatalkan pekerjaan ${nameOf(p, run.agentId)}`);
    }
    case "draft.approve": case "draft.reject": {
      leaderOnly();
      const { draft } = getUnit(c.outputId, c.unitId);
      if (!draft) throw new CommandError("Draf ini sudah direview.");
      const approve = c.type === "draft.approve";
      const next = mapUnit(p, c.outputId, c.unitId, (u) => approve
        ? { ...u, official: draft.content, draft: null, history: (u.official ? [...u.history, u.official] : u.history).slice(-(p.outputs.find((o) => o.id === c.outputId)?.type === "web" ? 3 : LIMITS.history)) }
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
      { const task = { ...newTask(c.task, actor), ...(c.task.status === "selesai" && { doneAt: Date.now() }) }; checkPlace(task); checkWaits(task); checkSpan(task); return log(addTasks(p, [task]), actor, task.type === "epic" ? `membuat kelompok "${task.title}"` : `memberi tugas "${task.title}" ke ${nameOf(p, task.owner)}`); }
    case "task.update": {
      const task = getTask(c.taskId);
      if (c.patch.owner) knownActor(c.patch.owner);
      const next = { ...task, ...c.patch };
      if (c.patch.type && c.patch.type !== task.type && task.type === "epic" && p.tasks.some((t) => t.epicId === task.id)) throw new CommandError("Kelompok ini masih berisi tugas. Pindahkan tugasnya dulu.");
      if (next.type === "epic") { next.epicId = ""; next.sprintId = ""; }
      checkPlace(next);
      checkSpan(next);
      if (c.patch.dependsOn) checkWaits(next);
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
      return log(removeTask(p, task.id), actor, `menghapus tugas "${task.title}"`);
    }
    case "task.comment": {
      const task = getTask(c.taskId);
      return mapTask(p, task.id, { comments: [...task.comments, { id: uid(), from: actor, text: c.text, at: Date.now() }].slice(-100) });
    }
    case "sprint.add":
      room(p.sprints, LIMITS.sprints); checkDates(c.start, c.end);
      return log({ ...p, sprints: [...p.sprints, { id: uid(), name: c.name, goal: c.goal, start: c.start, end: c.end, state: "rencana", committed: 0, completed: 0 }] }, actor, `merencanakan ${c.name}`);
    case "sprint.update": {
      const s = getSprint(c.sprintId); checkDates(c.start, c.end);
      if (s.state === "selesai") throw new CommandError("Sprint yang sudah selesai tidak bisa diubah.");
      return { ...p, sprints: p.sprints.map((x) => (x.id === s.id ? { ...x, name: c.name, goal: c.goal, start: c.start, end: c.end } : x)) };
    }
    case "sprint.start": {
      leaderOnly();
      const s = getSprint(c.sprintId), inside = p.tasks.filter((t) => t.sprintId === s.id);
      if (s.state !== "rencana") throw new CommandError("Sprint ini sudah pernah dimulai.");
      if (activeSprint(p)) throw new CommandError(`Selesaikan ${activeSprint(p)!.name} dulu.`);
      if (inside.length === 0) throw new CommandError("Isi sprint ini dengan tugas dulu.");
      return log({ ...p, sprints: p.sprints.map((x) => (x.id === s.id ? { ...x, state: "aktif", committed: inside.length } : x)) }, actor, `memulai ${s.name}`);
    }
    case "sprint.complete": {
      leaderOnly();
      const s = getSprint(c.sprintId);
      if (s.state !== "aktif") throw new CommandError("Sprint ini tidak sedang berjalan.");
      if (c.moveTo && getSprint(c.moveTo).state !== "rencana") throw new CommandError("Pilih sprint yang belum dimulai.");
      const completed = p.tasks.filter((t) => t.sprintId === s.id && t.status === "selesai").length;
      return log({ ...p, sprints: p.sprints.map((x) => (x.id === s.id ? { ...x, state: "selesai", completed } : x)), tasks: p.tasks.map((t) => (t.sprintId === s.id && t.status !== "selesai" ? { ...t, sprintId: c.moveTo } : t)) }, actor, `menyelesaikan ${s.name}`);
    }
    case "sprint.delete": {
      leaderOnly();
      const s = getSprint(c.sprintId);
      if (s.state !== "rencana") throw new CommandError("Hanya sprint yang belum dimulai yang bisa dihapus.");
      return log({ ...p, sprints: p.sprints.filter((x) => x.id !== s.id), tasks: p.tasks.map((t) => (t.sprintId === s.id ? { ...t, sprintId: "" } : t)) }, actor, `menghapus ${s.name}`);
    }
    case "rule.add":
      room(p.rules, LIMITS.rules);
      if (c.then.do === "periksa" && !findAgent(p, c.then.agentId)) throw new CommandError("Agent ini sudah tidak ada.");
      if (c.then.do === "tugaskan") knownActor(c.then.owner);
      return log({ ...p, rules: [...p.rules, { id: uid(), enabled: true, when: c.when, then: c.then, count: 0 }] }, actor, "menambahkan otomasi");
    case "rule.toggle":
      return { ...p, rules: p.rules.map((r) => (r.id === c.ruleId ? { ...r, enabled: c.enabled } : r)) };
    case "rule.delete":
      return log({ ...p, rules: p.rules.filter((r) => r.id !== c.ruleId) }, actor, "menghapus otomasi");
    case "context.add":
      room(p.context, LIMITS.context);
      return log({ ...p, context: [...p.context, { id: uid(), name: c.name, text: c.text, addedBy: actor }] }, actor, `menambahkan catatan ${c.name}`);
    case "context.update": {
      if (!p.context.some((x) => x.id === c.contextId)) throw new CommandError("Catatan ini sudah tidak ada.");
      return log({ ...p, context: p.context.map((x) => (x.id === c.contextId ? { ...x, name: c.name, text: c.text } : x)) }, actor, `mengubah catatan ${c.name}`);
    }
    case "project.update":
      leaderOnly();
      return log({ ...p, name: c.name, goal: c.goal, icon: c.icon, target: c.target ?? p.target }, actor, "mengubah keterangan project");
    case "member.remove": case "member.lead": {
      leaderOnly();
      const member = p.members.find((m) => m.id === c.memberId);
      if (!member) throw new CommandError("Anggota ini sudah tidak ada.");
      if (member.id === actor) throw new CommandError("Serahkan peran Ketua ke anggota lain dulu.");
      if (c.type === "member.lead") return log({ ...p, members: p.members.map((m) => (m.id === actor ? { ...m, role: "Anggota" } : m === member ? { ...m, role: "Ketua" } : m)) }, actor, `menyerahkan peran Ketua ke ${member.name}`);
      return dropMember(log(p, actor, `mengeluarkan ${member.name}`), member.id);
    }
    case "context.delete": {
      const item = p.context.find((x) => x.id === c.contextId);
      if (!item) throw new CommandError("Catatan ini sudah tidak ada.");
      if (item.addedBy !== actor) leaderOnly();
      return log({ ...p, context: p.context.filter((x) => x.id !== item.id) }, actor, `menghapus catatan ${item.name}`);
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
