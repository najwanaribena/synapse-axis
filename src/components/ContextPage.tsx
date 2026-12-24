import { nameOf } from "@/shared";
import { FileUp, Pencil, Plus } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { FormDialog, type FormField } from "./FormDialog";
import { Face } from "./landing/Face";
import { Empty, Page } from "./Page";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

const MAX_FILE = 40_000;
const fields = (name = "", text = ""): FormField[] => [
  { name: "name", label: "Nama", validate: (v) => (v ? undefined : "Beri nama catatan ini."), render: (p) => <Input {...p} defaultValue={name} maxLength={60} autoComplete="off" /> },
  { name: "text", label: "Isi", validate: (v) => (v ? undefined : "Isi catatan yang perlu diketahui tim dan agent."), render: (p) => <Textarea {...p} defaultValue={text} rows={8} maxLength={MAX_FILE} className="max-h-[50vh]" /> },
];

export function ContextPage() {
  const { project, me, send } = useWorkspace();
  const file = useRef<HTMLInputElement>(null);
  const upload = async (files: FileList | null) => {
    for (const f of files ?? []) {
      const text = f.size > MAX_FILE ? "" : (await f.text()).trim();
      if (!text) { toast.error(f.size > MAX_FILE ? `${f.name} terlalu besar. Batasnya 40 KB per berkas.` : `${f.name} kosong.`); continue; }
      if (await send({ type: "context.add", name: f.name.slice(0, 60), text })) toast.success(`${f.name} ditambahkan`);
    }
    if (file.current) file.current.value = "";
  };
  return (
    <Page wide title="Catatan" note="Brief dan keputusan tim. Semua agent membacanya sebelum bekerja." actions={
      <div className="flex flex-wrap gap-2">
        <input ref={file} type="file" multiple hidden accept=".txt,.md,.csv,.json" onChange={(e) => void upload(e.target.files)} />
        <Button variant="outline" onClick={() => file.current?.click()}><FileUp /> Unggah berkas</Button>
        <FormDialog trigger={<Button><Plus /> Catatan baru</Button>} title="Catatan baru" description="Semua agent memakai catatan ini saat bekerja untuk tim." submitLabel="Simpan catatan"
          onSubmit={(v) => send({ type: "context.add", name: v.name, text: v.text })}
          fields={fields()} />
      </div>
    }>
      {project.context.length === 0 && <Empty face={<Face role="penulis" className="mb-2 size-24" />} title="Belum ada catatan" text="Tempel brief atau hasil rapat. Tidak perlu rapi, yang penting agent tidak menebak." />}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {project.context.map((c) => (
          <li key={c.id} className="tile flex flex-col p-4">
            <div className="flex items-start justify-between gap-2"><h2 className="font-semibold break-words">{c.name}</h2><FormDialog trigger={<Button variant="ghost" size="icon-sm" aria-label={`Ubah ${c.name}`}><Pencil /></Button>} title="Ubah catatan" description="Agent memakai isi yang baru mulai dari permintaan berikutnya." submitLabel="Simpan" fields={fields(c.name, c.text)}
              onSubmit={async (v) => { const ok = await send({ type: "context.update", contextId: c.id, name: v.name, text: v.text }); if (ok) toast.success("Catatan disimpan"); return ok; }}
              danger={c.addedBy === me.id || me.role === "Ketua" ? { label: "Hapus catatan", run: () => send({ type: "context.delete", contextId: c.id }) } : undefined} /></div>
            <p className="mt-1 line-clamp-6 flex-1 text-sm break-words whitespace-pre-line">{c.text}</p>
            <p className="mt-3 flex min-h-8 items-center gap-1.5 text-sm text-muted-foreground"><ActorAvatar project={project} id={c.addedBy} /><span className="flex-1 truncate">{nameOf(project, c.addedBy)}</span>{c.previous && <Button variant="ghost" size="sm" onClick={() => void send({ type: "context.update", contextId: c.id, ...c.previous! }).then((ok) => ok && toast.success("Isi sebelumnya dikembalikan"))}>Urungkan perubahan</Button>}</p>
          </li>
        ))}
      </ul>
    </Page>
  );
}
