import { z } from "zod";
import { agentRoles, hues, layouts, MAX_WEB, outputTypes, priorities, taskStatuses, taskTypes } from "./types";

const id = z.string().min(1).max(64);
const line = (max: number) => z.string().trim().min(1).max(max);
const content = z.object({ heading: line(200), body: z.string().trim().max(MAX_WEB), layout: z.enum(layouts).optional() });
/** Kosong, atau tanggal yang benar-benar ada di abad ini. */
export const isDate = (v: string) => { const at = /^20\d\d-\d\d-\d\d$/.test(v) ? new Date(`${v}T00:00Z`) : null; return !!at && !Number.isNaN(at.getTime()) && at.toISOString().startsWith(v); };
const date = z.string().refine((v) => !v || isDate(v), "Tanggalnya belum benar.");

export const taskPatch = z.object({
  title: line(120), description: z.string().max(4000), owner: id, status: z.enum(taskStatuses), priority: z.enum(priorities),
  start: date, due: date, blocked: z.string().max(200), dependsOn: z.array(id).max(20),
  type: z.enum(taskTypes), epicId: z.string().max(64), sprintId: z.string().max(64), hue: z.enum(hues),
  checklist: z.array(z.object({ id, text: line(200), done: z.boolean() })).max(50),
}).partial();
export type TaskPatch = z.infer<typeof taskPatch>;

const when = z.discriminatedUnion("event", [
  z.object({ event: z.literal("dibuat"), type: z.enum([...taskTypes, "semua"]) }),
  z.object({ event: z.literal("status"), status: z.enum(taskStatuses) }),
  z.object({ event: z.literal("tertahan") }),
]);
const then = z.discriminatedUnion("do", [
  z.object({ do: z.literal("periksa"), agentId: id }),
  z.object({ do: z.literal("tugaskan"), owner: id }),
  z.object({ do: z.literal("prioritas"), priority: z.enum(priorities) }),
  z.object({ do: z.literal("komentar"), text: line(500) }),
  z.object({ do: z.literal("sprint") }),
]);
const sprint = { name: line(60), goal: z.string().trim().max(200), start: date.min(1), end: date.min(1) };

/** Semua perubahan project lewat perintah ini, baik di server maupun di mode demo. */
export const commandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("message.send"), thread: id, text: line(4000), replyTo: id.optional() }),
  z.object({ type: z.literal("message.delete"), messageId: id }),
  z.object({ type: z.literal("channel.add"), name: line(30) }),
  z.object({ type: z.literal("channel.update"), channelId: id, name: line(30) }),
  z.object({ type: z.literal("channel.delete"), channelId: id }),
  z.object({ type: z.literal("call.join"), thread: id }),
  /** `note` dikirim ke salurannya sebagai pesan. */
  z.object({ type: z.literal("call.leave"), thread: id, note: z.string().trim().max(3900) }),
  /** Satu-satunya jalan ke agent. `fresh` membuka thread baru dengan id dari pengirim; `outputId`, `unitId`, dan `taskId` adalah benda yang sedang dibicarakan. */
  z.object({ type: z.literal("thread.send"), thread: id, fresh: z.boolean().optional(), text: line(4000), agentId: id.optional(), outputId: id.optional(), unitId: id.optional(), taskId: id.optional() }),
  z.object({ type: z.literal("thread.update"), threadId: id, title: line(80) }),
  z.object({ type: z.literal("thread.delete"), threadId: id }),
  /** Mengizinkan atau membatalkan yang menunggu izin di sebuah jawaban. */
  z.object({ type: z.literal("run.confirm"), runId: id, ok: z.boolean() }),
  z.object({ type: z.literal("run.cancel"), runId: id }),
  // `draftId` adalah draf yang dilihat orangnya, supaya draf yang baru menggantikannya tidak ikut diputuskan.
  z.object({ type: z.literal("draft.approve"), outputId: id, unitId: id, draftId: id.optional() }),
  z.object({ type: z.literal("draft.reject"), outputId: id, unitId: id, draftId: id.optional() }),
  z.object({ type: z.literal("unit.restore"), outputId: id, unitId: id }),
  // Mengedit dengan tangan. `base` menandai isi yang sedang dilihat, supaya tulisan orang lain tidak tertimpa.
  z.object({ type: z.literal("unit.save"), outputId: id, unitId: id, base: id, content }),
  z.object({ type: z.literal("unit.add"), outputId: id, /** Ditaruh sesudah bagian ini. Kosong berarti di akhir. */ after: id.optional(), content }),
  z.object({ type: z.literal("unit.move"), outputId: id, unitId: id, by: z.union([z.literal(-1), z.literal(1)]) }),
  z.object({ type: z.literal("unit.delete"), outputId: id, unitId: id }),
  z.object({ type: z.literal("output.add"), name: line(60), kind: z.enum(outputTypes) }),
  z.object({ type: z.literal("output.update"), outputId: id, name: line(60) }),
  z.object({ type: z.literal("output.delete"), outputId: id }),
  z.object({ type: z.literal("task.add"), task: taskPatch.required({ title: true, owner: true }) }),
  z.object({ type: z.literal("task.update"), taskId: id, patch: taskPatch }),
  z.object({ type: z.literal("task.delete"), taskId: id }),
  z.object({ type: z.literal("task.comment"), taskId: id, text: line(2000) }),
  z.object({ type: z.literal("sprint.add"), ...sprint }),
  z.object({ type: z.literal("sprint.update"), sprintId: id, ...sprint }),
  z.object({ type: z.literal("sprint.start"), sprintId: id }),
  /** `moveTo` adalah tujuan tugas yang belum selesai: id sprint lain, atau kosong untuk backlog. */
  z.object({ type: z.literal("sprint.complete"), sprintId: id, moveTo: z.string().max(64) }),
  z.object({ type: z.literal("sprint.delete"), sprintId: id }),
  z.object({ type: z.literal("rule.add"), when, then }),
  z.object({ type: z.literal("rule.toggle"), ruleId: id, enabled: z.boolean() }),
  z.object({ type: z.literal("rule.delete"), ruleId: id }),
  z.object({ type: z.literal("context.add"), name: line(60), text: line(40_000) }),
  z.object({ type: z.literal("context.update"), contextId: id, name: line(60), text: line(40_000) }),
  z.object({ type: z.literal("project.update"), name: line(60), goal: z.string().trim().max(200), icon: z.string().min(1).max(16), target: date.optional() }),
  z.object({ type: z.literal("member.remove"), memberId: id }),
  /** Menyerahkan peran Ketua. Pengirimnya menjadi Anggota. */
  z.object({ type: z.literal("member.lead"), memberId: id }),
  z.object({ type: z.literal("context.delete"), contextId: id }),
  z.object({ type: z.literal("agent.add"), name: line(30), role: z.enum(agentRoles), instruction: z.string().trim().max(1000) }),
  z.object({ type: z.literal("agent.delete"), agentId: id }),
]);
export type Command = z.infer<typeof commandSchema>;
