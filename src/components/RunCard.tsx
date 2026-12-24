import { findAgent, isActive, type Project, type Run } from "@/shared";
import { Check, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Prose } from "./Prose";
import { Button } from "./ui/button";

function useElapsed(run: Run) {
  const [now, setNow] = useState(Date.now());
  const active = isActive(run);
  useEffect(() => { if (!active) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [active]);
  return Math.max(0, Math.round(((run.endedAt ?? now) - run.createdAt) / 1000));
}

/** Satu baris saat agent bekerja, jawaban saat selesai. Langkah lengkapnya bisa dibuka. */
export function RunCard({ project, run, me, onOpen, onCancel }: { project: Project; run: Run; me?: string; onOpen?: (taskId: string) => void; onCancel?: (runId: string) => void }) {
  const seconds = useElapsed(run), active = isActive(run);
  const hasResult = project.outputs.some((o) => o.units.some((u) => u.draft?.taskId === run.taskId));
  const canCancel = active && onCancel && (run.requestedBy === me || project.members.find((m) => m.id === me)?.role === "Ketua");
  if (active) return (
    <div>
      <div className="flex min-h-6 items-center justify-between gap-2">
        <p role="status" className="min-w-0 truncate"><span className="shimmer font-medium">{run.state === "antre" ? "Menunggu giliran" : run.steps.at(-1) ?? `${findAgent(project, run.agentId)?.name ?? "Agent"} mulai bekerja`}</span> <span className="text-muted-foreground tabular-nums">{seconds} dtk</span></p>
        {canCancel && <Button variant="ghost" size="xs" onClick={() => onCancel(run.id)}>Batalkan</Button>}
      </div>
      {run.reply && <Prose className="leading-relaxed">{run.reply}</Prose>}
    </div>
  );
  return (
    <div>
      {run.state === "dibatalkan" ? <p className="text-muted-foreground">Pekerjaan ini dibatalkan.</p> : (
        <details className="group text-muted-foreground">
          <summary className="flex min-h-6 w-fit cursor-pointer list-none items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">{run.state === "gagal" ? "Berhenti setelah" : "Selesai dalam"} {seconds} dtk <ChevronRight aria-hidden className="size-3.5 transition-transform group-open:rotate-90" /></summary>
          <ol className="mt-1 mb-2 space-y-1">{run.steps.map((step, i) => <li key={i} className="flex items-center gap-2"><Check aria-hidden className="size-3.5 shrink-0" />{step}</li>)}</ol>
        </details>
      )}
      {run.reply && <Prose className={`leading-relaxed ${run.state === "gagal" ? "text-destructive" : ""}`}>{run.reply}</Prose>}
      {run.state === "selesai" && !!run.sources?.length && <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[0.8125rem] text-muted-foreground">Dari {run.sources.map((s) => <span key={s} className="rounded-full bg-muted px-2.5 py-0.5">{s}</span>)}</p>}
      {run.state === "selesai" && hasResult && onOpen && <Button variant="outline" size="sm" className="mt-2.5" onClick={() => onOpen(run.taskId)}>Lihat draf</Button>}
    </div>
  );
}
