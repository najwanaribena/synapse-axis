import { closestCorners, DndContext, type DragEndEvent, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { nameOf, type Task, taskStatuses, type TaskStatus } from "@/shared";
import { CheckSquare, GripVertical, MessageSquare } from "lucide-react";
import { useState } from "react";
import { formatDate, today } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { PriorityTag, StatusTag, statusMeta } from "./meta";

function Card({ task, handle, dragging }: { task: Task; handle?: React.ReactNode; dragging?: boolean }) {
  const { project, openTask } = useWorkspace();
  const late = task.due && task.due < today() && task.status !== "selesai";
  const done = task.checklist.filter((c) => c.done).length;
  return (
    <article className={`relative rounded-lg border bg-card p-3 text-sm ${dragging ? "rotate-2 shadow-lg" : ""}`}>
      <div className="flex items-start gap-1">
        <h3 className="min-w-0 flex-1 leading-snug font-medium break-words"><button type="button" onClick={() => openTask(task.id)} className="text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50">{task.title}</button></h3>
        {handle}
      </div>
      {task.blocked && <p className="mt-1.5 break-words text-destructive">{task.blocked}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-muted-foreground">
        <PriorityTag priority={task.priority} />
        {task.due && <span className={late ? "font-medium text-destructive" : ""}>{late && "Lewat "}{formatDate(task.due)}</span>}
        {task.checklist.length > 0 && <span className="flex items-center gap-1"><CheckSquare aria-hidden className="size-3.5" /><span className="sr-only">Checklist </span>{done}/{task.checklist.length}</span>}
        {task.comments.length > 0 && <span className="flex items-center gap-1"><MessageSquare aria-hidden className="size-3.5" /><span className="sr-only">Komentar </span>{task.comments.length}</span>}
        <span className="ml-auto flex items-center gap-1.5"><ActorAvatar project={project} id={task.owner} /><span className="sr-only">{nameOf(project, task.owner)}</span></span>
      </div>
    </article>
  );
}

function DraggableCard({ task }: { task: Task }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  return (
    <li ref={setNodeRef} className={isDragging ? "opacity-40" : ""}>
      <Card task={task} handle={<button type="button" {...attributes} {...listeners} aria-label={`Pindahkan ${task.title}`} className="relative z-1 -mt-1 -mr-1.5 cursor-grab touch-none rounded p-1.5 text-muted-foreground outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"><GripVertical aria-hidden className="size-4" /></button>} />
    </li>
  );
}

function Column({ status, tasks }: { status: TaskStatus; tasks: Task[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} aria-label={statusMeta[status].label} className={`rounded-xl p-2 transition-colors ${isOver ? "bg-accent" : "bg-muted"}`}>
      <h2 className="mb-2 flex h-8 items-center gap-2 px-1.5 text-sm text-muted-foreground"><StatusTag status={status} /> {tasks.length}</h2>
      <ul className="min-h-16 space-y-2">{tasks.map((t) => <DraggableCard key={t.id} task={t} />)}</ul>
    </section>
  );
}

export function Board({ tasks }: { tasks: Task[] }) {
  const { send } = useWorkspace();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: (event, { currentCoordinates: { x, y } }) => {
      // Satu tekanan panah memindahkan kartu satu kolom.
      const column = document.querySelector<HTMLElement>("[data-board] > section"), step = (column?.offsetWidth ?? 240) + 12;
      if (event.code === "ArrowRight") return { x: x + step, y };
      if (event.code === "ArrowLeft") return { x: x - step, y };
      if (event.code === "ArrowDown") return { x, y: y + 120 };
      if (event.code === "ArrowUp") return { x, y: y - 120 };
      return undefined;
    } }));
  const dragged = tasks.find((t) => t.id === draggedId);
  const titleOf = (id: unknown) => tasks.find((t) => t.id === id)?.title ?? "Tugas";
  const columnOf = (id: unknown) => statusMeta[id as TaskStatus]?.label ?? "";
  const drop = ({ active, over }: DragEndEvent) => {
    setDraggedId(null);
    const task = tasks.find((t) => t.id === active.id), status = over?.id as TaskStatus | undefined;
    if (task && status && status !== task.status) void send({ type: "task.update", taskId: task.id, patch: { status } });
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={(e) => setDraggedId(String(e.active.id))} onDragEnd={drop} onDragCancel={() => setDraggedId(null)}
      accessibility={{
        screenReaderInstructions: { draggable: "Tekan spasi untuk mengangkat tugas, tombol panah untuk memindahkan kolom, spasi lagi untuk menaruh, atau Escape untuk membatalkan." },
        announcements: { onDragStart: ({ active }) => `${titleOf(active.id)} diangkat.`, onDragOver: ({ active, over }) => over ? `${titleOf(active.id)} di atas kolom ${columnOf(over.id)}.` : undefined, onDragEnd: ({ active, over }) => over ? `${titleOf(active.id)} dipindah ke ${columnOf(over.id)}.` : "Batal dipindahkan.", onDragCancel: () => "Batal dipindahkan." },
      }}>
      <div data-board className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{taskStatuses.map((s) => <Column key={s} status={s} tasks={tasks.filter((t) => t.status === s)} />)}</div>
      <DragOverlay dropAnimation={null}>{dragged && <Card task={dragged} dragging />}</DragOverlay>
    </DndContext>
  );
}
