import type { Hue, Priority, Project, Task, TaskStatus, TaskType } from "@/shared";
import { Bug, ChevronsUp, CircleCheck, Sparkles } from "lucide-react";

export const statusMeta: Record<TaskStatus, { label: string; dot: string }> = {
  todo: { label: "Belum mulai", dot: "border-2 border-[#8b90a3]" },
  jalan: { label: "Dikerjakan", dot: "bg-[#3f5dff]" },
  review: { label: "Perlu diperiksa", dot: "bg-[#ee9a16]" },
  selesai: { label: "Selesai", dot: "bg-[#17a567]" },
};
export const priorityMeta: Record<Priority, { label: string }> = {
  rendah: { label: "Rendah" },
  sedang: { label: "Biasa" },
  tinggi: { label: "Penting" },
};
export const typeMeta: Record<Exclude<TaskType, "epic">, { label: string }> = {
  task: { label: "Tugas" },
  story: { label: "Fitur" },
  bug: { label: "Masalah" },
};
export const hueNames: Record<Hue, string> = {
  biru: "Biru",
  hijau: "Hijau",
  kuning: "Kuning",
  ungu: "Ungu",
  pink: "Pink",
};

export const StatusDot = ({ status }: { status: TaskStatus }) => (
  <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${statusMeta[status].dot}`} />
);
export const StatusTag = ({ status }: { status: TaskStatus }) => (
  <span className="inline-flex items-center gap-2 font-medium whitespace-nowrap text-foreground">
    <StatusDot status={status} />
    {statusMeta[status].label}
  </span>
);
export const HighMark = () => (
  <span className="inline-flex items-center gap-0.5 font-medium whitespace-nowrap text-foreground">
    <ChevronsUp aria-hidden className="size-3.5 text-[#e5484d]" />
    Penting
  </span>
);

/** Hanya fitur dan masalah yang diberi tanda, supaya tugas biasa tetap polos. */
export function TypeMark({ type }: { type: TaskType }) {
  if (type === "bug")
    return (
      <span className="inline-flex items-center gap-1 font-medium whitespace-nowrap text-destructive">
        <Bug aria-hidden className="size-3.5" />
        Masalah
      </span>
    );
  if (type === "story")
    return (
      <span className="inline-flex items-center gap-1 font-medium whitespace-nowrap text-foreground">
        <Sparkles aria-hidden className="size-3.5 text-ai-ink" />
        Fitur
      </span>
    );
  return null;
}
export const hueOf = (p: Project, epicId: string) =>
  `hue-${p.tasks.find((t) => t.id === epicId)?.hue ?? "abu"}`;
export function GroupTag({ project, task }: { project: Project; task: Task }) {
  const group = project.tasks.find((t) => t.id === task.epicId);
  return group ? (
    <span
      className={`hue-fill inline-block max-w-full truncate rounded-full px-2 py-0.5 text-xs font-medium text-foreground hue-${group.hue ?? "abu"}`}
    >
      {group.title}
    </span>
  ) : null;
}
export const DoneIcon = () => <CircleCheck aria-hidden className="size-4 text-[#17a567]" />;
export const groupsOf = (p: Project) =>
  p.tasks.filter((t) => t.type === "epic").sort((a, b) => (a.start || "9").localeCompare(b.start || "9"));
/** Pembagian tugas menurut keadaannya, untuk grafik cincin. */
export const statusSlices = (tasks: { status: TaskStatus }[]) =>
  (
    [
      ["selesai", "c-hijau"],
      ["review", "c-kuning"],
      ["jalan", "c-biru"],
      ["todo", "c-abu"],
    ] as const
  ).map(([id, color]) => ({
    id,
    label: statusMeta[id].label,
    color,
    value: tasks.filter((t) => t.status === id).length,
  }));
