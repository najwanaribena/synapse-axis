import { isActive } from "@/shared";
import { ArrowUp, X } from "lucide-react";
import { type FormEvent, useState } from "react";
import { ideasFor } from "@/state/demoAnswers";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { RunCard } from "./RunCard";
import { Button } from "./ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";

/** Kotak permintaan utama. Prosesnya tampil di tempat yang sama, jadi pengguna tidak perlu mencari jawabannya. */
export function AskBar({ outputId, large }: { outputId?: string; large?: boolean }) {
  const { project, me, mode, send, openResult } = useWorkspace();
  const output = project.outputs.find((o) => o.id === outputId);
  const suited = output && project.agents.find((a) => a.role === (output.type === "doc" ? "penulis" : "desainer"));
  const [agentId, setAgentId] = useState((suited ?? project.agents[0]).id);
  const [text, setText] = useState("");
  const [dismissed, setDismissed] = useState("");
  const [since] = useState(Date.now);
  const agent = project.agents.find((a) => a.id === agentId) ?? project.agents[0];
  const run = project.runs.filter((r) => (!outputId || r.outputId === outputId) && (isActive(r) || (r.endedAt ?? 0) >= since)).at(-1);

  const ask = async (prompt: string) => {
    if (!prompt) return;
    setText("");
    const ok = await send(outputId ? { type: "run.start", agentId: agent.id, prompt, outputId } : { type: "message.send", thread: "grup", text: `@${agent.handle} ${prompt}` });
    if (!ok) setText(prompt);
  };
  const submit = (e?: FormEvent) => { e?.preventDefault(); void ask(text.trim()); };
  const filled = project.outputs.some((o) => o.units.length > 0);
  const ideas = output?.type === "slides" ? ["Tambah slide tentang risiko"] : mode === "demo" ? project.id !== "hackathon" ? ideasFor(project) : ["Tulis bagian risiko", "Apa saja yang tertahan?", "Bagi persiapan jadi tugas"] : filled ? ["Tulis bagian risiko", ...(outputId ? ["Periksa bahasanya"] : ["Bagi persiapan jadi tugas"])] : [];

  return (
    <div className="w-full">
      {run && run.id !== dismissed && (
        <div className="arrive mb-2 flex gap-3 rounded-xl border bg-popover p-3 text-sm shadow-sm">
          <ActorAvatar project={project} id={run.agentId} />
          <div className="max-h-80 min-w-0 flex-1 overflow-y-auto"><RunCard project={project} run={run} me={me.id} onOpen={openResult} onCancel={(runId) => void send({ type: "run.cancel", runId })} /></div>
          {!isActive(run) && <Button variant="ghost" size="icon-xs" aria-label="Tutup jawaban" onClick={() => setDismissed(run.id)}><X /></Button>}
        </div>
      )}
      <form onSubmit={submit} className="rounded-2xl border border-input bg-popover p-2 shadow-sm focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
        <Textarea aria-label="Permintaan untuk AI" rows={1} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
          placeholder={output ? `Minta perubahan ke ${output.name}` : (project.id === "hackathon" ? "Misalnya: tulis bagian risiko di proposal" : "Tanya sesuatu, atau minta dibuatkan draf")}
          className={`max-h-40 resize-none border-0 bg-transparent px-2 py-1.5 shadow-none focus-visible:ring-0 dark:bg-transparent ${large ? "min-h-16 text-base md:text-base" : "min-h-9"}`} />
        <div className="flex items-center justify-between gap-2">
          <Select value={agent.id} onValueChange={setAgentId}>
            <SelectTrigger size="sm" aria-label="Agent yang mengerjakan" className="border-transparent bg-transparent px-2 shadow-none hover:bg-accent dark:bg-transparent"><SelectValue /></SelectTrigger>
            <SelectContent>{project.agents.map((a) => <SelectItem key={a.id} value={a.id}><ActorAvatar project={project} id={a.id} /> {a.name}</SelectItem>)}</SelectContent>
          </Select>
          <Button type="submit" size="icon-sm" aria-label="Kirim permintaan" disabled={!text.trim()}><ArrowUp /></Button>
        </div>
      </form>
      {large && ideas.length > 0 && <ul aria-label="Contoh permintaan" className="mt-3 flex flex-wrap gap-2">{ideas.map((idea) => <li key={idea}><Button variant="outline" size="sm" onClick={() => void ask(idea)}>{idea}</Button></li>)}</ul>}
    </div>
  );
}
