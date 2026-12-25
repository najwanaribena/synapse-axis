import { nameOf, type Task } from "@/shared";
import { ChevronRight, TriangleAlert } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { addDays, daysBetween, formatDate, today } from "@/lib/dates";
import { useMedia } from "@/lib/useMedia";
import { clashesOf } from "@/state/clashes";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { Empty } from "../Page";
import { Button } from "../ui/button";
import { groupsOf, statusMeta } from "./meta";
import { NewGroup } from "./NewTask";

const DAY = 22,
  HEAD = 52;
const startOf = (t: Task) => t.start || t.due,
  endOf = (t: Task) => t.due || t.start;
interface RowData {
  task: Task;
  hue: string;
  /** Jadwalnya bentrok. Untuk kelompok: ada tugas di dalamnya yang bentrok. */ clash?: boolean;
  group?: { total: number; done: number; open: boolean };
}

function Bar({
  task,
  hue,
  group,
  clash,
  from,
  top,
  height,
}: RowData & { from: string; top: number; height: number }) {
  const { send, openTask } = useWorkspace();
  const [shift, setShift] = useState(0);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  const width = (daysBetween(startOf(task), endOf(task)) + 1) * DAY - 4,
    late = endOf(task) < today() && task.status !== "selesai" && !group;
  const share = group ? (group.done / Math.max(1, group.total)) * 100 : task.status === "selesai" ? 100 : 0;
  const move = (days: number) => {
    if (days)
      void send({
        type: "task.update",
        taskId: task.id,
        patch: {
          ...(task.start && { start: addDays(task.start, days) }),
          ...(task.due && { due: addDays(task.due, days) }),
        },
      });
  };
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "touch") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, moved: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    if (Math.abs(dx) > 4) drag.current.moved = true;
    setShift(dx);
  };
  const finish = (commit: boolean) => {
    if (commit && drag.current?.moved) move(Math.round(shift / DAY));
    setShift(0);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const days = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (days) {
      e.preventDefault();
      move(days);
    }
  };
  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => finish(true)}
      onPointerCancel={() => {
        finish(false);
        drag.current = null;
      }}
      onKeyDown={onKeyDown}
      onClick={() => {
        const moved = drag.current?.moved;
        drag.current = null;
        if (!moved) openTask(task.id);
      }}
      aria-label={`${task.title}, ${formatDate(startOf(task))} sampai ${formatDate(endOf(task))}, ${group ? `${group.done} dari ${group.total} tugas selesai` : statusMeta[task.status].label}${late ? ", lewat tenggat" : ""}${clash && !group ? ", jadwalnya bentrok" : ""}`}
      className={`hue-fill absolute z-2 flex cursor-grab items-center rounded-full text-left text-xs font-medium whitespace-nowrap text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring active:cursor-grabbing ${hue} ${late ? "ring-2 ring-destructive" : clash && !group ? "ring-2 ring-[#ee9a16]" : ""}`}
      style={{ left: daysBetween(from, startOf(task)) * DAY + 2 + shift, top, width, height }}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 rounded-full bg-[var(--hue)] opacity-40 dark:opacity-30"
        style={{ width: `${share}%` }}
      />
      <span className="sticky left-0 z-1 max-w-full truncate px-3">
        {clash && !group && <TriangleAlert aria-hidden className="mr-1 inline size-3.5 align-[-0.15em]" />}
        {group ? `${group.done} dari ${group.total} selesai` : task.title}
      </span>
    </button>
  );
}

/** Satu baris per kelompok. Tugas di dalamnya baru terlihat saat kelompoknya dibuka. */
export function Roadmap({ tasks, filtered }: { tasks: Task[]; filtered: boolean }) {
  const { project, openTask } = useWorkspace();
  const [opened, setOpened] = useState<string[]>([]);
  const scroller = useRef<HTMLDivElement>(null);
  const roomy = useMedia("(min-width: 768px)"),
    ROW = roomy ? 48 : 52;
  const now = today(),
    groups = groupsOf(project).filter((g) => startOf(g));
  const inOrder = (list: Task[]) => list.filter(startOf).sort((a, b) => startOf(a).localeCompare(startOf(b)));
  const shown = new Set(tasks.map((t) => t.id)),
    clashes = clashesOf(project).filter((c) => c.tasks.some((t) => shown.has(t.id))),
    clashing = new Set(clashes.flatMap((c) => c.tasks.map((t) => t.id)));
  const rows: RowData[] = groups.flatMap((g) => {
    const inside = tasks.filter((t) => t.epicId === g.id),
      hue = `hue-${g.hue ?? "abu"}`,
      open = opened.includes(g.id);
    if (filtered && inside.length === 0) return [];
    return [
      {
        task: g,
        hue,
        clash: inside.some((t) => clashing.has(t.id)),
        group: { total: inside.length, done: inside.filter((t) => t.status === "selesai").length, open },
      },
      ...(open ? inOrder(inside).map((task) => ({ task, hue, clash: clashing.has(task.id) })) : []),
    ];
  });
  const loose = inOrder(tasks.filter((t) => !groups.some((g) => g.id === t.epicId)));
  rows.push(...loose.map((task) => ({ task, hue: "hue-abu", clash: clashing.has(task.id) })));
  const undated = tasks.filter((t) => !startOf(t));
  const dated = tasks.filter(startOf);
  const first = [now, ...groups.map(startOf), ...dated.map(startOf)].sort()[0],
    lastDay = [now, ...groups.map(endOf), ...dated.map(endOf)].sort().at(-1)!;
  const from = addDays(first, -(((new Date(`${first}T00:00Z`).getUTCDay() + 6) % 7) + 7));
  const weeks = Math.min(80, Math.max(9, Math.ceil((daysBetween(from, lastDay) + 10) / 7)));
  const todayX = (daysBetween(from, now) + 0.5) * DAY;
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = Math.max(0, todayX - el.clientWidth * 0.3);
  }, []);
  if (rows.length === 0 && filtered) return null;
  return (
    <div>
      {clashes.length > 0 && (
        <details
          open={roomy && clashes.length < 3}
          className="hue-kuning hue-fill group mb-4 rounded-2xl text-sm"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-2xl px-4 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <TriangleAlert aria-hidden className="size-4 shrink-0" />
            <span role="status" className="flex-1">
              {clashes.length} jadwal bentrok
            </span>
            <ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
          </summary>
          <ul className="px-4 pb-3">
            {clashes.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-1">
                <p className="min-w-0 flex-1 text-pretty">{c.text}</p>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Atur ${c.tasks[0].title}`}
                  onClick={() => openTask(c.tasks[0].id)}
                >
                  Atur
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {rows.length === 0 && (
        <Empty
          title="Belum ada jadwal"
          text="Buat kelompok seperti Publikasi atau Sponsor, lalu tentukan kapan mulai dan selesai."
        >
          <NewGroup />
        </Empty>
      )}
      {rows.length > 0 && (
        <div className="tile flex overflow-hidden">
          <ul
            aria-label="Kelompok dan tugas"
            className="w-32 shrink-0 border-r text-sm sm:w-60"
            style={{ paddingTop: HEAD }}
          >
            {rows.map(({ task, group, clash }) => (
              <li key={task.id} className="border-t" style={{ height: ROW }}>
                {group ? (
                  <button
                    type="button"
                    aria-expanded={group.open}
                    onClick={() =>
                      setOpened(group.open ? opened.filter((x) => x !== task.id) : [...opened, task.id])
                    }
                    className="flex size-full items-center gap-1 px-1.5 text-left font-semibold sm:gap-1.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset sm:px-3"
                  >
                    <ChevronRight
                      aria-hidden
                      className={`size-4 shrink-0 text-muted-foreground transition-transform ${group.open ? "rotate-90" : ""}`}
                    />
                    <span
                      className={`line-clamp-2 min-w-0 flex-1 leading-tight ${clash ? "max-sm:text-[0.7rem]" : ""}`}
                    >
                      {task.title}
                    </span>
                    {clash && (
                      <TriangleAlert
                        aria-label="Ada jadwal bentrok"
                        className="size-3.5 sm:size-4 shrink-0 text-[#b36b00] dark:text-[#ffc163]"
                      />
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openTask(task.id)}
                    className="flex size-full items-center gap-2 pr-2 pl-3 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset sm:pl-8"
                  >
                    <span className="line-clamp-2 min-w-0 flex-1 leading-tight max-sm:text-xs">
                      {task.title}
                    </span>
                    <span className="max-sm:hidden" title={nameOf(project, task.owner)}>
                      <ActorAvatar project={project} id={task.owner} />
                    </span>
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div
            ref={scroller}
            role="group"
            tabIndex={0}
            aria-label="Garis waktu, bisa digulir ke samping"
            className="min-w-0 flex-1 overflow-x-auto"
          >
            <div className="relative" style={{ width: weeks * 7 * DAY, height: HEAD + rows.length * ROW }}>
              {Array.from({ length: weeks }, (_, i) => {
                const monday = addDays(from, i * 7),
                  newMonth = i === 0 || Number(monday.slice(8)) <= 7;
                return (
                  <div
                    key={monday}
                    aria-hidden
                    className="absolute inset-y-0 border-l border-border/70 text-xs text-muted-foreground"
                    style={{ left: i * 7 * DAY, width: 7 * DAY }}
                  >
                    {newMonth && (
                      <span className="absolute top-2 left-2 font-semibold whitespace-nowrap text-foreground">
                        {formatDate(monday, { month: "long", year: "numeric" })}
                      </span>
                    )}
                    {Math.abs(todayX - i * 7 * DAY - 24) > 52 && (
                      <span className="absolute top-7 left-2 whitespace-nowrap">{formatDate(monday)}</span>
                    )}
                  </div>
                );
              })}
              <div className="absolute inset-x-0 bottom-0" style={{ top: HEAD }}>
                {rows.map((r, i) => (
                  <div
                    key={r.task.id}
                    aria-hidden
                    className="absolute inset-x-0 border-t"
                    style={{ top: i * ROW }}
                  />
                ))}
                <div
                  aria-hidden
                  className="absolute inset-y-0 z-1 w-0.5 rounded-full bg-primary"
                  style={{ left: todayX }}
                />
                {rows.map((r, i) => (
                  <Bar
                    key={r.task.id}
                    {...r}
                    from={from}
                    top={i * ROW + (ROW - (r.group ? 30 : 26)) / 2}
                    height={r.group ? 30 : 26}
                  />
                ))}
              </div>
              <span
                aria-hidden
                className="absolute z-3 -translate-x-1/2 rounded-full bg-primary px-2 py-0.5 text-[0.6875rem] font-semibold text-primary-foreground"
                style={{ left: todayX, top: HEAD - 25 }}
              >
                Hari ini
              </span>
            </div>
          </div>
        </div>
      )}
      {rows.length > 0 && (
        <p className="mt-3 text-sm text-muted-foreground max-md:hidden">
          Buka kelompok untuk melihat tugasnya. Geser batangnya untuk mengubah tanggal, atau pilih lalu tekan
          panah kiri dan kanan.
        </p>
      )}
      {undated.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold">Belum ada tanggal</h2>
          <ul className="flex flex-wrap gap-2">
            {undated.map((t) => (
              <li key={t.id}>
                <Button variant="outline" size="sm" onClick={() => openTask(t.id)}>
                  {t.title}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
