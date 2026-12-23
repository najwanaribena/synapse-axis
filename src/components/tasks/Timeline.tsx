import { nameOf, type Task } from "@/shared";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { addDays, daysBetween, formatDate, today } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { Button } from "../ui/button";
import { statusMeta } from "./meta";

const DAY = 40, ROW = 44, HEAD = 48;
const startOf = (t: Task) => t.start || t.due;
const endOf = (t: Task) => t.due || t.start;

function Bar({ task, from, row }: { task: Task; from: string; row: number }) {
  const { send, openTask } = useWorkspace();
  const [shift, setShift] = useState(0);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const length = daysBetween(startOf(task), endOf(task)) + 1;
  const late = endOf(task) < today() && task.status !== "selesai";
  const move = (days: number) => { if (days) void send({ type: "task.update", taskId: task.id, patch: { ...(task.start && { start: addDays(task.start, days) }), ...(task.due && { due: addDays(task.due, days) }) } }); };
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => { if (e.pointerType === "touch") return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, moved: false }; };
  const onPointerMove = (e: PointerEvent) => { if (!drag.current) return; const dx = e.clientX - drag.current.x; if (Math.abs(dx) > 4) drag.current.moved = true; setShift(dx); };
  const finish = (commit: boolean) => { if (commit && drag.current?.moved) move(Math.round(shift / DAY)); setShift(0); };
  const onKeyDown = (e: KeyboardEvent) => { const days = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (days) { e.preventDefault(); move(days); } };
  return (
    <button type="button" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => finish(true)} onPointerCancel={() => { finish(false); drag.current = null; }} onKeyDown={onKeyDown}
      onClick={() => { const moved = drag.current?.moved; drag.current = null; if (!moved) openTask(task.id); }}
      aria-label={`${task.title}, ${formatDate(startOf(task))} sampai ${formatDate(endOf(task))}, ${statusMeta[task.status].label}${late ? ", lewat tenggat" : ""}`}
      className={`absolute z-2 flex h-7 cursor-grab items-center overflow-hidden rounded-md px-2 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring active:cursor-grabbing ${statusMeta[task.status].tag} ${late ? "ring-2 ring-destructive" : ""}`}
      style={{ left: daysBetween(from, startOf(task)) * DAY + 3 + shift, top: row * ROW + 8, width: length * DAY - 6 }}>
      <span className="truncate">{task.title}</span>
    </button>
  );
}

export function Timeline({ tasks }: { tasks: Task[] }) {
  const { project, openTask } = useWorkspace();
  const scroller = useRef<HTMLDivElement>(null);
  const dated = tasks.filter((t) => t.start || t.due).sort((a, b) => startOf(a).localeCompare(startOf(b)));
  const undated = tasks.filter((t) => !t.start && !t.due);
  const now = today();
  const from = addDays([now, ...dated.map(startOf)].sort()[0], -2);
  const total = Math.min(400, Math.max(28, daysBetween(from, [now, ...dated.map(endOf)].sort().at(-1)!) + 8));
  const days = Array.from({ length: total }, (_, i) => addDays(from, i));
  const todayX = daysBetween(from, now) * DAY;
  useEffect(() => { scroller.current?.scrollTo({ left: Math.max(0, todayX - DAY * (matchMedia("(min-width: 768px)").matches ? 4 : 1)) }); }, []);

  const lines = dated.flatMap((t, row) => t.dependsOn.flatMap((id) => {
    const sourceRow = dated.findIndex((d) => d.id === id);
    if (sourceRow < 0) return [];
    const x1 = (daysBetween(from, endOf(dated[sourceRow])) + 1) * DAY - 3, y1 = sourceRow * ROW + 22, x2 = daysBetween(from, startOf(t)) * DAY + 3, y2 = row * ROW + 22, mid = Math.max(x1 + 8, x2 - 8);
    return [{ row, key: `${id}-${t.id}`, late: x2 < x1, d: `M${x1} ${y1}H${mid}V${y2}H${x2}` }];
  }));

  const clashes = dated.filter((_, row) => lines.some((l) => l.late && l.row === row));

  return (
    <div>
      {dated.length === 0 ? <p className="rounded-lg border p-5 text-muted-foreground">Belum ada tugas bertanggal. Isi tanggal mulai atau tenggat supaya tugasnya muncul di sini.</p> : (
        <div className="flex overflow-hidden rounded-xl border bg-background">
          <ul aria-hidden className="w-28 shrink-0 border-r bg-background text-xs md:w-52 md:text-sm" style={{ paddingTop: HEAD }}>
            {dated.map((t) => <li key={t.id} className="flex items-center gap-2 border-t px-2 md:px-3" style={{ height: ROW }}><span className="max-md:hidden"><ActorAvatar project={project} id={t.owner} /></span><span className="line-clamp-2 md:line-clamp-1" title={`${t.title}, ${nameOf(project, t.owner)}`}>{t.title}</span></li>)}
          </ul>
          <div ref={scroller} role="group" aria-label="Timeline tugas" className="min-w-0 flex-1 overflow-x-auto">
            <div className="relative" style={{ width: total * DAY, height: HEAD + dated.length * ROW }}>
              <div aria-hidden className="absolute inset-0 flex">
                {days.map((d, i) => {
                  const weekday = new Date(`${d}T00:00Z`).getUTCDay();
                  return (
                    <div key={d} className={`relative shrink-0 border-r border-border/60 text-center text-xs text-muted-foreground ${weekday % 6 === 0 ? "bg-muted/70" : ""}`} style={{ width: DAY }}>
                      {((i === 0 && Number(d.slice(8)) < 26) || d.endsWith("-01")) && <span className="absolute top-1 left-1.5 z-1 font-medium whitespace-nowrap text-foreground">{formatDate(d, { month: "long", year: "numeric" })}</span>}
                      <span className={`mt-6 inline-grid size-5 place-items-center rounded-full ${d === now ? "bg-primary font-semibold text-primary-foreground" : ""}`}>{Number(d.slice(8))}</span>
                    </div>
                  );
                })}
              </div>
              <div className="absolute inset-x-0 bottom-0" style={{ top: HEAD }}>
                {dated.map((t, i) => <div key={t.id} aria-hidden className="absolute inset-x-0 border-t" style={{ top: i * ROW }} />)}
                <div aria-hidden className="absolute inset-y-0 w-px bg-primary" style={{ left: todayX + DAY / 2 }} />
                <svg aria-hidden className="pointer-events-none absolute inset-0 z-1 size-full fill-none">{lines.map((l) => <path key={l.key} d={l.d} strokeWidth="1.5" className={l.late ? "stroke-destructive" : "stroke-muted-foreground"} />)}</svg>
                {dated.map((t, i) => <Bar key={t.id} task={t} from={from} row={i} />)}
              </div>
            </div>
          </div>
        </div>
      )}
      <p className="mt-2 text-sm text-muted-foreground max-md:hidden">Geser bar untuk mengubah jadwal, atau pilih bar lalu tekan panah kiri dan kanan. Garis menghubungkan tugas yang saling menunggu.</p>
      {clashes.length > 0 && <p role="status" className="mt-2 text-sm text-destructive">Jadwal bentrok (garis merah): {clashes.map((t) => t.title).join(", ")} dimulai sebelum tugas yang ditunggunya selesai.</p>}
      {undated.length > 0 && <div className="mt-5"><h2 className="mb-2 text-sm font-medium text-muted-foreground">Belum dijadwalkan</h2><ul className="flex flex-wrap gap-2">{undated.map((t) => <li key={t.id}><Button variant="outline" size="sm" onClick={() => openTask(t.id)}>{t.title}</Button></li>)}</ul></div>}
    </div>
  );
}
