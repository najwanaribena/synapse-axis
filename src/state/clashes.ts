import { nameOf, type Project, type Task, workOf } from "@/shared";
import { daysBetween } from "@/lib/dates";

/** Berapa hari yang sama-sama terpakai. Berurutan dengan satu hari yang bersinggungan masih wajar. */
const MIN_SHARED = 2;

export interface Clash {
  id: string;
  tasks: Task[];
  text: string;
}

/** Jadwal yang perlu diatur ulang: tugas yang mulai sebelum yang ditunggunya selesai, dan satu orang yang memegang dua tugas di tanggal yang sama. */
export function clashesOf(p: Project): Clash[] {
  const open = workOf(p).filter((t) => t.status !== "selesai"),
    found: Clash[] = [];
  for (const t of open) {
    const start = t.start || t.due;
    for (const id of t.dependsOn) {
      const before = open.find((x) => x.id === id),
        end = before && (before.due || before.start);
      if (before && start && end && end > start)
        found.push({
          id: `${t.id}-${id}`,
          tasks: [t, before],
          text: `"${t.title}" mulai sebelum "${before.title}" selesai`,
        });
    }
  }
  const held = open
    .filter((t) => t.start && t.due && p.members.some((m) => m.id === t.owner))
    .sort((a, b) => a.start.localeCompare(b.start));
  for (const [i, a] of held.entries())
    for (const b of held.slice(i + 1)) {
      if (a.owner !== b.owner || found.some((c) => c.tasks.includes(a) && c.tasks.includes(b))) continue;
      if (daysBetween(b.start, a.due < b.due ? a.due : b.due) + 1 >= MIN_SHARED)
        found.push({
          id: `${a.id}-${b.id}`,
          tasks: [a, b],
          text: `${nameOf(p, a.owner)} memegang "${a.title}" dan "${b.title}" di tanggal yang sama`,
        });
    }
  return found;
}
