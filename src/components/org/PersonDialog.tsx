import { Emblem } from "../Emblem";
import type { Org, OrgPerson, Project } from "@/shared";
import { toast } from "sonner";
import { Link } from "wouter";
import { formatDate, today } from "@/lib/dates";
import { change } from "@/state/home";
import { taskHref } from "@/state/waiting";
import { Letter } from "../Letter";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";

/** Tugas seseorang yang belum selesai di semua project itu. */
export const openTasks = (projects: Project[], id: string) =>
  projects
    .flatMap((project) =>
      project.tasks
        .filter((t) => t.type !== "epic" && t.owner === id && t.status !== "selesai")
        .map((task) => ({ project, task })),
    )
    .sort((a, b) => (a.task.due || "9").localeCompare(b.task.due || "9"));

/** Satu orang: project yang diikuti dan tugasnya. Pengelola bisa langsung mengatur project-nya di sini. */
export function PersonDialog({
  actor,
  org,
  person,
  projects,
  manager,
  onClose,
}: {
  actor: string;
  org: Org;
  person?: OrgPerson;
  projects: Project[];
  manager: boolean;
  onClose: () => void;
}) {
  if (!person) return null;
  const tasks = openTasks(projects, person.id),
    now = today();
  const place = async (p: Project, inside: boolean) => {
    if (
      await change(
        `/projects/${p.id}/people${inside ? "" : `/${person.id}`}`,
        inside ? { body: { personId: person.id } } : { method: "DELETE" },
      )
    )
      toast.success(inside ? `${person.name} masuk ke ${p.name}` : `${person.name} keluar dari ${p.name}`);
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <Letter of={person} />
            {person.name}
          </DialogTitle>
          <DialogDescription>
            {[person.title, `${person.role} di ${org.name}`].filter(Boolean).join(" · ")}
          </DialogDescription>
        </DialogHeader>
        <section aria-label="Project yang diikuti">
          <h3 className="mb-1 font-medium">Project</h3>
          {projects.length ? (
            <ul className="divide-y">
              {projects.map((p) => {
                const member = p.members.find((m) => m.id === person.id),
                  all = !!p.open,
                  mayEdit =
                    (manager || p.members.find((m) => m.id === actor)?.role === "Ketua") &&
                    !all &&
                    member?.role !== "Ketua";
                return (
                  <li key={p.id}>
                    <label className={`flex min-h-12 items-center gap-3 ${mayEdit ? "cursor-pointer" : ""}`}>
                      <Emblem of={p} />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate">{p.name}</span>
                        {(member?.role === "Ketua" || all) && (
                          <span className="text-sm text-muted-foreground">
                            {member?.role === "Ketua" ? "Ketua project ini" : "Terbuka untuk semua orang"}
                          </span>
                        )}
                      </span>
                      <input
                        type="checkbox"
                        className="size-5 accent-primary"
                        disabled={!mayEdit}
                        checked={!!member}
                        onChange={(e) => void place(p, e.target.checked)}
                      />
                    </label>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Belum ada project di organisasi ini.</p>
          )}
        </section>
        <section aria-label="Tugas yang belum selesai">
          <h3 className="mb-1 font-medium">Belum selesai ({tasks.length})</h3>
          {tasks.length ? (
            <ul className="-mx-2">
              {tasks.slice(0, 6).map(({ project: p, task: t }) => (
                <li key={p.id + t.id}>
                  <Link
                    href={taskHref(p, t)}
                    className="flex min-h-11 items-center gap-3 rounded-xl px-2 py-1.5 text-[0.9375rem] outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <Emblem of={p} />
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                    {t.due && (
                      <span
                        className={`shrink-0 text-sm ${t.due < now ? "font-medium text-destructive" : "text-muted-foreground"}`}
                      >
                        {t.due < now ? "Terlambat" : formatDate(t.due)}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
              {tasks.length > 6 && (
                <li className="px-2 pt-1 text-sm text-muted-foreground">dan {tasks.length - 6} tugas lain</li>
              )}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Tidak ada tugas yang sedang dipegang.</p>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
