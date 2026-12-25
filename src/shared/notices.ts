import { uid } from "./apply";
import type { Command } from "./commands";
import type { ActorId, Notice, Project } from "./types";

const LIMIT = 150;

/** Membandingkan project sebelum dan sesudah perubahan, lalu memberi tahu orang yang berkepentingan. Pelakunya sendiri tidak diberi tahu, begitu juga `asker` untuk tugas yang baru saja ia minta dari agent. */
export function notify(
  before: Project,
  after: Project,
  actor: ActorId,
  command?: Command,
  asker?: ActorId,
): Project {
  const found = new Map<string, Notice>();
  const people = new Set(after.members.map((m) => m.id)),
    leader = after.members.find((m) => m.role === "Ketua")?.id ?? "";
  const tell = (
    to: (ActorId | undefined)[],
    from: ActorId,
    text: string,
    link: Pick<Notice, "kind" | "taskId" | "view" | "thread" | "root">,
  ) => {
    for (const id of new Set(to))
      if (id && id !== from && people.has(id))
        found.set(`${id} ${text}`, { id: uid(), to: id, from, text, at: Date.now(), ...link });
  };
  const old = new Map(before.tasks.map((t) => [t.id, t]));
  for (const t of after.tasks) {
    const was = old.get(t.id);
    if (was === t || t.type === "epic") continue;
    if (t.owner !== was?.owner && t.owner !== asker)
      tell([t.owner], actor, `memberimu tugas "${t.title}"`, { kind: "tugas", taskId: t.id });
    if (t.blocked && !was?.blocked)
      tell([leader], actor, `menandai "${t.title}" tertahan`, { kind: "tugas", taskId: t.id });
    if (was)
      for (const c of t.comments.filter((c) => !was.comments.some((x) => x.id === c.id)))
        tell([t.owner, t.requestedBy], c.from, `mengomentari "${t.title}"`, {
          kind: "komentar",
          taskId: t.id,
        });
  }
  for (const o of after.outputs) {
    const units = before.outputs.find((x) => x.id === o.id)?.units,
      drafts = o.units.flatMap(({ id, draft }) =>
        draft && draft !== units?.find((x) => x.id === id)?.draft ? [draft] : [],
      ),
      [first] = drafts;
    if (first)
      tell(
        [leader, first.requestedBy],
        first.agentId,
        drafts.length > 1
          ? `mengirim ${drafts.length} bagian draf di ${o.name}`
          : `mengirim draf "${first.content.heading}"`,
        { kind: "draf", taskId: first.taskId, view: o.id },
      );
  }
  if (command?.type === "draft.approve" || command?.type === "draft.reject") {
    const draft = before.outputs
      .find((o) => o.id === command.outputId)
      ?.units.find((u) => u.id === command.unitId)?.draft;
    if (draft)
      tell(
        [draft.requestedBy],
        actor,
        `${command.type === "draft.approve" ? "menyetujui" : "menolak"} draf "${draft.content.heading}"`,
        { kind: "draf", view: command.outputId },
      );
  }
  if (command?.type === "message.send" || command?.type === "thread.send") {
    const words = new Set(command.text.toLowerCase().match(/@[\p{L}\d]+/gu));
    const mentioned = after.members
      .filter((m) => words.has(`@${m.name.split(" ")[0].toLowerCase()}`))
      .map((m) => m.id);
    const { thread } = command,
      root = command.type === "message.send" ? command.replyTo : undefined,
      link = {
        kind: "obrolan" as const,
        view: command.type === "message.send" ? "obrolan" : "agent",
        thread,
        root,
      },
      short = command.text.slice(0, 80);
    tell(
      mentioned,
      actor,
      `menyebutmu di ${command.type === "message.send" ? "obrolan" : "thread"}: ${short}`,
      link,
    );
    if (root)
      tell(
        before.messages
          .filter((m) => m.id === root || m.replyTo === root)
          .map((m) => m.from)
          .filter((id) => !mentioned.includes(id)),
        actor,
        `membalas di obrolan: ${short}`,
        link,
      );
  }
  if (command?.type === "call.join" && !before.calls.some((h) => h.thread === command.thread)) {
    tell(
      [...people],
      actor,
      `masuk ke room #${after.channels.find((c) => c.id === command.thread)?.name ?? "umum"}`,
      { kind: "obrolan", view: "obrolan", thread: command.thread },
    );
  }
  if (command?.type === "sprint.start" || command?.type === "sprint.complete") {
    const name = after.sprints.find((s) => s.id === command.sprintId)?.name;
    tell([...people], actor, `${command.type === "sprint.start" ? "memulai" : "menyelesaikan"} ${name}`, {
      kind: "sprint",
      view: "rencana",
    });
  }
  return found.size ? { ...after, notices: [...found.values(), ...after.notices].slice(0, LIMIT) } : after;
}
