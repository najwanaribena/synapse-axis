import { nameOf } from "@/shared";
import { FileUp, Plus, Trash2 } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { FormDialog } from "./FormDialog";
import { Page } from "./Page";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

const MAX_FILE = 40_000;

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
    <Page wide title="Konteks" actions={
      <div className="flex flex-wrap gap-2">
        <input ref={file} type="file" multiple hidden accept=".txt,.md,.csv,.json" onChange={(e) => void upload(e.target.files)} />
        <Button variant="outline" onClick={() => file.current?.click()}><FileUp /> Unggah berkas teks</Button>
        <FormDialog trigger={<Button><Plus /> Tambah catatan</Button>} title="Tambah catatan" description="Semua agent memakai catatan ini saat bekerja untuk tim." submitLabel="Simpan catatan"
          onSubmit={(v) => send({ type: "context.add", name: v.name, text: v.text })}
          fields={[
            { name: "name", label: "Nama", validate: (v) => (v ? undefined : "Beri nama catatan ini."), render: (p) => <Input {...p} maxLength={60} autoComplete="off" /> },
            { name: "text", label: "Isi", validate: (v) => (v ? undefined : "Isi catatan yang perlu diketahui tim dan agent."), render: (p) => <Textarea {...p} rows={6} maxLength={MAX_FILE} className="max-h-72" /> },
          ]} />
      </div>
    }>
      <p className="-mt-3 mb-5 text-muted-foreground">Brief, keputusan, dan data yang dipakai bersama oleh tim dan semua agent.</p>
      {project.context.length === 0 && <p className="rounded-xl border p-5">Belum ada konteks. Tambahkan brief atau keputusan tim supaya agent tidak perlu menebak.</p>}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {project.context.map((c) => (
          <li key={c.id} className="flex flex-col rounded-xl border bg-card p-4">
            <div className="flex items-start justify-between gap-2"><h2 className="font-semibold break-words">{c.name}</h2>{(c.addedBy === me.id || me.role === "Ketua") && <Button variant="ghost" size="icon-sm" aria-label={`Hapus ${c.name}`} onClick={() => void send({ type: "context.delete", contextId: c.id })}><Trash2 /></Button>}</div>
            <p className="mt-1 line-clamp-6 flex-1 text-sm break-words whitespace-pre-line">{c.text}</p>
            <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground"><ActorAvatar project={project} id={c.addedBy} />{nameOf(project, c.addedBy)}</p>
          </li>
        ))}
      </ul>
    </Page>
  );
}
