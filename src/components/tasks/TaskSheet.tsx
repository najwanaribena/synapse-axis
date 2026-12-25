import {
  codeOf,
  findAgent,
  type Hue,
  hues,
  isActive,
  isDate,
  nameOf,
  priorities,
  type Task,
  type TaskPatch,
  taskStatuses,
  uid,
} from "@/shared";
import { ChevronRight, Play, Plus, Trash2, X } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { timeAgo } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { ThreadLink } from "../agent/ThreadLink";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../ui/alert-dialog";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "../ui/sheet";
import { Textarea } from "../ui/textarea";
import { groupsOf, hueNames, priorityMeta, StatusDot, statusMeta, TypeMark, typeMeta } from "./meta";
import { NONE, orEmpty } from "./NewTask";

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex min-h-9 items-center gap-2">
    <span className="w-32 shrink-0 text-muted-foreground">{label}</span>
    <div className="min-w-0 flex-1">{children}</div>
  </div>
);
const quiet = "w-full border-transparent bg-transparent shadow-none hover:bg-accent dark:bg-transparent";

/** Teks disimpan saat kolom ditinggalkan, supaya tidak mengirim perubahan di tiap ketikan. */
function LazyText({
  value,
  onSave,
  multiline,
  className,
  ...rest
}: {
  value: string;
  onSave: (v: string) => void;
  multiline?: boolean;
  className?: string;
  "aria-label": string;
  placeholder?: string;
  maxLength?: number;
}) {
  const [text, setText] = useState<string | null>(null);
  const save = () => {
      if (text !== null && text.trim() !== value) onSave(text.trim());
    },
    latest = useRef(save);
  latest.current = save;
  // Panel yang ditutup dengan Escape langsung hilang tanpa sempat meninggalkan kolomnya.
  useEffect(() => () => latest.current(), []);
  const props = {
    ...rest,
    className,
    value: text ?? value,
    onChange: (e: { target: { value: string } }) => setText(e.target.value),
    onBlur: () => {
      save();
      setText(null);
    },
  };
  return multiline ? (
    <Textarea rows={3} {...props} />
  ) : (
    <Input
      {...props}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
    />
  );
}

/** Saat tahunnya diketik, isinya sempat menjadi tahun 0002, jadi hanya tanggal yang sudah lengkap yang disimpan. */
function DateInput({
  value,
  onSave,
  ...rest
}: {
  value: string;
  onSave: (v: string) => void;
  "aria-label": string;
  min?: string;
  max?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  return (
    <Input
      {...rest}
      type="date"
      className={quiet}
      value={text ?? value}
      onBlur={() => setText(null)}
      onChange={(e) => {
        const v = e.target.value;
        setText(v);
        if (v !== value && (!v || isDate(v))) onSave(v);
      }}
    />
  );
}

function Detail({ task, onClose }: { task: Task; onClose: () => void }) {
  const { project, me, send, openResult, openTask, agent: desk } = useWorkspace();
  const [item, setItem] = useState(""),
    [comment, setComment] = useState("");
  const update = (patch: TaskPatch) => void send({ type: "task.update", taskId: task.id, patch });
  const agent = findAgent(project, task.owner);
  const run = project.runs.findLast((r) => r.taskId === task.id);
  const hasDraft = project.outputs.some((o) => o.units.some((u) => u.draft?.taskId === task.id));
  const others = project.tasks.filter((t) => t.id !== task.id && t.type !== "epic");
  const group = task.type === "epic",
    inside = project.tasks.filter((t) => t.epicId === task.id),
    sprint = project.sprints.find((s) => s.id === task.sprintId);
  const start = (
    <Row label="Mulai">
      <DateInput
        aria-label="Tanggal mulai"
        value={task.start}
        max={task.due || undefined}
        onSave={(start) => update({ start })}
      />
    </Row>
  );
  const addItem = (e: FormEvent) => {
    e.preventDefault();
    if (item.trim()) {
      update({ checklist: [...task.checklist, { id: uid(), text: item.trim(), done: false }] });
      setItem("");
    }
  };
  const addComment = async (e: FormEvent) => {
    e.preventDefault();
    if (comment.trim() && (await send({ type: "task.comment", taskId: task.id, text: comment.trim() })))
      setComment("");
  };
  return (
    <div className="flex-1 space-y-6 overflow-y-auto px-5 pt-12 pb-8 text-sm">
      <div>
        <p className="mb-1 flex items-center gap-3 px-2 text-muted-foreground">
          {group ? "Kelompok" : codeOf(project, task)}
          <TypeMark type={task.type} />
        </p>
        <LazyText
          aria-label={group ? "Nama kelompok" : "Judul tugas"}
          value={task.title}
          maxLength={120}
          onSave={(title) => title && update({ title })}
          className="h-auto border-transparent bg-transparent px-2 text-xl font-semibold tracking-tight shadow-none md:text-xl dark:bg-transparent"
        />
      </div>
      {task.blocked && (
        <p className="rounded-xl bg-tag-red px-3 py-2.5 text-tag-red-ink">
          <span className="font-semibold">Tertahan.</span> {task.blocked}
        </p>
      )}
      {hasDraft && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-ai px-3 py-2.5">
          <p>Drafnya sudah jadi dan menunggu {me.role === "Ketua" ? "keputusanmu" : "Ketua"}.</p>
          <Button
            size="sm"
            onClick={() => {
              onClose();
              openResult(task.id);
            }}
          >
            Lihat draf
          </Button>
        </div>
      )}
      <div>
        {!group && (
          <Row label="Status">
            <Select
              value={task.status}
              disabled={hasDraft}
              onValueChange={(status) => update({ status: status as Task["status"] })}
            >
              <SelectTrigger aria-label="Status" className={quiet}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {taskStatuses.map((s) => (
                  <SelectItem key={s} value={s}>
                    <StatusDot status={s} />
                    {statusMeta[s].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>
        )}
        <Row label={group ? "Penanggung jawab" : "Dikerjakan"}>
          <Select value={task.owner} onValueChange={(owner) => update({ owner })}>
            <SelectTrigger aria-label="Penanggung jawab" className={quiet}>
              <SelectValue placeholder="Pilih" />
            </SelectTrigger>
            <SelectContent>
              {[...project.members, ...project.agents].map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  <ActorAvatar project={project} id={a.id} /> {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
        {group && (
          <>
            <Row label="Warna">
              <Select value={task.hue} onValueChange={(hue) => update({ hue: hue as Hue })}>
                <SelectTrigger aria-label="Warna" className={quiet}>
                  <SelectValue placeholder="Pilih" />
                </SelectTrigger>
                <SelectContent>
                  {hues.map((h) => (
                    <SelectItem key={h} value={h}>
                      <span aria-hidden className={`hue-${h} size-3 rounded-full bg-[var(--hue)]`} />
                      {hueNames[h]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Row>
            {start}
          </>
        )}
        <Row label={group ? "Selesai" : "Tenggat"}>
          <DateInput
            aria-label="Tenggat"
            value={task.due}
            min={task.start || undefined}
            onSave={(due) => update({ due })}
          />
        </Row>
        {!group && (
          <>
            <Row label="Kelompok">
              <Select value={task.epicId || NONE} onValueChange={(v) => update({ epicId: orEmpty(v) })}>
                <SelectTrigger aria-label="Kelompok" className={quiet}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Tanpa kelompok</SelectItem>
                  {groupsOf(project).map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Row>
            <Row label="Sprint">
              <Select
                value={task.sprintId || NONE}
                disabled={sprint?.state === "selesai"}
                onValueChange={(v) => update({ sprintId: orEmpty(v) })}
              >
                <SelectTrigger aria-label="Sprint" className={quiet}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Nanti dulu</SelectItem>
                  {project.sprints
                    .filter((s) => s.state !== "selesai" || s.id === task.sprintId)
                    .map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Row>
            <details className="group">
              <summary className="flex min-h-9 w-fit cursor-pointer list-none items-center gap-1 rounded-full px-2 font-medium text-ai-ink outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
                <ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
                Rincian lain
              </summary>
              <Row label="Jenis">
                <Select value={task.type} onValueChange={(type) => update({ type: type as Task["type"] })}>
                  <SelectTrigger aria-label="Jenis" className={quiet}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(typeMeta).map(([k, m]) => (
                      <SelectItem key={k} value={k}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Row>
              <Row label="Prioritas">
                <Select
                  value={task.priority}
                  onValueChange={(p) => update({ priority: p as Task["priority"] })}
                >
                  <SelectTrigger aria-label="Prioritas" className={quiet}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {priorities.map((p) => (
                      <SelectItem key={p} value={p}>
                        {priorityMeta[p].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Row>
              {start}
              <Row label="Menunggu tugas">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="w-full justify-start truncate px-2.5 font-normal">
                      {task.dependsOn.length
                        ? others
                            .filter((t) => task.dependsOn.includes(t.id))
                            .map((t) => t.title)
                            .join(", ")
                        : "Tidak ada"}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="max-h-72 w-72 overflow-y-auto">
                    {others.map((t) => (
                      <DropdownMenuCheckboxItem
                        key={t.id}
                        checked={task.dependsOn.includes(t.id)}
                        onSelect={(e) => e.preventDefault()}
                        onCheckedChange={(on) =>
                          update({
                            dependsOn: on
                              ? [...task.dependsOn, t.id]
                              : task.dependsOn.filter((d) => d !== t.id),
                          })
                        }
                      >
                        {t.title}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </Row>
              <Row label="Tertahan karena">
                <LazyText
                  aria-label="Tertahan karena"
                  value={task.blocked}
                  maxLength={200}
                  placeholder="Tidak tertahan"
                  onSave={(blocked) => update({ blocked })}
                  className={quiet}
                />
              </Row>
            </details>
          </>
        )}
      </div>
      {group && (
        <section>
          <h3 className="mb-1.5 font-semibold">
            {inside.length ? `Tugas di kelompok ini (${inside.length})` : "Belum ada tugas di kelompok ini"}
          </h3>
          <ul>
            {inside.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => openTask(t.id)}
                  className="flex min-h-9 w-full items-center gap-2.5 rounded-xl px-2 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <StatusDot status={t.status} />
                  <span className="min-w-0 flex-1 truncate">
                    {t.title}
                    <span className="sr-only">, {statusMeta[t.status].label}</span>
                  </span>
                  <ActorAvatar project={project} id={t.owner} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!group && (agent || run) && !hasDraft && (
        <section className="tile p-3">
          <h3 className="font-semibold">Pekerjaan agent</h3>
          {run && project.threads.some((t) => t.id === run.thread) && (
            <ThreadLink id={run.thread} onOpen={onClose} />
          )}
          {agent && !(run && isActive(run)) && (
            <Button
              className="mt-2.5"
              size="sm"
              onClick={() => {
                onClose();
                void desk.ask(`Kerjakan ${codeOf(project, task)}: ${task.title}`, {
                  about: { taskId: task.id },
                  agentId: agent.id,
                  fresh: true,
                });
              }}
            >
              <Play /> Jalankan dengan {agent.name}
            </Button>
          )}
        </section>
      )}
      <section>
        <h3 className="mb-1.5 font-semibold">Deskripsi</h3>
        <LazyText
          multiline
          aria-label="Deskripsi"
          value={task.description}
          maxLength={4000}
          placeholder="Hal yang perlu diketahui sebelum mengerjakannya"
          onSave={(description) => update({ description })}
        />
      </section>
      {!group && (
        <section>
          <h3 className="mb-1.5 font-semibold">Langkah</h3>
          <ul>
            {task.checklist.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-md px-1 hover:bg-accent">
                <label className="flex min-h-8 min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-primary"
                    checked={c.done}
                    onChange={(e) =>
                      update({
                        checklist: task.checklist.map((x) =>
                          x.id === c.id ? { ...x, done: e.target.checked } : x,
                        ),
                      })
                    }
                  />
                  <span
                    className={`min-w-0 break-words ${c.done ? "text-muted-foreground line-through" : ""}`}
                  >
                    {c.text}
                  </span>
                </label>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Hapus ${c.text}`}
                  onClick={() => update({ checklist: task.checklist.filter((x) => x.id !== c.id) })}
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
          <form onSubmit={addItem} className="mt-1.5 flex gap-2">
            <Input
              aria-label="Langkah baru"
              value={item}
              maxLength={200}
              onChange={(e) => setItem(e.target.value)}
              placeholder="Tambah langkah"
            />
            <Button
              type="submit"
              variant="outline"
              size="icon"
              aria-label="Tambah langkah"
              disabled={!item.trim()}
            >
              <Plus />
            </Button>
          </form>
        </section>
      )}
      <section>
        <h3 className="mb-2 font-semibold">Komentar</h3>
        <ol className="space-y-3">
          {task.comments.map((c) => (
            <li key={c.id} className="flex gap-2.5">
              <ActorAvatar project={project} id={c.from} />
              <div className="min-w-0">
                <p>
                  <span className="font-medium">{nameOf(project, c.from)}</span>{" "}
                  <span className="text-xs text-muted-foreground">{timeAgo(c.at)}</span>
                </p>
                <p className="break-words whitespace-pre-line">{c.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <form onSubmit={addComment} className="mt-3 space-y-2">
          <Textarea
            aria-label="Komentar baru"
            rows={2}
            maxLength={2000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Tulis komentar untuk tim"
          />
          <Button type="submit" variant="outline" size="sm" disabled={!comment.trim()}>
            Kirim komentar
          </Button>
        </form>
      </section>
      {(task.requestedBy === me.id || me.role === "Ketua") && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm">
              <Trash2 /> {group ? "Hapus kelompok" : "Hapus tugas"}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Hapus "{task.title}"?</AlertDialogTitle>
              <AlertDialogDescription>
                {group
                  ? `Kelompoknya hilang${inside.length ? `, tetapi ${inside.length} tugas di dalamnya tetap ada` : ""}. Ini tidak bisa dibatalkan.`
                  : "Langkah dan komentarnya ikut terhapus untuk semua anggota. Ini tidak bisa dibatalkan."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() =>
                  void send({ type: "task.delete", taskId: task.id }).then((ok) => {
                    if (ok) {
                      onClose();
                      toast.success(group ? "Kelompok dihapus" : "Tugas dihapus");
                    }
                  })
                }
              >
                {group ? "Hapus kelompok" : "Hapus tugas"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

export function TaskSheet({ taskId, onClose }: { taskId: string | null; onClose: () => void }) {
  const { project } = useWorkspace();
  const task = project.tasks.find((t) => t.id === taskId);
  return (
    <Sheet
      open={!!task}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <SheetTitle className="sr-only">Detail tugas</SheetTitle>
        <SheetDescription className="sr-only">
          Perubahan langsung tersimpan dan terlihat oleh tim.
        </SheetDescription>
        {task && <Detail key={task.id} task={task} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}
