import type { Priority, TaskStatus } from "@/shared";
import { SignalHigh, SignalLow, SignalMedium } from "lucide-react";

/** `tag` mewarnai bar timeline, `dot` menandai status di tempat lain. */
export const statusMeta: Record<TaskStatus, { label: string; tag: string; dot: string }> = {
  todo: { label: "Belum mulai", tag: "bg-tag-gray text-tag-gray-ink", dot: "border-[1.5px] border-muted-foreground" },
  jalan: { label: "Dikerjakan", tag: "bg-foreground text-background", dot: "bg-foreground" },
  review: { label: "Perlu review", tag: "bg-ai-strong text-ai-ink", dot: "bg-ai-ink" },
  selesai: { label: "Selesai", tag: "bg-tag-green text-tag-green-ink", dot: "bg-[#2c9a5b]" },
};
export const priorityMeta: Record<Priority, { label: string }> = { rendah: { label: "Rendah" }, sedang: { label: "Sedang" }, tinggi: { label: "Tinggi" } };
const bars = { rendah: SignalLow, sedang: SignalMedium, tinggi: SignalHigh };

export const StatusTag = ({ status }: { status: TaskStatus }) => <span className="inline-flex items-center gap-2 font-medium whitespace-nowrap text-foreground"><span aria-hidden className={`size-2 rounded-full ${statusMeta[status].dot}`} />{statusMeta[status].label}</span>;
export const PriorityTag = ({ priority }: { priority: Priority }) => { const Icon = bars[priority]; return <span className={`inline-flex items-center gap-1 whitespace-nowrap ${priority === "tinggi" ? "font-medium text-foreground" : ""}`}><Icon aria-hidden className="size-4" /><span className="sr-only">Prioritas </span>{priorityMeta[priority].label}</span>; };
