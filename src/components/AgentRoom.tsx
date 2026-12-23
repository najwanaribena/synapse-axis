import { type Agent, type AgentRole, nameOf } from "@/shared";
import { Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { timeAgo } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { agentTabs } from "./AutomationPage";
import { FormDialog } from "./FormDialog";
import { Face } from "./landing/Face";
import { Page, ViewTabs } from "./Page";
import { RunCard } from "./RunCard";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";

const tints: Record<AgentRole, string> = { umum: "tint-blue", penulis: "tint-green", desainer: "tint-pink", reviewer: "tint-amber" };
const roleText: Record<AgentRole, { label: string; does: string }> = {
  umum: { label: "Serbabisa", does: "Bisa membantu apa saja" },
  penulis: { label: "Penulis", does: "Menulis dokumen" },
  desainer: { label: "Desainer slide", does: "Menyusun slides" },
  reviewer: { label: "Pemeriksa", does: "Memeriksa hasil" },
};

function AgentCard({ agent, selected, onSelect }: { agent: Agent; selected: boolean; onSelect: () => void }) {
  const { project } = useWorkspace();
  const runs = project.runs.filter((r) => r.agentId === agent.id);
  const current = runs.find((r) => r.state === "jalan"), queued = runs.filter((r) => r.state === "antre").length;
  return (
    <button type="button" aria-pressed={selected} onClick={onSelect}
      className={`flex size-full items-center gap-3 rounded-2xl p-3 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex-col sm:gap-1 sm:p-4 sm:text-center ${tints[agent.role]} ${selected ? "ring-2 ring-[var(--dot)]" : "opacity-85 hover:opacity-100"}`}>
      <Face role={agent.role} happy={!!current} className="size-16 sm:size-24" />
      <span className="min-w-0 sm:w-full"><span className="block truncate font-semibold">{agent.name}</span><span className="block text-sm text-foreground/75">{current ? "Sedang bekerja" : roleText[agent.role].does}{queued > 0 && `, ${queued} antre`}</span></span>
    </button>
  );
}

export function AgentRoom({ onView }: { onView: (id: string) => void }) {
  const { project, me, send, openResult } = useWorkspace();
  const [agentId, setAgentId] = useState(project.agents[0].id);
  const [target, setTarget] = useState("otomatis");
  const [prompt, setPrompt] = useState("");
  const agent = project.agents.find((a) => a.id === agentId) ?? project.agents[0];
  const runs = [...project.runs].reverse();
  const reads = agent.role === "reviewer";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const ok = await send({ type: "run.start", agentId: agent.id, prompt: prompt.trim(), outputId: reads || target === "otomatis" ? undefined : target });
    if (ok) setPrompt("");
  };

  return (
    <Page wide title="Agent" note="Pilih agent, lalu tulis yang kamu butuhkan. Seluruh tim bisa melihat prosesnya." actions={
      <FormDialog trigger={<Button variant="outline"><Plus /> Agent baru</Button>} title="Agent baru" description="Agent baru langsung bisa dipakai seluruh tim dan disebut di obrolan." submitLabel="Buat agent"
        onSubmit={(v) => send({ type: "agent.add", name: v.name, role: v.role as AgentRole, instruction: v.instruction })}
        fields={[
          { name: "name", label: "Nama", validate: (v) => (v.length < 2 ? "Beri nama, minimal 2 huruf." : undefined), render: (p) => <Input {...p} maxLength={30} autoComplete="off" placeholder="Misalnya: Peneliti pasar" /> },
          { name: "role", label: "Kemampuan", render: ({ id, name }) => <Select name={name} defaultValue="penulis"><SelectTrigger id={id}><SelectValue /></SelectTrigger><SelectContent>{(Object.keys(roleText) as AgentRole[]).map((r) => <SelectItem key={r} value={r}>{roleText[r].label}</SelectItem>)}</SelectContent></Select> },
          { name: "instruction", label: "Arahan", validate: (v) => (v ? undefined : "Tulis cara kerja yang kamu mau dari agent ini."), render: (p) => <Textarea {...p} rows={4} maxLength={1000} placeholder="Misalnya: selalu tulis dari sudut pandang pelanggan" /> },
        ]} />
    }>
      <div className="mb-5"><ViewTabs label="Bagian halaman Agent" items={agentTabs} value="agent" onView={onView} /></div>
      <ul className="grid gap-3 sm:grid-cols-4">{project.agents.map((a) => <li key={a.id}><AgentCard agent={a} selected={a.id === agent.id} onSelect={() => setAgentId(a.id)} /></li>)}</ul>

      <form onSubmit={submit} className="tile mt-4 p-3 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
        <div className="flex items-start justify-between gap-2 px-1 text-sm">
          <p><span className="font-semibold">{agent.name}</span> <span className="text-muted-foreground">{agent.instruction}</span></p>
          {me.role === "Ketua" && agent.id !== project.agents[0].id && <Button type="button" variant="ghost" size="icon-sm" aria-label={`Hapus agent ${agent.name}`} onClick={() => void send({ type: "agent.delete", agentId: agent.id })}><Trash2 /></Button>}
        </div>
        <Textarea aria-label={`Permintaan untuk ${agent.name}`} rows={3} maxLength={4000} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={reads ? "Misalnya: cek apakah angka di proposal dan slides sudah sama" : `Tulis yang perlu dikerjakan ${agent.name}`} className="mt-1 resize-none border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 dark:bg-transparent" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {reads ? <span className="px-1 text-sm text-muted-foreground">Memeriksa semua hasil</span> : (
            <Select value={target} onValueChange={setTarget}><SelectTrigger size="sm" aria-label="Hasil yang diubah"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="otomatis">Agent yang memilih</SelectItem>{project.outputs.map((o) => <SelectItem key={o.id} value={o.id}>Ubah {o.name}</SelectItem>)}</SelectContent></Select>
          )}
          <Button type="submit" disabled={!prompt.trim()}>Kirim ke {agent.name}</Button>
        </div>
      </form>

      <h2 className="mt-9 mb-1 font-semibold">Yang pernah diminta</h2>
      {runs.length === 0 && <p className="text-muted-foreground">Belum ada. Permintaan pertamamu akan muncul di sini.</p>}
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
