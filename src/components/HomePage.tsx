import { currentContent, isActive } from "@/shared";
import { ArrowRight, Check, FileText, Presentation } from "lucide-react";
import { formatDate } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { AskBar } from "./AskBar";
import { Slide } from "./OutputView";
import { PreviewBones } from "./Skeletons";
import { Button } from "./ui/button";

/** Langkah pertama yang belum selesai selalu ditandai, dihitung dari isi project yang sebenarnya. */
function useSteps(onView: (id: string) => void) {
  const { project, mode, openResult } = useWorkspace();
  const drafts = project.outputs.flatMap((o) => o.units.filter((u) => u.draft));
  const asked = project.runs.length > (mode === "demo" ? 1 : 0);
  const approved = project.outputs.some((o) => o.units.some((u) => u.official && u.history.length > 0)) || project.activity.some((a) => a.text.startsWith("menyetujui") && (mode === "live" || a.id !== "a3"));
  const steps = [
    { title: "Minta", text: "Tulis yang kamu butuhkan di kotak di atas, atau pilih salah satu contohnya.", done: asked },
    { title: "Lihat drafnya", text: "Agent membaca konteks tim, lalu menulis draf. Versi resmi belum berubah.", done: approved || project.runs.some((r) => r.id !== "r1" && r.state === "selesai"), action: drafts.length > 0 ? { label: "Buka draf", run: () => openResult(drafts.at(-1)!.draft!.taskId) } : undefined },
    { title: "Putuskan", text: "Ketua menyetujui atau menolak. Setelah disetujui, seluruh tim melihat versi barunya.", done: approved },
  ];
  if (mode === "live") steps.unshift({ title: "Beri konteks", text: "Brief dan keputusan tim, supaya agent tidak menebak.", done: project.context.length > 0, action: { label: "Tambah konteks", run: () => onView("konteks") } });
  return steps;
}

function Steps({ onView }: { onView: (id: string) => void }) {
  const steps = useSteps(onView), next = steps.findIndex((s) => !s.done);
  if (next < 0) return null;
  return (
    <section aria-labelledby="mulai" className="mt-12">
      <h2 id="mulai" className="mb-3 text-sm font-medium text-muted-foreground">Cara kerjanya</h2>
      <ol className="grid gap-px overflow-hidden rounded-xl border bg-border sm:auto-cols-fr sm:grid-flow-col">
        {steps.map((s, i) => (
          <li key={s.title} aria-current={i === next ? "step" : undefined} className="bg-card p-4 text-sm">
            <span className={`mb-3 grid size-6 place-items-center rounded-full text-xs font-medium tabular-nums ${s.done ? "bg-tag-green text-tag-green-ink" : i === next ? "bg-foreground text-background" : "bg-muted text-muted-foreground"}`}>{s.done ? <Check aria-label="Selesai" className="size-3.5" /> : i + 1}</span>
            <h3 className="font-medium">{s.title}</h3>
            <p className="mt-0.5 text-muted-foreground">{s.text}</p>
            {s.action && !s.done && <Button variant="outline" size="sm" className="mt-3" onClick={s.action.run}>{s.action.label}</Button>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function HomePage({ onView }: { onView: (id: string) => void }) {
  const { project, me, openResult, openTask } = useWorkspace();
  const leads = me.role === "Ketua";
  const waiting = project.tasks.filter((t) => (t.status === "review" && leads) || (t.owner === me.id && t.status !== "selesai")).sort((a, b) => Number(b.status === "review") - Number(a.status === "review") || (a.due || "9").localeCompare(b.due || "9")).slice(0, 5);
  return (
    <div className="mx-auto max-w-3xl px-5 pt-[9vh] pb-20 sm:px-8">
      <h1 className="mb-6 text-3xl font-medium tracking-[-0.022em] text-balance md:text-4xl">Apa yang mau dikerjakan, {me.name.split(" ")[0]}?</h1>
      <AskBar large />
      <Steps onView={onView} />

      <section aria-labelledby="hasil" className="mt-12">
        <h2 id="hasil" className="mb-3 text-sm font-medium text-muted-foreground">Hasil project</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {project.outputs.map((o) => {
            const drafts = o.units.filter((u) => u.draft).length, first = o.units[0] && currentContent(o.units[0]), Icon = o.type === "doc" ? FileText : Presentation;
            return (
              <li key={o.id}>
                <button type="button" onClick={() => onView(o.id)} className="group block w-full overflow-hidden rounded-xl border bg-card text-left outline-none transition-colors hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50">
                  <span aria-hidden className="block h-36 overflow-hidden border-b bg-muted px-8 pt-6">
                    <span className="block h-full overflow-hidden rounded-t-md border border-b-0 bg-white text-[#0e0e10]">
                      {first && o.type === "slides" ? <Slide content={first} /> : first ? <span className="block p-4 text-[0.6875rem] leading-relaxed"><span className="mb-1 block text-sm font-semibold tracking-tight">{first.heading}</span>{first.body.replace(/[*#|]/g, "")}</span> : project.runs.some((r) => r.outputId === o.id && isActive(r)) ? <PreviewBones /> : <span className="block p-4 text-xs text-[#66666e]">Belum ada isi</span>}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 px-4 py-3 text-sm font-medium"><Icon aria-hidden className="size-4 text-muted-foreground" /><span className="truncate">{o.name}</span>{drafts > 0 && <span className="ml-auto text-ai-ink">{drafts} draf</span>}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {waiting.length > 0 && (
        <section aria-labelledby="giliran" className="mt-12">
          <h2 id="giliran" className="mb-1 text-sm font-medium text-muted-foreground">Menunggu kamu</h2>
          <ul className="divide-y border-b">
            {waiting.map((t) => (
              <li key={t.id}><button type="button" onClick={() => (t.status === "review" ? openResult(t.id) : openTask(t.id))} className="group flex w-full items-center gap-3 rounded-md py-3 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <ActorAvatar project={project} id={t.owner} /><span className="min-w-0 flex-1 truncate font-medium">{t.title}</span><span className="shrink-0 text-muted-foreground">{t.status === "review" ? "Perlu persetujuanmu" : t.due ? `Tenggat ${formatDate(t.due)}` : "Tanpa tenggat"}</span><ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </button></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
