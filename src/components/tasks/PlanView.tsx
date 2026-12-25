import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { activeSprint, codeOf, nameOf, type Sprint, type Task } from "@/shared";
import { ArrowRightLeft, Ellipsis, GripVertical, Plus } from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { addDays, formatDate, today } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { FormDialog } from "../FormDialog";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { GroupTag, HighMark, StatusDot, statusMeta, TypeMark } from "./meta";
import { NewTask, NONE, orEmpty } from "./NewTask";

const LATER = "nanti";
/** Yang sedang dikerjakan di atas, yang selesai di bawah. */
const order = { jalan: 0, review: 1, todo: 2, selesai: 3 };
type Place = [id: string, name: string];

function Row({
  task,
  places,
  onMove,
  handle,
}: {
  task: Task;
  places: Place[];
  onMove?: (to: string) => void;
  handle?: ReactNode;
}) {
  const { project, openTask } = useWorkspace();
  return (
    <div className="relative flex min-h-12 items-center gap-2.5 px-2 py-2 text-sm hover:bg-muted sm:px-3">
      {handle}
      <StatusDot status={task.status} />
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        <button
          type="button"
          onClick={() => openTask(task.id)}
          className={`min-w-0 text-left outline-none ${task.status === "selesai" ? "text-muted-foreground line-through decoration-muted-foreground/50" : "font-medium"} after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset`}
        >
          {task.title}
          <span className="sr-only">, {statusMeta[task.status].label}</span>
        </button>
        <span className="flex max-w-full items-center gap-3 text-[0.8125rem]">
          <TypeMark type={task.type} />
          {task.priority === "tinggi" && task.status !== "selesai" && <HighMark />}
          <GroupTag project={project} task={task} />
        </span>
      </span>
      <span className="shrink-0 text-muted-foreground max-md:hidden">
        {task.due ? formatDate(task.due) : "Tanpa tenggat"}
      </span>
      <span className="w-14 shrink-0 text-xs text-muted-foreground max-lg:hidden">
        {codeOf(project, task)}
      </span>
      <span title={nameOf(project, task.owner)}>
        <ActorAvatar project={project} id={task.owner} />
        <span className="sr-only">{nameOf(project, task.owner)}</span>
      </span>
      {onMove && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="relative z-1"
              aria-label={`Pindahkan ${task.title}`}
            >
              <ArrowRightLeft />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel>Pindahkan ke</DropdownMenuLabel>
            {places
              .filter(([id]) => id !== (task.sprintId || LATER))
              .map(([id, name]) => (
                <DropdownMenuItem key={id} onSelect={() => onMove(id)}>
                  {name}
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

function DraggableRow(props: { task: Task; places: Place[]; onMove: (to: string) => void }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: props.task.id });
  // Menggeser hanya jalan pintas untuk mouse. Keyboard dan sentuhan memakai tombol "Pindahkan".
  return (
    <li
      ref={setNodeRef}
      className={isDragging ? "opacity-40" : ""}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse") listeners?.onPointerDown?.(e);
      }}
    >
      <Row
        {...props}
        handle={
          <GripVertical
            aria-hidden
            className="size-4 shrink-0 cursor-grab text-muted-foreground/60 pointer-coarse:hidden"
          />
        }
      />
    </li>
  );
}

function Section({
  id,
  title,
  note,
  actions,
  tasks,
  places,
  onMove,
  empty,
  sprintId,
}: {
  id: string;
  title: string;
  note: string;
  actions?: ReactNode;
  tasks: Task[];
  places: Place[];
  onMove: (task: Task, to: string) => void;
  empty: string;
  sprintId: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section
      ref={setNodeRef}
      aria-labelledby={`bagian-${id}`}
      className={`tile overflow-hidden transition-colors ${isOver ? "outline-2 outline-primary" : ""}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b bg-muted px-4 py-3">
        <div className="min-w-0">
          <h2 id={`bagian-${id}`} className="font-semibold">
            {title}{" "}
            <span className="font-normal text-muted-foreground tabular-nums">{tasks.length} tugas</span>
          </h2>
          <p className="text-sm text-muted-foreground">{note}</p>
        </div>
        {actions && <div className="flex items-center gap-1.5">{actions}</div>}
      </div>
      {tasks.length > 0 ? (
        <ul className="divide-y">
          {[...tasks]
            .sort((a, b) => order[a.status] - order[b.status])
            .map((t) => (
              <DraggableRow key={t.id} task={t} places={places} onMove={(to) => onMove(t, to)} />
            ))}
        </ul>
      ) : (
        <p className="px-4 py-5 text-sm text-muted-foreground">{empty}</p>
      )}
      <div className="border-t p-1.5">
        <NewTask
          sprintId={sprintId}
          trigger={
            <Button variant="ghost" className="w-full justify-start text-muted-foreground">
              <Plus /> Tambah tugas
            </Button>
          }
        />
      </div>
    </section>
  );
}

const sprintFields = (s: { name: string; goal: string; start: string; end: string }) => [
  {
    name: "name",
    label: "Nama",
    validate: (v: string) => (v ? undefined : "Beri nama sprint ini."),
    render: (p: object) => <Input {...p} defaultValue={s.name} maxLength={60} autoComplete="off" />,
  },
  {
    name: "goal",
    label: "Tujuan",
    render: (p: object) => (
      <Input
        {...p}
        defaultValue={s.goal}
        maxLength={200}
        autoComplete="off"
        placeholder="Misalnya: Pendaftaran siap dibuka"
      />
    ),
  },
  {
    name: "start",
    half: true,
    label: "Mulai",
    validate: (v: string) => (v ? undefined : "Pilih tanggal mulai."),
    render: (p: object) => <Input {...p} type="date" defaultValue={s.start} />,
  },
  {
    name: "end",
    half: true,
    label: "Selesai",
    validate: (v: string) => (v ? undefined : "Pilih tanggal selesai."),
    render: (p: object) => <Input {...p} type="date" defaultValue={s.end} />,
  },
];

function FinishSprint({ sprint, planned }: { sprint: Sprint; planned: Sprint[] }) {
  const { project, send } = useWorkspace();
  const inside = project.tasks.filter((t) => t.sprintId === sprint.id),
    open = inside.filter((t) => t.status !== "selesai").length;
  return (
    <FormDialog
      trigger={<Button variant="outline">Selesaikan sprint</Button>}
      title={`Selesaikan ${sprint.name}?`}
      submitLabel="Selesaikan"
      description={
        open
          ? `${inside.length - open} tugas selesai dan ${open} belum. Yang belum selesai dipindahkan, tidak dihapus.`
          : "Semua tugasnya sudah selesai."
      }
      onSubmit={async (v) => {
        const ok = await send({
          type: "sprint.complete",
          sprintId: sprint.id,
          moveTo: orEmpty(v.moveTo ?? ""),
        });
        if (ok) toast.success(`${sprint.name} selesai`);
        return ok;
      }}
      fields={
        open
          ? [
              {
                name: "moveTo",
                label: "Pindahkan yang belum selesai ke",
                render: ({ id, name }) => (
                  <Select name={name} defaultValue={planned[0]?.id ?? NONE}>
                    <SelectTrigger id={id} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {planned.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.name}
                        </SelectItem>
                      ))}
                      <SelectItem value={NONE}>Nanti dulu</SelectItem>
                    </SelectContent>
                  </Select>
                ),
              },
            ]
          : []
      }
    />
  );
}

/** Sprint yang berjalan di atas, sprint berikutnya di bawahnya, lalu semua yang belum dijadwalkan. */
export function PlanView({ tasks }: { tasks: Task[] }) {
  const { project, me, send } = useWorkspace();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const leads = me.role === "Ketua",
    active = activeSprint(project);
  const planned = project.sprints
    .filter((s) => s.state === "rencana")
    .sort((a, b) => a.start.localeCompare(b.start));
  const open = active ? [active, ...planned] : planned;
  const closed = project.sprints.filter((s) => s.state === "selesai");
  const places: Place[] = [...open.map((s): Place => [s.id, s.name]), [LATER, "Nanti dulu"]];
  const move = async (task: Task, to: string) => {
    const sprintId = to === LATER ? "" : to;
    if (
      sprintId !== task.sprintId &&
      (await send({ type: "task.update", taskId: task.id, patch: { sprintId } }))
    )
      toast(`Dipindahkan ke ${places.find(([id]) => id === to)?.[1]}`);
  };
  const drop = ({ active: a, over }: DragEndEvent) => {
    setDraggedId(null);
    const task = tasks.find((t) => t.id === a.id);
    if (task && over) void move(task, String(over.id));
  };
  const dragged = tasks.find((t) => t.id === draggedId);
  const last = open.at(-1) ?? closed.at(-1),
    from = last ? addDays(last.end, 1) : today();
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={(e) => setDraggedId(String(e.active.id))}
      onDragEnd={drop}
      onDragCancel={() => setDraggedId(null)}
    >
      <div className="space-y-5">
        {open.map((s) => {
          const running = s.state === "aktif",
            dates = `${formatDate(s.start)} sampai ${formatDate(s.end)}`;
          return (
            <Section
              key={s.id}
              id={s.id}
              sprintId={s.id}
              title={s.name}
              note={[running ? `Sedang berjalan, ${dates}` : dates, s.goal].filter(Boolean).join(" · ")}
              tasks={tasks.filter((t) => t.sprintId === s.id)}
              places={places}
              onMove={(t, to) => void move(t, to)}
              empty="Belum ada tugas. Geser tugas ke sini, atau tekan tombol pindahkan di tugasnya."
              actions={
                <>
                  {running
                    ? leads && <FinishSprint sprint={s} planned={planned} />
                    : leads &&
                      !active && (
                        <Button
                          onClick={() =>
                            void send({ type: "sprint.start", sprintId: s.id }).then(
                              (ok) => ok && toast.success(`${s.name} dimulai`),
                            )
                          }
                        >
                          Mulai sprint
                        </Button>
                      )}
                  <FormDialog
                    trigger={
                      <Button variant="ghost" size="icon" aria-label={`Ubah ${s.name}`}>
                        <Ellipsis />
                      </Button>
                    }
                    title={`Ubah ${s.name}`}
                    description="Perubahan langsung terlihat oleh tim."
                    submitLabel="Simpan"
                    fields={sprintFields(s)}
                    onSubmit={(v) =>
                      send({
                        type: "sprint.update",
                        sprintId: s.id,
                        name: v.name,
                        goal: v.goal,
                        start: v.start,
                        end: v.end,
                      })
                    }
                    danger={
                      leads && !running
                        ? {
                            label: "Hapus sprint",
                            run: () => send({ type: "sprint.delete", sprintId: s.id }),
                          }
                        : undefined
                    }
                  />
                </>
              }
            />
          );
        })}
        <Section
          id={LATER}
          sprintId=""
          title="Nanti dulu"
          note="Belum masuk sprint mana pun"
          tasks={tasks.filter((t) => !t.sprintId)}
          places={places}
          onMove={(t, to) => void move(t, to)}
          empty="Semua tugas sudah masuk sprint."
          actions={
            <FormDialog
              trigger={
                <Button variant="outline">
                  <Plus /> Sprint baru
                </Button>
              }
              title="Sprint baru"
              description="Sprint adalah satu putaran kerja pendek, biasanya dua minggu."
              submitLabel="Buat sprint"
              fields={sprintFields({
                name: `Sprint ${project.sprints.length + 1}`,
                goal: "",
                start: from,
                end: addDays(from, 13),
              })}
              onSubmit={(v) =>
                send({ type: "sprint.add", name: v.name, goal: v.goal, start: v.start, end: v.end })
              }
            />
          }
        />
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="tile overflow-hidden shadow-xl">
            <Row task={dragged} places={places} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
