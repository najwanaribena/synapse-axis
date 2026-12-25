import {
  closestCorners,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { activeSprint, codeOf, nameOf, type Task, taskStatuses, type TaskStatus } from "@/shared";
import { CheckSquare, GripVertical, MessageSquare, Plus } from "lucide-react";
import { useState } from "react";
import { daysBetween, formatDate, today } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { Empty } from "../Page";
import { Button } from "../ui/button";
import { Progress } from "../ui/progress";
import { GroupTag, HighMark, StatusTag, statusMeta, TypeMark } from "./meta";
import { NewTask } from "./NewTask";

function Card({ task, handle, dragging }: { task: Task; handle?: React.ReactNode; dragging?: boolean }) {
  const { project, openTask } = useWorkspace();
  const late = task.due && task.due < today() && task.status !== "selesai";
  const done = task.checklist.filter((c) => c.done).length;
  return (
    <article className={`tile relative p-3 text-sm ${dragging ? "rotate-2 shadow-xl" : "tile-open"}`}>
      {task.epicId && (
        <div className="mb-1.5 flex min-h-6 items-center pr-6">
          <GroupTag project={project} task={task} />
        </div>
      )}
      {handle}
      <h3 className={`leading-snug font-medium break-words ${task.epicId ? "" : "pr-7"}`}>
        <button
          type="button"
          onClick={() => openTask(task.id)}
          className="text-left outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
        >
          {task.title}
          <span className="sr-only">, {codeOf(project, task)}</span>
        </button>
      </h3>
      {task.blocked && (
        <p className="mt-1.5 line-clamp-2 break-words text-destructive">Tertahan: {task.blocked}</p>
      )}
      {(task.type !== "task" || (task.priority === "tinggi" && task.status !== "selesai")) && (
        <div className="mt-2 flex flex-wrap gap-x-3 text-[0.8125rem]">
          <TypeMark type={task.type} />
          {task.priority === "tinggi" && task.status !== "selesai" && <HighMark />}
        </div>
      )}
      <div className="mt-2.5 flex items-center gap-x-2.5 text-[0.8125rem] text-muted-foreground">
        {task.due && task.status !== "selesai" && (
          <span className={`whitespace-nowrap ${late ? "font-medium text-destructive" : ""}`}>
            {late && "Lewat "}
            {formatDate(task.due)}
          </span>
        )}
        {task.checklist.length > 0 && (
          <span className="flex items-center gap-1">
            <CheckSquare aria-hidden className="size-3.5" />
            <span className="sr-only">Langkah selesai </span>
            {done}/{task.checklist.length}
          </span>
        )}
        {task.comments.length > 0 && (
          <span className="flex items-center gap-1">
            <MessageSquare aria-hidden className="size-3.5" />
            <span className="sr-only">Komentar </span>
            {task.comments.length}
          </span>
        )}
        <span className="ml-auto" title={nameOf(project, task.owner)}>
          <ActorAvatar project={project} id={task.owner} />
          <span className="sr-only">{nameOf(project, task.owner)}</span>
        </span>
      </div>
    </article>
  );
}

function DraggableCard({ task }: { task: Task }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  // Seluruh kartu bisa digeser dengan mouse; pegangannya untuk sentuhan dan keyboard.
  return (
    <li
      ref={setNodeRef}
      className={isDragging ? "opacity-40" : ""}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse") listeners?.onPointerDown?.(e);
      }}
    >
      <Card
        task={task}
        handle={
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Pindahkan ${task.title}`}
            className="absolute top-2 right-1.5 z-1 cursor-grab touch-none rounded-lg p-1.5 text-muted-foreground outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <GripVertical aria-hidden className="size-4" />
          </button>
        }
      />
    </li>
  );
}

function Column({ status, tasks, sprintId }: { status: TaskStatus; tasks: Task[]; sprintId: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={statusMeta[status].label}
      className={`flex w-[80vw] max-w-xs shrink-0 snap-start flex-col rounded-2xl p-2 transition-colors sm:w-auto sm:max-w-none sm:min-w-52 sm:flex-1 ${isOver ? "bg-accent" : "bg-muted"}`}
    >
      <h2 className="mb-1.5 flex h-9 items-center gap-2 px-2 text-sm">
        <StatusTag status={status} />
        <span className="text-muted-foreground tabular-nums">{tasks.length}</span>
      </h2>
      <ul className="min-h-16 flex-1 space-y-2.5">
        {tasks.map((t) => (
          <DraggableCard key={t.id} task={t} />
        ))}
      </ul>
      {status === "todo" && (
        <div className="pt-2">
          <NewTask
            sprintId={sprintId}
            trigger={
              <Button variant="ghost" className="w-full justify-start text-muted-foreground">
                <Plus /> Tambah tugas
              </Button>
            }
          />
        </div>
      )}
    </section>
  );
}

/** Papan menampilkan sprint yang sedang berjalan. Tanpa sprint, semua tugas ditampilkan. */
export function Board({ tasks: matching, onView }: { tasks: Task[]; onView: (id: string) => void }) {
  const { project, send } = useWorkspace();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [everything, setEverything] = useState(false);
  const sprint = activeSprint(project),
    whole = everything || !sprint;
  const tasks = whole ? matching : matching.filter((t) => t.sprintId === sprint.id);
  const inside = sprint ? project.tasks.filter((t) => t.sprintId === sprint.id) : [],
    finished = inside.filter((t) => t.status === "selesai").length;
  const left = sprint ? daysBetween(today(), sprint.end) : 0;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: (event, { currentCoordinates: { x, y } }) => {
        // Satu tekanan panah memindahkan kartu satu kolom.
        const column = document.querySelector<HTMLElement>("[data-board] > section"),
          step = (column?.offsetWidth ?? 240) + 12;
        if (event.code === "ArrowRight") return { x: x + step, y };
        if (event.code === "ArrowLeft") return { x: x - step, y };
        if (event.code === "ArrowDown") return { x, y: y + 120 };
        if (event.code === "ArrowUp") return { x, y: y - 120 };
        return undefined;
      },
    }),
  );
  const dragged = tasks.find((t) => t.id === draggedId);
  const titleOf = (id: unknown) => tasks.find((t) => t.id === id)?.title ?? "Tugas";
  const columnOf = (id: unknown) => statusMeta[id as TaskStatus]?.label ?? "";
  const drop = ({ active, over }: DragEndEvent) => {
    setDraggedId(null);
    const task = tasks.find((t) => t.id === active.id),
      status = over?.id as TaskStatus | undefined;
    if (task && status && status !== task.status)
      void send({ type: "task.update", taskId: task.id, patch: { status } });
  };
  if (!project.tasks.some((t) => t.type !== "epic"))
    return (
      <Empty
        title="Belum ada tugas"
        text="Tulis satu hal yang perlu dikerjakan, lalu pilih siapa yang mengerjakannya."
      >
        <NewTask />
      </Empty>
    );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={(e) => setDraggedId(String(e.active.id))}
      onDragEnd={drop}
      onDragCancel={() => setDraggedId(null)}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Tekan spasi untuk mengangkat tugas, tombol panah untuk memindahkan kolom, spasi lagi untuk menaruh, atau Escape untuk membatalkan.",
        },
        announcements: {
          onDragStart: ({ active }) => `${titleOf(active.id)} diangkat.`,
          onDragOver: ({ active, over }) =>
            over ? `${titleOf(active.id)} di atas kolom ${columnOf(over.id)}.` : undefined,
          onDragEnd: ({ active, over }) =>
            over ? `${titleOf(active.id)} dipindah ke ${columnOf(over.id)}.` : "Batal dipindahkan.",
          onDragCancel: () => "Batal dipindahkan.",
        },
      }}
    >
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {sprint ? (
          <>
            <p className="min-w-0">
              <span className="font-semibold">{sprint.name}</span>
              {sprint.goal && <span className="text-muted-foreground"> · {sprint.goal}</span>}
            </p>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Progress
                value={(finished / Math.max(1, inside.length)) * 100}
                aria-label="Tugas sprint selesai"
                className="h-2 w-24"
              />
              {finished} dari {inside.length} selesai,{" "}
              {left > 0 ? `${left} hari lagi` : left === 0 ? "berakhir hari ini" : `lewat ${-left} hari`}
            </div>
            <Button
              variant="link"
              size="sm"
              className="px-0"
              aria-pressed={everything}
              onClick={() => setEverything(!everything)}
            >
              {everything ? `Hanya ${sprint.name}` : "Tampilkan semua tugas"}
            </Button>
          </>
        ) : (
          <p className="text-muted-foreground">
            Menampilkan semua tugas.{" "}
            <Button variant="link" size="sm" className="px-0" onClick={() => onView("rencana")}>
              Atur sprint
            </Button>{" "}
            kalau mau fokus ke sebagian dulu.
          </p>
        )}
      </div>
      <div
        data-board
        className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8"
      >
        {taskStatuses.map((s) => (
          <Column
            key={s}
            status={s}
            tasks={tasks.filter((t) => t.status === s)}
            sprintId={sprint?.id ?? ""}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>{dragged && <Card task={dragged} dragging />}</DragOverlay>
    </DndContext>
  );
}
