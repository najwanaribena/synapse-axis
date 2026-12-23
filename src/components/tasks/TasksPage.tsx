import { nameOf, priorities, type Priority, type Task } from "@/shared";
import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { formatDate, today } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { FormDialog } from "../FormDialog";
import { Page } from "../Page";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Board } from "./Board";
import { PriorityTag, priorityMeta, StatusTag } from "./meta";
import { Timeline } from "./Timeline";

function TaskTable({ tasks }: { tasks: Task[] }) {
  const { project, openTask } = useWorkspace();
  return (
    <Table>
      <TableHeader><TableRow><TableHead>Tugas</TableHead><TableHead>Status</TableHead><TableHead>Penanggung jawab</TableHead><TableHead>Prioritas</TableHead><TableHead>Mulai</TableHead><TableHead>Tenggat</TableHead></TableRow></TableHeader>
      <TableBody>
        {tasks.map((t) => (
          <TableRow key={t.id}>
            <TableCell className="min-w-52 whitespace-normal"><button type="button" onClick={() => openTask(t.id)} className="rounded text-left font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">{t.title}</button>{t.blocked && <span className="block text-destructive">{t.blocked}</span>}</TableCell>
            <TableCell><StatusTag status={t.status} /></TableCell>
            <TableCell><span className="flex items-center gap-1.5"><ActorAvatar project={project} id={t.owner} />{nameOf(project, t.owner)}</span></TableCell>
            <TableCell><PriorityTag priority={t.priority} /></TableCell>
            <TableCell>{t.start ? formatDate(t.start) : "–"}</TableCell>
            <TableCell className={t.due && t.due < today() && t.status !== "selesai" ? "font-medium text-destructive" : ""}>{t.due ? formatDate(t.due) : "–"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function NewTask() {
  const { project, me, send } = useWorkspace();
  return (
    <FormDialog trigger={<Button><Plus /> Tugas baru</Button>} title="Tugas baru" description="Bisa untuk anggota tim atau agent. Rinciannya bisa dilengkapi setelah dibuat." submitLabel="Beri tugas"
      onSubmit={(v) => send({ type: "task.add", task: { title: v.title, owner: v.owner, priority: v.priority as Priority, due: v.due } })}
      fields={[
        { name: "title", label: "Tugas", validate: (v) => (v.length < 4 ? "Tulis judul tugas, minimal 4 huruf." : undefined), render: (p) => <Input {...p} maxLength={120} autoComplete="off" /> },
        { name: "owner", label: "Untuk", render: ({ id, name }) => <Select name={name} defaultValue={me.id}><SelectTrigger id={id}><SelectValue /></SelectTrigger><SelectContent>{[...project.members, ...project.agents].map((a) => <SelectItem key={a.id} value={a.id}><ActorAvatar project={project} id={a.id} /> {a.name}</SelectItem>)}</SelectContent></Select> },
        { name: "priority", label: "Prioritas", render: ({ id, name }) => <Select name={name} defaultValue="sedang"><SelectTrigger id={id}><SelectValue /></SelectTrigger><SelectContent>{priorities.map((p) => <SelectItem key={p} value={p}>{priorityMeta[p].label}</SelectItem>)}</SelectContent></Select> },
        { name: "due", label: "Tenggat", validate: (v) => (v ? undefined : "Pilih tenggat tugas."), render: (p) => <Input {...p} type="date" /> },
      ]} />
  );
}

export function TasksPage() {
  const { project, me } = useWorkspace();
  const [query, setQuery] = useState(""), [owner, setOwner] = useState("semua"), [priority, setPriority] = useState("semua");
  const tasks = project.tasks.filter((t) => (owner === "semua" || t.owner === owner) && (priority === "semua" || t.priority === priority) && `${t.title} ${t.description}`.toLowerCase().includes(query.trim().toLowerCase()));
  const filtered = tasks.length !== project.tasks.length;
  return (
    <Page wide title="Tugas" actions={<NewTask />}>
      <Tabs defaultValue="papan">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <TabsList><TabsTrigger value="papan">Papan</TabsTrigger><TabsTrigger value="timeline">Timeline</TabsTrigger><TabsTrigger value="tabel">Tabel</TabsTrigger></TabsList>
          <div className="relative min-w-40 flex-1 sm:ml-auto sm:max-w-56"><Search aria-hidden className="absolute top-2 left-2.5 size-4 text-muted-foreground" /><Input type="search" aria-label="Cari tugas" placeholder="Cari tugas" className="pl-8" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
          <Select value={owner} onValueChange={setOwner}><SelectTrigger aria-label="Saring penanggung jawab"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="semua">Semua orang</SelectItem><SelectItem value={me.id}>Tugasku</SelectItem>{[...project.members, ...project.agents].filter((a) => a.id !== me.id).map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select>
          <Select value={priority} onValueChange={setPriority}><SelectTrigger aria-label="Saring prioritas"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="semua">Semua prioritas</SelectItem>{priorities.map((p) => <SelectItem key={p} value={p}>Prioritas {priorityMeta[p].label.toLowerCase()}</SelectItem>)}</SelectContent></Select>
        </div>
        {filtered && <p role="status" className="mb-3 text-sm text-muted-foreground">{tasks.length} dari {project.tasks.length} tugas cocok. <Button variant="link" size="sm" className="px-1" onClick={() => { setQuery(""); setOwner("semua"); setPriority("semua"); }}>Hapus saringan</Button></p>}
        <TabsContent value="papan"><Board tasks={tasks} /></TabsContent>
        <TabsContent value="timeline"><Timeline tasks={tasks} /></TabsContent>
        <TabsContent value="tabel"><TaskTable tasks={tasks} /></TabsContent>
      </Tabs>
    </Page>
  );
}
