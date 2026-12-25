import { findAgent, isActive, nameOf, type Result, type Run } from "@/shared";
import { Check, ChevronRight, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useWorkspace } from "@/state/workspace";
import { Prose } from "./Prose";
import { Button } from "./ui/button";

function useElapsed(run: Run) {
  const [now, setNow] = useState(Date.now());
  const active = isActive(run);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return Math.max(0, Math.round(((run.endedAt ?? now) - run.createdAt) / 1000));
}

/** Yang dikerjakan agent. Tiap baris membuka bendanya di halamannya. */
function Done({ results }: { results: Result[] }) {
  const { follow } = useWorkspace(),
    [all, setAll] = useState(false),
    shown = all ? results : results.slice(0, 6);
  return (
    <ul aria-label="Yang dikerjakan" className="tile mt-2.5 divide-y overflow-hidden text-sm">
      {shown.map((r, i) => {
        const go = r.failed ? undefined : follow(r),
          row = "flex min-h-10 w-full items-center gap-2.5 px-3 py-2 text-left";
        const inside = (
          <>
            {r.failed ? (
              <X aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            ) : (
              <Check aria-hidden className="size-4 shrink-0 text-[#17a567]" />
            )}
            <span
              className={`min-w-0 flex-1 break-words ${r.failed ? "text-muted-foreground line-through" : ""}`}
            >
              {r.text}
            </span>
          </>
        );
        return (
          <li key={i}>
            {go ? (
              <button
                type="button"
                onClick={go}
                className={`${row} outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset`}
              >
                {inside}
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </button>
            ) : (
              <span className={row}>{inside}</span>
            )}
          </li>
        );
      })}
      {results.length > shown.length && (
        <li>
          <button
            type="button"
            onClick={() => setAll(true)}
            className="min-h-10 w-full px-3 text-left font-medium text-ai-ink outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
          >
            {results.length - shown.length} lainnya
          </button>
        </li>
      )}
    </ul>
  );
}

/** Yang menghapus atau memutuskan baru jalan setelah orang mengizinkannya. */
function Permission({ run }: { run: Run }) {
  const { project, me, send } = useWorkspace(),
    [busy, setBusy] = useState(false),
    allowed = run.requestedBy === me.id || me.role === "Ketua";
  const answer = async (ok: boolean) => {
    setBusy(true);
    await send({ type: "run.confirm", runId: run.id, ok });
    setBusy(false);
  };
  return (
    <section aria-label="Perlu izin" className="mt-2.5 rounded-2xl border border-ai-ink/25 bg-ai p-3 text-sm">
      <p className="font-semibold">
        {allowed ? "Perlu izinmu" : `Menunggu izin ${nameOf(project, run.requestedBy)}`}
      </p>
      <ul className="mt-1 mb-2.5 space-y-0.5">
        {run.asks!.map((a, i) => (
          <li key={i} className="break-words">
            {a.text}
          </li>
        ))}
      </ul>
      {allowed && (
        <div className="flex gap-1.5">
          <Button size="sm" disabled={busy} onClick={() => void answer(true)}>
            Jalankan
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void answer(false)}>
            Batal
          </Button>
        </div>
      )}
    </section>
  );
}

/** Satu baris saat agent bekerja, jawaban saat selesai. Langkah lengkapnya bisa dibuka. */
export function RunCard({ run }: { run: Run }) {
  const { project, me, send } = useWorkspace();
  const seconds = useElapsed(run),
    active = isActive(run);
  const canCancel = active && (run.requestedBy === me.id || me.role === "Ketua");
  // Pekerjaan lama belum mencatat hasilnya, jadi drafnya dicari dari dokumennya.
  const did =
    run.did ??
    project.outputs.flatMap((o) => {
      const unit = o.units.find((u) => u.draft?.taskId === run.taskId);
      return unit ? [{ text: `Draf ${o.name}`, view: o.id, unitId: unit.id }] : [];
    });
  if (active)
    return (
      <div>
        <div className="flex min-h-6 items-center justify-between gap-2">
          <p role="status" className="min-w-0 truncate">
            <span className="shimmer font-medium">
              {run.state === "antre"
                ? "Menunggu giliran"
                : (run.steps.at(-1) ?? `${findAgent(project, run.agentId)?.name ?? "Agent"} mulai bekerja`)}
            </span>{" "}
            <span className="text-muted-foreground tabular-nums">{seconds} dtk</span>
          </p>
          {canCancel && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => void send({ type: "run.cancel", runId: run.id })}
            >
              Batalkan
            </Button>
          )}
        </div>
        {run.reply && <Prose className="leading-relaxed">{run.reply}</Prose>}
      </div>
    );
  return (
    <div>
      {run.state === "dibatalkan" ? (
        <p className="text-muted-foreground">Pekerjaan ini dibatalkan.</p>
      ) : (
        <details className="group text-muted-foreground">
          <summary className="flex min-h-6 w-fit cursor-pointer list-none items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
            {run.state === "gagal" ? "Berhenti setelah" : "Selesai dalam"} {seconds} dtk{" "}
            <ChevronRight aria-hidden className="size-3.5 transition-transform group-open:rotate-90" />
          </summary>
          <ol className="mt-1 mb-2 space-y-1">
            {run.steps.map((step, i) => (
              <li key={i} className="flex items-center gap-2">
                <Check aria-hidden className="size-3.5 shrink-0" />
                {step}
              </li>
            ))}
          </ol>
        </details>
      )}
      {run.reply && (
        <Prose className={`leading-relaxed ${run.state === "gagal" ? "text-destructive" : ""}`}>
          {run.reply}
        </Prose>
      )}
      {run.state === "selesai" && did.length > 0 && <Done results={did} />}
      {!!run.asks?.length && <Permission run={run} />}
      {run.state === "selesai" && !!run.sources?.length && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[0.8125rem] text-muted-foreground">
          Dari{" "}
          {run.sources.map((s) => (
            <span key={s} className="rounded-full bg-muted px-2.5 py-0.5">
              {s}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
