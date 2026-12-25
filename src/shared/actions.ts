import {
  act,
  activeSprint,
  addMessage,
  codeOf,
  CommandError,
  draftKey,
  findAgent,
  nameOf,
  uid,
} from "./apply";
import { type Command, commandSchema } from "./commands";
import { notify } from "./notices";
import type { ActorId, Output, Project, Result, Run, Sprint } from "./types";

/**
 * Yang bisa dilakukan agent lewat thread adalah perintah yang sama dengan yang dipakai tombol di layar.
 * Yang menghapus atau memutuskan sesuatu (`ask`) menunggu satu klik orang, sisanya langsung jalan.
 */
const known: Partial<Record<Command["type"], "langsung" | "ask">> = {
  "task.add": "langsung",
  "task.update": "langsung",
  "task.comment": "langsung",
  "task.delete": "ask",
  "sprint.add": "langsung",
  "sprint.update": "langsung",
  "sprint.start": "ask",
  "sprint.complete": "ask",
  "sprint.delete": "ask",
  "context.add": "langsung",
  "context.update": "langsung",
  "context.delete": "ask",
  "draft.approve": "ask",
  "draft.reject": "ask",
  "unit.restore": "ask",
  "unit.move": "langsung",
  "unit.delete": "ask",
  "output.update": "langsung",
  "output.delete": "ask",
  "channel.add": "langsung",
  "channel.update": "langsung",
  "channel.delete": "ask",
  "message.send": "langsung",
  "rule.add": "langsung",
  "rule.toggle": "langsung",
  "rule.delete": "ask",
  "agent.add": "langsung",
  "agent.delete": "ask",
  "project.update": "ask",
};
const modeOf = ({ type }: Json) =>
  typeof type === "string" && Object.hasOwn(known, type) ? known[type as Command["type"]] : undefined;
const statusText = {
  todo: "belum mulai",
  jalan: "dikerjakan",
  review: "perlu diperiksa",
  selesai: "selesai",
};

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const plain = (v: unknown) =>
  String(v ?? "")
    .trim()
    .replace(/^[#@]/, "")
    .toLowerCase();
/** Agent kadang menulis nama berkasnya, misalnya "2-keputusan-tim.md". */
const loose = (v: unknown) =>
  plain(v)
    .replace(/^(konteks|hasil)\/|\.(md|json|csv|html)$/g, "")
    .replace(/^\d+-/, "")
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();
function find<T extends { id: string }>(
  list: T[],
  what: string,
  ref: unknown,
  ...names: ((x: T) => string)[]
): T {
  const hit =
    list.find((x) => x.id === ref) ??
    (plain(ref)
      ? (list.find((x) => names.some((name) => plain(name(x)) === plain(ref))) ??
        list.find((x) => names.some((name) => loose(name(x)) === loose(ref))))
      : undefined);
  if (!hit) throw new CommandError(`${what} "${String(ref).slice(0, 60)}" tidak ada.`);
  return hit;
}
const sprintOf = (p: Project, ref: unknown) =>
  (plain(ref) === "aktif" ? p.sprints.find((s) => s.state === "aktif") : undefined) ??
  find(p.sprints, "Sprint", ref, (s) => s.name);
const outputOf = (p: Project, ref: unknown) => find(p.outputs, "Dokumen", ref, (o) => o.name);
const taskOf = (p: Project, ref: unknown) =>
  find(
    p.tasks,
    "Tugas",
    ref,
    (t) => codeOf(p, t),
    (t) => t.title,
  );
const unitName = (u: Output["units"][number]) => (u.draft?.content ?? u.official)?.heading ?? "";

/** Agent menyebut benda dengan namanya. Di sini nama itu diganti dengan id, di mana pun letaknya di dalam perintah. */
function withIds(p: Project, value: Json, output?: Output): Json {
  const within = "outputId" in value ? outputOf(p, value.outputId) : output;
  const actor = (ref: unknown) =>
    find(
      [...p.members, ...p.agents],
      "Orang atau agent",
      ref,
      (a) => a.name,
      (a) => a.name.split(" ")[0],
      (a) => findAgent(p, a.id)?.handle ?? "",
    ).id;
  const by: Record<string, (ref: unknown) => unknown> = {
    owner: actor,
    taskId: (r) => taskOf(p, r).id,
    dependsOn: (r) => (Array.isArray(r) ? r.map((x) => taskOf(p, x).id) : r),
    epicId: (r) =>
      plain(r)
        ? find(
            p.tasks.filter((t) => t.type === "epic"),
            "Kelompok",
            r,
            (t) => t.title,
            (t) => codeOf(p, t),
          ).id
        : "",
    sprintId: (r) => (plain(r) ? sprintOf(p, r).id : ""),
    moveTo: (r) => (plain(r) ? sprintOf(p, r).id : ""),
    contextId: (r) => find(p.context, "Catatan", r, (c) => c.name).id,
    outputId: () => within!.id,
    unitId: (r) => find(within?.units ?? [], "Bagian", r, unitName).id,
    agentId: (r) =>
      find(
        p.agents,
        "Agent",
        r,
        (a) => a.name,
        (a) => a.handle,
      ).id,
    channelId: (r) => find(p.channels, "Saluran", r, (c) => c.name).id,
    thread: (r) =>
      ["umum", "grup"].includes(plain(r)) ? "grup" : find(p.channels, "Saluran", r, (c) => c.name).id,
    ruleId: (r) =>
      find(
        p.rules.map((rule, i) => ({ id: rule.id, no: String(i + 1) })),
        "Aturan",
        r,
        (x) => x.no,
      ).id,
    checklist: (r) =>
      Array.isArray(r)
        ? r.map((x) => ({ id: uid(), text: isObject(x) ? x.text : x, done: isObject(x) && x.done === true }))
        : r,
  };
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => [
      key,
      Object.hasOwn(by, key) ? by[key](v) : isObject(v) ? withIds(p, v, within) : v,
    ]),
  );
}

/** Agent boleh menulis isinya langsung di samping `type`, dan cukup menyebut yang berubah. */
function complete(p: Project, asker: ActorId, raw: Json): Json {
  const { type, ...rest } = raw;
  if (type === "task.add") {
    const task: Json = { owner: asker, ...(isObject(rest.task) ? rest.task : rest) },
      sprint = activeSprint(p),
      due = String(task.due ?? "");
    // Yang jatuh tempo di masa sprint berjalan langsung masuk ke sana, karena papan menampilkan sprint itu lebih dulu.
    return {
      type,
      task:
        sprint &&
        task.type !== "epic" &&
        task.sprintId === undefined &&
        due >= sprint.start &&
        due <= sprint.end
          ? { ...task, sprintId: sprint.id }
          : task,
    };
  }
  if (type === "task.update") {
    const { taskId, patch, ...more } = rest;
    return { type, taskId, patch: isObject(patch) ? patch : more };
  }
  if (type === "context.add") return { type, name: rest.name, text: rest.text };
  if (type === "context.update") {
    const { name, text } = find(p.context, "Catatan", rest.contextId, (c) => c.name);
    return { name, text, ...raw };
  }
  if (type === "sprint.add") return { goal: "", ...raw };
  if (type === "sprint.update") {
    const { name, goal, start, end }: Sprint = sprintOf(p, rest.sprintId);
    return { name, goal, start, end, ...raw };
  }
  if (type === "sprint.complete") return { moveTo: "", ...raw };
  if (type === "project.update") return { name: p.name, goal: p.goal, icon: p.icon, ...raw };
  if (type === "agent.add") return { role: "umum", instruction: "", ...raw };
  return raw;
}

/** Mengubah tulisan agent menjadi perintah yang sah. Pesan kesalahannya dibaca agent, supaya ia bisa memperbaikinya sendiri. */
export function readAction(p: Project, asker: ActorId, raw: unknown): Command {
  if (!isObject(raw) || !modeOf(raw))
    throw new CommandError(`Perintah ${isObject(raw) ? `"${String(raw.type)}"` : "ini"} tidak dikenal.`);
  const { success, data, error } = commandSchema.safeParse(withIds(p, complete(p, asker, raw)));
  if (!success) {
    const issue = error.issues[0];
    throw new CommandError(`${String(raw.type)}: isi "${issue.path.join(".")}" belum benar.`);
  }
  if (data.type !== "draft.approve" && data.type !== "draft.reject") return data;
  const { draft } = find(outputOf(p, data.outputId).units, "Bagian", data.unitId);
  return { ...data, draftId: draft ? draftKey(draft) : undefined };
}

/** Kalimat untuk thread, dan halaman yang dibuka saat diklik. Dipanggil sebelum perintahnya jalan, jadi yang dihapus masih punya nama. */
function describe(p: Project, c: Command): Result {
  const task = (id: string) => {
    const t = taskOf(p, id);
    return `${codeOf(p, t)} "${t.title}"`;
  };
  const part = (outputId: string, unitId: string) => {
    const o = outputOf(p, outputId);
    return `"${unitName(find(o.units, "Bagian", unitId))}" di ${o.name}`;
  };
  const channel = (id: string) => `#${id === "grup" ? "umum" : find(p.channels, "Saluran", id).name}`;
  switch (c.type) {
    case "task.add":
      return {
        text:
          c.task.type === "epic"
            ? `Kelompok "${c.task.title}" dibuat`
            : `Tugas "${c.task.title}" dibuat untuk ${nameOf(p, c.task.owner)}`,
        view: "tugas",
      };
    case "task.update": {
      const { status, owner, due, priority, blocked, sprintId } = c.patch;
      const what = [
        status && statusText[status],
        owner && `untuk ${nameOf(p, owner)}`,
        due && `tenggat ${due}`,
        priority && `prioritas ${priority === "sedang" ? "biasa" : priority}`,
        blocked && "ditandai tertahan",
        sprintId && `masuk ${sprintOf(p, sprintId).name}`,
      ]
        .filter(Boolean)
        .join(", ");
      return {
        text: `${task(c.taskId)} ${what ? `menjadi ${what}` : "diubah"}`
          .replace("menjadi untuk", "sekarang untuk")
          .replace(/menjadi (masuk|ditandai|tenggat|prioritas)/, "$1"),
        taskId: c.taskId,
      };
    }
    case "task.comment":
      return { text: `Komentar ditulis di ${task(c.taskId)}`, taskId: c.taskId };
    case "task.delete":
      return { text: `Hapus tugas ${task(c.taskId)}`, taskId: c.taskId };
    case "sprint.add":
      return { text: `${c.name} direncanakan, ${c.start} sampai ${c.end}`, view: "rencana" };
    case "sprint.update":
      return { text: `${c.name} diubah`, view: "rencana" };
    case "sprint.start":
      return { text: `Mulai ${sprintOf(p, c.sprintId).name}`, view: "rencana" };
    case "sprint.complete":
      return { text: `Selesaikan ${sprintOf(p, c.sprintId).name}`, view: "rencana" };
    case "sprint.delete":
      return { text: `Hapus ${sprintOf(p, c.sprintId).name}`, view: "rencana" };
    case "context.add":
      return { text: `Catatan "${c.name}" ditambahkan`, view: "catatan" };
    case "context.update":
      return { text: `Catatan "${c.name}" diubah`, view: "catatan" };
    case "context.delete":
      return { text: `Hapus catatan "${find(p.context, "Catatan", c.contextId).name}"`, view: "catatan" };
    case "draft.approve":
      return { text: `Setujui draf ${part(c.outputId, c.unitId)}`, view: c.outputId };
    case "draft.reject":
      return { text: `Tolak draf ${part(c.outputId, c.unitId)}`, view: c.outputId };
    case "unit.restore":
      return { text: `Kembalikan versi lama ${part(c.outputId, c.unitId)}`, view: c.outputId };
    case "unit.move":
      return {
        text: `${part(c.outputId, c.unitId)} dipindah ke ${c.by < 0 ? "atas" : "bawah"}`,
        view: c.outputId,
      };
    case "unit.delete":
      return { text: `Hapus bagian ${part(c.outputId, c.unitId)}`, view: c.outputId };
    case "output.update":
      return { text: `${outputOf(p, c.outputId).name} diganti nama menjadi ${c.name}`, view: c.outputId };
    case "output.delete":
      return { text: `Hapus dokumen ${outputOf(p, c.outputId).name}`, view: "dokumen" };
    case "channel.add":
      return { text: `Saluran #${c.name} dibuat`, view: "obrolan" };
    case "channel.update":
      return { text: `Saluran ${channel(c.channelId)} menjadi #${c.name}`, view: "obrolan" };
    case "channel.delete":
      return { text: `Hapus saluran ${channel(c.channelId)} dan semua pesannya`, view: "obrolan" };
    case "message.send":
      return { text: `Pesan dikirim ke ${channel(c.thread)}`, view: "obrolan", thread: c.thread };
    case "rule.add":
      return { text: "Aturan otomatis dibuat", view: "otomatis" };
    case "rule.toggle":
      return { text: `Aturan otomatis ${c.enabled ? "dinyalakan" : "dimatikan"}`, view: "otomatis" };
    case "rule.delete":
      return { text: "Hapus satu aturan otomatis", view: "otomatis" };
    case "agent.add":
      return { text: `Agent ${c.name} ditambahkan`, view: "daftar-agent" };
    case "agent.delete":
      return { text: `Hapus agent ${nameOf(p, c.agentId)}`, view: "daftar-agent" };
    case "project.update":
      return { text: "Ubah keterangan project", view: "project" };
    default:
      return { text: "Perubahan disimpan" };
  }
}

/** Memakai hak orang yang meminta, tetapi tercatat atas nama agent. Otomasi tidak ikut jalan, supaya agent tidak memicu dirinya sendiri. */
function actFor(p: Project, asker: ActorId, agentId: ActorId, c: Command): Project {
  if (c.type === "message.send") return notify(p, addMessage(p, c.thread, agentId, c.text), agentId, c);
  const next = act(p, asker, c),
    old = new Set(p.activity.map((a) => a.id));
  return {
    ...next,
    activity: next.activity.map((a) => (old.has(a.id) ? a : { ...a, actor: agentId })),
    ...(c.type === "task.comment" && {
      tasks: next.tasks.map((t) =>
        t.id === c.taskId
          ? {
              ...t,
              comments: t.comments.map((x, i) => (i === t.comments.length - 1 ? { ...x, from: agentId } : x)),
            }
          : t,
      ),
    }),
  };
}

export const MAX_ACTIONS = 40;
/** Menjalankan daftar perintah berurutan, jadi perintah berikutnya bisa menyebut benda yang baru dibuat. Yang gagal dilewati dan dilaporkan. */
export function perform(
  p: Project,
  run: Run,
  actions: unknown[],
): { project: Project; did: Result[]; asks: NonNullable<Run["asks"]>; failed: string[] } {
  const did: Result[] = [],
    asks: NonNullable<Run["asks"]> = [],
    failed: string[] = [];
  const step = (from: Project, command: Command) => actFor(from, run.requestedBy, run.agentId, command);
  let project = p;
  for (const raw of actions.slice(0, MAX_ACTIONS)) {
    try {
      if (isObject(raw) && modeOf(raw) === "ask") {
        // Dicoba dulu di salinan bersama yang menunggu sebelumnya, supaya yang pasti ditolak langsung ketahuan.
        const later = asks.reduce((x, a) => step(x, a.command), project),
          command = readAction(later, run.requestedBy, raw),
          { text } = describe(later, command);
        step(later, command);
        asks.push({ text, command });
        continue;
      }
      const command = readAction(project, run.requestedBy, raw),
        result = describe(project, command);
      project = step(project, command);
      did.push(command.type === "task.add" ? { ...result, taskId: project.tasks[0].id } : result);
    } catch (error) {
      // Satu perintah yang bentuknya rusak tidak boleh menggagalkan seluruh pekerjaan.
      failed.push(error instanceof CommandError ? error.message : "Satu perintah bentuknya rusak.");
    }
  }
  return { project, did, asks, failed };
}
