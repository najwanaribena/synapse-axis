import { nameOf } from "@/shared";
import { formatDate, timeAgo, today } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { Page } from "./Page";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

export function SummaryPage() {
  const { project, me, openResult, openTask } = useWorkspace();
  const { tasks } = project;
  const done = tasks.filter((t) => t.status === "selesai").length;
  const late = (due: string) => !!due && due < today();
  const attention = tasks.filter((t) => t.status === "review" || (t.status !== "selesai" && (t.blocked || late(t.due))));
  const count = (id: string, finished: boolean) => tasks.filter((t) => t.owner === id && (t.status === "selesai") === finished).length;
  return (
    <Page title="Ringkasan tim" properties={[
      ["Tujuan", project.goal || "Belum ditulis"],
      ["Progres", tasks.length ? <><Progress value={(done / tasks.length) * 100} aria-label="Tugas selesai" className="w-32" /> {done} dari {tasks.length} tugas selesai</> : "Belum ada tugas"],
      ...project.outputs.map((o): [string, string] => { const drafts = o.units.filter((u) => u.draft).length; return [o.name, o.units.length ? `${o.units.length} ${o.type === "doc" ? "bagian" : "slide"}, ${drafts ? `${drafts} masih draf` : "semua disetujui"}` : "Belum ada isi"]; }),
    ]}>
      <h2 className="mb-2 text-2xl font-semibold tracking-tight">Perlu perhatian</h2>
      {attention.length === 0 && <p className="text-muted-foreground">Tidak ada draf yang menunggu atau tugas yang tertahan.</p>}
      <ul className="space-y-2">
        {attention.map((t) => {
          const review = t.status === "review";
          return (
            <li key={t.id} className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 text-sm`}>
              <ActorAvatar project={project} id={t.owner} />
              <p className="min-w-40 flex-1"><span className="font-medium">{t.title}</span><span className={`block ${review ? "text-ai-ink" : "text-destructive"}`}>{review ? (me.role === "Ketua" ? "Menunggu persetujuanmu" : "Menunggu persetujuan Ketua") : t.blocked || `Lewat tenggat ${formatDate(t.due)}`}</span></p>
              <Button variant="outline" size="sm" onClick={() => (review ? openResult(t.id) : openTask(t.id))}>{review ? "Buka draf" : "Buka tugas"}</Button>
            </li>
          );
        })}
      </ul>
      <h2 className="mt-10 mb-2 text-2xl font-semibold tracking-tight">Pembagian kerja</h2>
      <Table>
        <TableHeader><TableRow><TableHead>Penanggung jawab</TableHead><TableHead className="text-right">Aktif</TableHead><TableHead className="text-right">Selesai</TableHead></TableRow></TableHeader>
        <TableBody>{[...project.members, ...project.agents].filter((a) => "color" in a || count(a.id, true) + count(a.id, false) > 0).map(({ id, name }) => (
          <TableRow key={id}><TableCell><span className="flex items-center gap-2 font-medium"><ActorAvatar project={project} id={id} />{name}</span></TableCell><TableCell className="text-right">{count(id, false)}</TableCell><TableCell className="text-right">{count(id, true)}</TableCell></TableRow>
        ))}</TableBody>
      </Table>
      <h2 className="mt-10 mb-2 text-2xl font-semibold tracking-tight">Aktivitas</h2>
      <ol className="space-y-1">
        {project.activity.slice(0, 15).map((a) => <li key={a.id} className="flex items-start gap-2.5 py-1 text-sm"><ActorAvatar project={project} id={a.actor} /><p className="min-w-0 flex-1 pt-0.5 break-words"><span className="font-medium">{nameOf(project, a.actor)}</span> {a.text}</p><span className="shrink-0 pt-0.5 text-muted-foreground">{timeAgo(a.at)}</span></li>)}
      </ol>
    </Page>
  );
}
