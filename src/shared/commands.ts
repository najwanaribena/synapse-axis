import { z } from "zod";
import { agentRoles, priorities, taskStatuses } from "./types";

const id = z.string().min(1).max(64);
const line = (max: number) => z.string().trim().min(1).max(max);
const date = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/);

export const taskPatch = z.object({
  title: line(120), description: z.string().max(4000), owner: id, status: z.enum(taskStatuses), priority: z.enum(priorities),
  start: date, due: date, blocked: z.string().max(200), dependsOn: z.array(id).max(20),
  checklist: z.array(z.object({ id, text: line(200), done: z.boolean() })).max(50),
}).partial();
export type TaskPatch = z.infer<typeof taskPatch>;

/** Semua perubahan project lewat perintah ini, baik di server maupun di mode demo. */
export const commandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("message.send"), thread: id, text: line(4000) }),
  z.object({ type: z.literal("run.start"), agentId: id, prompt: line(4000), thread: id.optional(), outputId: id.optional(), unitId: id.optional(), taskId: id.optional() }),
  z.object({ type: z.literal("run.cancel"), runId: id }),
  z.object({ type: z.literal("draft.approve"), outputId: id, unitId: id }),
  z.object({ type: z.literal("draft.reject"), outputId: id, unitId: id }),
  z.object({ type: z.literal("unit.restore"), outputId: id, unitId: id }),
  z.object({ type: z.literal("output.add"), name: line(60), kind: z.enum(["doc", "slides"]) }),
  z.object({ type: z.literal("task.add"), task: taskPatch.required({ title: true, owner: true }) }),
  z.object({ type: z.literal("task.update"), taskId: id, patch: taskPatch }),
  z.object({ type: z.literal("task.delete"), taskId: id }),
  z.object({ type: z.literal("task.comment"), taskId: id, text: line(2000) }),
  z.object({ type: z.literal("context.add"), name: line(60), text: line(40_000) }),
  z.object({ type: z.literal("context.delete"), contextId: id }),
  z.object({ type: z.literal("agent.add"), name: line(30), role: z.enum(agentRoles), instruction: z.string().trim().max(1000) }),
  z.object({ type: z.literal("agent.delete"), agentId: id }),
]);
export type Command = z.infer<typeof commandSchema>;
