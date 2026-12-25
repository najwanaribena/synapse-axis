import { activeSprint, type Project, type Task } from "@/shared";
import { addDays, today } from "@/lib/dates";

/** Yang perlu dikerjakan atau diputuskan seseorang sekarang. Tugas yang masih jauh tidak ikut, supaya daftarnya pendek. */
export function waitingFor(p: Project, me: string): Task[] {
  const leads = p.members.find((m) => m.id === me)?.role === "Ketua",
    soon = addDays(today(), 7),
    sprint = activeSprint(p)?.id;
  const near = (t: Task) =>
    t.status === "jalan" || (t.due ? t.due <= soon : !!t.sprintId && t.sprintId === sprint);
  return p.tasks
    .filter(
      (t) =>
        t.type !== "epic" &&
        ((t.status === "review" && leads) ||
          (t.owner === me && t.status !== "selesai" && t.status !== "review" && near(t))),
    )
    .sort(
      (a, b) =>
        Number(b.status === "review") - Number(a.status === "review") ||
        (a.due || "9").localeCompare(b.due || "9"),
    );
}
/** Alamat yang langsung membuka tugasnya, atau dokumennya kalau yang ditunggu adalah persetujuan. */
export const taskHref = (p: Project, t: Task) =>
  t.status === "review" && t.outputId ? `/p/${p.id}/${t.outputId}` : `/p/${p.id}/tugas?tugas=${t.id}`;
