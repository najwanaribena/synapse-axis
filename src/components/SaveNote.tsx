import { useState } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/state/workspace";
import { FormDialog, type FormField } from "./FormDialog";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";

const NEW = "baru";

/** Menyimpan isi pesan ke Catatan, supaya agent tetap mengetahuinya setelah obrolannya panjang. */
export function SaveNote({
  text,
  onClose,
  onOpenNotes,
}: {
  text: string;
  onClose: () => void;
  onOpenNotes: () => void;
}) {
  const { project, send } = useWorkspace();
  const [target, setTarget] = useState(
    () => project.context.find((c) => /keputusan/i.test(c.name))?.id ?? NEW,
  );
  const note = project.context.find((c) => c.id === target);
  const fields: FormField[] = [
    {
      name: "text",
      label: "Isi",
      validate: (v) => (v ? undefined : "Isi catatannya dulu."),
      render: (p) => (
        <Textarea {...p} defaultValue={text} rows={4} maxLength={4000} className="max-h-[40vh]" />
      ),
    },
    ...(project.context.length
      ? [
          {
            name: "target",
            label: "Simpan di",
            render: ({ id, name }) => (
              <Select name={name} value={note ? target : NEW} onValueChange={setTarget}>
                <SelectTrigger id={id} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {project.context.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                  <SelectItem value={NEW}>Catatan baru</SelectItem>
                </SelectContent>
              </Select>
            ),
          } satisfies FormField,
        ]
      : []),
    ...(note
      ? []
      : [
          {
            name: "name",
            label: "Nama catatan",
            validate: (v) => (v ? undefined : "Beri nama catatan ini."),
            render: (p) => (
              <Input
                {...p}
                defaultValue={project.context.length ? "" : "Keputusan tim"}
                maxLength={60}
                autoComplete="off"
              />
            ),
          } satisfies FormField,
        ]),
  ];
  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Simpan ke Catatan"
      description="Semua agent membaca Catatan sebelum bekerja, jadi hal ini tidak akan terlewat."
      submitLabel="Simpan"
      fields={fields}
      onSubmit={async (v) => {
        const ok = await send(
          note
            ? { type: "context.update", contextId: note.id, name: note.name, text: `${note.text}\n${v.text}` }
            : { type: "context.add", name: v.name, text: v.text },
        );
        if (ok)
          toast.success(`Tersimpan di ${note?.name ?? v.name}`, {
            action: { label: "Lihat", onClick: onOpenNotes },
          });
        return ok;
      }}
    />
  );
}
