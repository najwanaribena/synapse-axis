import { type Project, workOf } from "@/shared";
import { today } from "@/lib/dates";

export type Health = "aman" | "perhatian" | "selesai";
/** Keadaan project dihitung dari tugasnya, jadi tidak ada yang perlu mengisinya. */
export function healthOf(p: Project): { id: Health; text: string } {
  const work = workOf(p),
    open = work.filter((t) => t.status !== "selesai"),
    now = today();
  if (work.length && !open.length) return { id: "selesai", text: "Selesai" };
  if (p.target && p.target < now) return { id: "perhatian", text: "Lewat target" };
  const late = open.filter((t) => t.due && t.due < now).length,
    stuck = open.filter((t) => t.blocked).length;
  if (late || stuck)
    return {
      id: "perhatian",
      text: [late && `${late} terlambat`, stuck && `${stuck} tertahan`].filter(Boolean).join(", "),
    };
  return { id: "aman", text: open.length < work.length ? "Lancar" : "Baru dimulai" };
}
