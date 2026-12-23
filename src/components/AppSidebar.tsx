import type { Project } from "@/shared";
import { Bot, ChartNoAxesColumn, ChevronsUpDown, FileText, House, LibraryBig, ListTodo, type LucideIcon, Plus, Presentation } from "lucide-react";
import type { ReactNode } from "react";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { FormDialog } from "./FormDialog";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

const itemClass = "flex min-h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm font-medium text-sidebar-foreground outline-none hover:bg-sidebar-accent focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-foreground";
const groupClass = "mt-5 mb-1 flex h-6 items-center justify-between px-2 text-xs font-medium text-muted-foreground";
const working = (p: Project) => p.runs.filter((r) => r.state === "jalan").length;

export function AppSidebar({ view, onView, menu, footer }: { view: string; onView: (id: string) => void; menu: ReactNode; footer?: ReactNode }) {
  const { project, me, online, send } = useWorkspace();
  const onlineIds = new Set(online.map((o) => o.id));
  const review = project.tasks.filter((t) => t.status === "review").length, busy = working(project);
  const item = (id: string, label: string, Icon: LucideIcon, count = 0, hint = "") => (
    <li key={id}><button type="button" className={itemClass} aria-current={view === id ? "page" : undefined} onClick={() => onView(id)}>
      <Icon aria-hidden className="size-4 shrink-0" /><span className="flex-1 truncate">{label}</span>
      {count > 0 && <span className="text-xs font-medium text-ai-ink tabular-nums">{count}<span className="sr-only"> {hint}</span></span>}
    </button></li>
  );
  return (
    <div className="flex h-full flex-col bg-sidebar p-2">
      <DropdownMenu>
        <DropdownMenuTrigger className={itemClass} aria-label={`Menu ${me.name}, ${me.role}`}>
          <ActorAvatar project={project} id={me.id} /><span className="min-w-0 flex-1 py-1.5 leading-tight"><span className="block truncate font-semibold text-foreground">{project.name}</span><span className="block truncate text-xs font-normal text-muted-foreground">{me.name}, {me.role}</span></span><ChevronsUpDown aria-hidden className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">{menu}</DropdownMenuContent>
      </DropdownMenu>
      <nav aria-label="Halaman project" className="min-h-0 flex-1 overflow-y-auto">
        <ul className="mt-3 space-y-px">{item("beranda", "Beranda", House)}{item("tugas", "Tugas", ListTodo, review, "perlu review")}{item("agent", "Agent", Bot, busy, "sedang bekerja")}{item("konteks", "Konteks", LibraryBig)}{item("ringkasan", "Ringkasan tim", ChartNoAxesColumn)}</ul>
        <div className={groupClass}><h2>Hasil</h2>
          <FormDialog trigger={<Button variant="ghost" size="icon-xs" aria-label="Tambah hasil"><Plus /></Button>} title="Tambah hasil" description="Hasil baru dimulai kosong, lalu agent membuat draf pertamanya." submitLabel="Tambah"
            onSubmit={(v) => send({ type: "output.add", name: v.name, kind: v.kind as "doc" | "slides" })}
            fields={[
              { name: "name", label: "Nama", validate: (v) => (v ? undefined : "Beri nama hasil ini."), render: (p) => <Input {...p} maxLength={60} autoComplete="off" placeholder="Misalnya: Laporan akhir" /> },
              { name: "kind", label: "Jenis", render: ({ id, name }) => <Select name={name} defaultValue="doc"><SelectTrigger id={id}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="doc">Dokumen</SelectItem><SelectItem value="slides">Slides</SelectItem></SelectContent></Select> },
            ]} />
        </div>
        <ul className="space-y-px">{project.outputs.map((o) => item(o.id, o.name, o.type === "doc" ? FileText : Presentation, o.units.filter((u) => u.draft).length, "draf"))}</ul>
        <h2 className={groupClass}>Anggota</h2>
        <ul>{project.members.map((m) => <li key={m.id} className="flex min-h-8 items-center gap-2 px-2 text-sm text-sidebar-foreground"><ActorAvatar project={project} id={m.id} /><span className="flex-1 truncate">{m.name}</span>{onlineIds.has(m.id) && <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span aria-hidden className="size-2 rounded-full bg-[#2c9a5b]" />Online</span>}</li>)}</ul>
      </nav>
      {footer}
    </div>
  );
}
