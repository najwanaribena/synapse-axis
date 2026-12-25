import { hues, type Hue, priorities, type Priority, type TaskType } from "@/shared";
import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { FormDialog } from "../FormDialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { groupsOf, hueNames, priorityMeta, typeMeta } from "./meta";

/** Pilihan kosong tidak boleh berupa teks kosong di komponen Select, jadi memakai "-". */
export const NONE = "-";
export const orEmpty = (v: string) => (v === NONE ? "" : v);

/** Dengan `open`, formulirnya dibuka dari luar, misalnya dari sebuah pesan. `epicId` dan `sprintId` diisi dari tempat tombolnya ditekan. */
export function NewTask({
  sprintId = "",
  epicId = "",
  trigger,
  title = "",
  description,
  open,
  onOpenChange,
}: {
  sprintId?: string;
  epicId?: string;
  trigger?: ReactNode;
  title?: string;
  description?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { project, me, send } = useWorkspace();
  const groups = groupsOf(project);
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        open !== undefined
          ? undefined
          : (trigger ?? (
              <Button>
                <Plus /> Tugas baru
              </Button>
            ))
      }
      title="Tugas baru"
      description="Bisa untuk anggota tim atau agent. Rincian lain bisa diisi belakangan."
      submitLabel="Buat tugas"
      onSubmit={async (v) => {
        const ok = await send({
          type: "task.add",
          task: {
            title: v.title,
            owner: v.owner,
            due: v.due,
            priority: v.priority as Priority,
            type: v.type as TaskType,
            epicId: orEmpty(v.epicId),
            sprintId,
            ...(description && { description }),
          },
        });
        if (ok) toast.success("Tugas dibuat");
        return ok;
      }}
      fields={[
        {
          name: "title",
          label: "Apa yang perlu dikerjakan?",
          validate: (v) => (v.length < 4 ? "Tulis tugasnya, minimal 4 huruf." : undefined),
          render: (p) => (
            <Input
              {...p}
              defaultValue={title}
              maxLength={120}
              autoComplete="off"
              placeholder="Misalnya: Pesan spanduk"
            />
          ),
        },
        {
          name: "owner",
          label: "Siapa yang mengerjakan?",
          render: ({ id, name }) => (
            <Select name={name} defaultValue={me.id}>
              <SelectTrigger id={id} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[...project.members, ...project.agents].map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    <ActorAvatar project={project} id={a.id} /> {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ),
        },
        { name: "due", half: true, label: "Tenggat", render: (p) => <Input {...p} type="date" /> },
        {
          name: "priority",
          half: true,
          label: "Prioritas",
          render: ({ id, name }) => (
            <Select name={name} defaultValue="sedang">
              <SelectTrigger id={id} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[...priorities].reverse().map((p) => (
                  <SelectItem key={p} value={p}>
                    {priorityMeta[p].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ),
        },
        {
          name: "epicId",
          half: true,
          label: "Kelompok",
          render: ({ id, name }) => (
            <Select name={name} defaultValue={epicId || NONE}>
              <SelectTrigger id={id} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Tanpa kelompok</SelectItem>
                {groups.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ),
        },
        {
          name: "type",
          half: true,
          label: "Jenis",
          render: ({ id, name }) => (
            <Select name={name} defaultValue="task">
              <SelectTrigger id={id} className="w-full">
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
          ),
        },
      ]}
    />
  );
}

export function NewGroup() {
  const { project, me, send } = useWorkspace();
  return (
    <FormDialog
      trigger={
        <Button variant="outline">
          <Plus /> Kelompok baru
        </Button>
      }
      title="Kelompok baru"
      description="Kumpulan tugas dengan tujuan yang sama, misalnya Publikasi."
      submitLabel="Buat kelompok"
      onSubmit={(v) =>
        send({
          type: "task.add",
          task: { title: v.title, owner: me.id, type: "epic", hue: v.hue as Hue, start: v.start, due: v.due },
        })
      }
      fields={[
        {
          name: "title",
          label: "Nama",
          validate: (v) => (v.length < 3 ? "Beri nama, minimal 3 huruf." : undefined),
          render: (p) => <Input {...p} maxLength={60} autoComplete="off" />,
        },
        {
          name: "hue",
          label: "Warna",
          render: ({ id, name }) => (
            <Select name={name} defaultValue={hues[groupsOf(project).length % hues.length]}>
              <SelectTrigger id={id} className="w-full">
                <SelectValue />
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
          ),
        },
        {
          name: "start",
          half: true,
          label: "Mulai",
          validate: (v) => (v ? undefined : "Pilih tanggal mulai."),
          render: (p) => <Input {...p} type="date" />,
        },
        {
          name: "due",
          half: true,
          label: "Selesai",
          validate: (v) => (v ? undefined : "Pilih tanggal selesai."),
          render: (p) => <Input {...p} type="date" />,
        },
      ]}
    />
  );
}
