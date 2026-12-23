import { type Agent, type AgentRole, isActive, nameOf } from "@/shared";
import { Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { timeAgo } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { FormDialog } from "./FormDialog";
import { Page } from "./Page";
import { RunCard } from "./RunCard";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";

const roleText: Record<AgentRole, { label: string; does: string }> = {
  umum: { label: "Serbabisa", does: "Menulis, merapikan, dan membagi pekerjaan" },
  penulis: { label: "Penulis", does: "Menulis dan mengubah dokumen" },
  desainer: { label: "Desainer slide", does: "Menyusun slides" },
  reviewer: { label: "Pemeriksa", does: "Memeriksa hasil tanpa mengubahnya" },
};

function AgentCard({ agent, selected, onSelect }: { agent: Agent; selected: boolean; onSelect: () => void }) {
  const { project } = useWorkspace();
  const runs = project.runs.filter((r) => r.agentId === agent.id);
  const current = runs.find((r) => r.state === "jalan"), queued = runs.filter((r) => r.state === "antre").length;
  return (
    <button type="button" aria-pressed={selected} onClick={onSelect}
      className={`flex w-full flex-col rounded-xl border p-4 text-left text-sm outline-none transition-colors hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/50 ${"bg-card"} ${selected ? "border-foreground" : ""}`}>
      <span className="flex w-full items-center gap-2.5"><ActorAvatar project={project} id={agent.id} size="default" /><span className="min-w-0"><span className="block truncate font-semibold">{agent.name}</span><span className="block truncate text-muted-foreground">@{agent.handle}</span></span></span>
      <span className="mt-3 text-muted-foreground">{roleText[agent.role].does}</span>
      <span className="mt-3 flex items-center gap-2 font-medium">
        <span aria-hidden className={`size-2 shrink-0 rounded-full ${current ? "animate-pulse bg-ai-ink" : "bg-[#2c9a5b]"}`} />
        <span className="truncate">{current ? current.steps.at(-1) ?? "Mulai bekerja" : "Siap"}{queued > 0 && `, ${queued} antre`}</span>
      </span>
    </button>
  );
}

export function AgentRoom() {
  const { project, me, send, openResult } = useWorkspace();
  const [agentId, setAgentId] = useState(project.agents[0].id);
  const [target, setTarget] = useState("otomatis");
  const [prompt, setPrompt] = useState("");
  const agent = project.agents.find((a) => a.id === agentId) ?? project.agents[0];
  const runs = [...project.runs].reverse();
  const active = runs.filter(isActive);
  const reads = agent.role === "reviewer";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const ok = await send({ type: "run.start", agentId: agent.id, prompt: prompt.trim(), outputId: reads || target === "otomatis" ? undefined : target });
    if (ok) setPrompt("");
  };

  return (
    <Page wide title="Agent" actions={
      <FormDialog trigger={<Button><Plus /> Tambah agent</Button>} title="Tambah agent" description="Agent baru langsung bisa dipakai seluruh tim dan disebut di obrolan." submitLabel="Tambah agent"
        onSubmit={(v) => send({ type: "agent.add", name: v.name, role: v.role as AgentRole, instruction: v.instruction })}
        fields={[
          { name: "name", label: "Nama", validate: (v) => (v.length < 2 ? "Beri nama, minimal 2 huruf." : undefined), render: (p) => <Input {...p} maxLength={30} autoComplete="off" placeholder="Misalnya: Peneliti pasar" /> },
          { name: "role", label: "Kemampuan", render: ({ id, name }) => <Select name={name} defaultValue="penulis"><SelectTrigger id={id}><SelectValue /></SelectTrigger><SelectContent>{(Object.keys(roleText) as AgentRole[]).map((r) => <SelectItem key={r} value={r}>{roleText[r].label}</SelectItem>)}</SelectContent></Select> },
          { name: "instruction", label: "Arahan", validate: (v) => (v ? undefined : "Tulis cara kerja yang kamu mau dari agent ini."), render: (p) => <Textarea {...p} rows={4} maxLength={1000} placeholder="Misalnya: selalu tulis dari sudut pandang pelanggan" /> },
        ]} />
    }>
      <p className="-mt-3 mb-5 text-muted-foreground">{active.length ? `${active.length} pekerjaan sedang berjalan atau antre. ` : ""}Agent bekerja untuk seluruh tim, dan semua orang bisa melihat prosesnya.</p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{project.agents.map((a) => <li key={a.id} className="flex"><AgentCard agent={a} selected={a.id === agent.id} onSelect={() => setAgentId(a.id)} /></li>)}</ul>

      <form onSubmit={submit} className="mt-4 rounded-2xl border bg-card p-3 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
        <div className="flex items-start justify-between gap-2 px-1 text-sm">
          <p><span className="font-semibold">{agent.name}</span> <span className="text-muted-foreground">{agent.instruction}</span></p>
          {me.role === "Ketua" && agent.id !== project.agents[0].id && <Button type="button" variant="ghost" size="icon-sm" aria-label={`Hapus agent ${agent.name}`} onClick={() => void send({ type: "agent.delete", agentId: agent.id })}><Trash2 /></Button>}
        </div>
        <Textarea aria-label={`Permintaan untuk ${agent.name}`} rows={3} maxLength={4000} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={reads ? "Misalnya: cek apakah angka di proposal dan slides sudah sama" : `Tulis yang perlu dikerjakan ${agent.name}`} className="mt-1 resize-none border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 dark:bg-transparent" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {reads ? <span className="px-1 text-sm text-muted-foreground">Memeriksa semua hasil</span> : (
            <Select value={target} onValueChange={setTarget}><SelectTrigger size="sm" aria-label="Hasil yang diubah"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="otomatis">Pilih hasil otomatis</SelectItem>{project.outputs.map((o) => <SelectItem key={o.id} value={o.id}>Ubah {o.name}</SelectItem>)}</SelectContent></Select>
          )}
          <Button type="submit" disabled={!prompt.trim()}>Kirim ke {agent.name}</Button>
        </div>
      </form>

      <h2 className="mt-10 mb-3 text-2xl font-semibold tracking-tight">Pekerjaan</h2>
      {runs.length === 0 && <p className="text-muted-foreground">Belum ada pekerjaan. Pilih agent di atas, lalu tulis permintaan pertamamu.</p>}
      <ul className="divide-y">
        {runs.slice(0, 20).map((r) => (
          <li key={r.id} className="grid gap-x-6 gap-y-2 py-4 text-sm md:grid-cols-[1fr_1.4fr]">
            <div className="flex gap-2.5"><ActorAvatar project={project} id={r.agentId} /><div className="min-w-0"><p className="font-medium break-words">{r.prompt.replace(/^@\S+\s*/, "") || "Permintaan"}</p><p className="text-muted-foreground">{nameOf(project, r.agentId)} · {timeAgo(r.createdAt)}</p></div></div>
            <RunCard project={project} run={r} me={me.id} onOpen={openResult} onCancel={(runId) => void send({ type: "run.cancel", runId })} />
          </li>
        ))}
      </ul>
    </Page>
  );
}
