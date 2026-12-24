import { currentContent } from "@/shared";
import { ArrowUp, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { Button } from "../ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";

/** Permintaan fokus terakhir yang sudah dilayani, juga oleh kotak yang baru muncul bersama panelnya. */
let served = 0;
/** Satu-satunya kotak untuk bicara dengan agent. Dipakai di Beranda, halaman Agent, dan panel samping. */
export function AgentComposer({ large }: { large?: boolean }) {
  const { project, agent: desk } = useWorkspace();
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  // Di layar sentuh kotaknya tidak difokuskan sendiri, supaya papan ketik tidak menutupi isinya.
  useEffect(() => { if (desk.focus && served !== desk.focus && matchMedia("(pointer: fine)").matches) requestAnimationFrame(() => input.current?.focus()); served = desk.focus; }, [desk.focus]);
  const thread = large ? undefined : project.threads.find((t) => t.id === desk.thread);
  const agent = project.agents.find((a) => a.id === (desk.agentId || thread?.agentId)) ?? project.agents[0];
  const output = project.outputs.find((o) => o.id === desk.about?.outputId), unit = output?.units.find((u) => u.id === desk.about?.unitId);
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText("");
    if (!(await desk.ask(value))) setText(value);
  };
  return (
    <form onSubmit={submit} className="rounded-2xl border border-input bg-popover p-2 shadow-sm focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
      {output && <p className="mb-1 flex w-fit max-w-full items-center gap-1 rounded-full bg-ai py-0.5 pr-1 pl-3 text-[0.8125rem] text-ai-ink"><span className="truncate">{unit ? `${currentContent(unit).heading}, ${output.name}` : output.name}</span><button type="button" aria-label="Jangan kaitkan dengan dokumen ini" onClick={() => desk.setAbout(null)} className="grid size-6 shrink-0 place-items-center rounded-full outline-none hover:bg-ai-strong focus-visible:ring-3 focus-visible:ring-ring/50"><X className="size-3.5" /></button></p>}
      <Textarea ref={input} aria-label="Permintaan untuk agent" rows={1} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); } }}
        placeholder={thread ? "Lanjutkan obrolannya" : "Tanya atau minta apa saja"}
        className={`max-h-40 resize-none border-0 bg-transparent px-2 py-1.5 shadow-none focus-visible:ring-0 dark:bg-transparent ${large ? "min-h-16 text-base md:text-base" : "min-h-9"}`} />
      <div className="flex items-center justify-between gap-2">
        <Select value={agent.id} onValueChange={desk.setAgentId}>
          <SelectTrigger size="sm" aria-label="Agent yang mengerjakan" className="border-transparent bg-transparent px-2 shadow-none hover:bg-accent dark:bg-transparent"><SelectValue /></SelectTrigger>
          <SelectContent>{project.agents.map((a) => <SelectItem key={a.id} value={a.id}><ActorAvatar project={project} id={a.id} /> {a.name}</SelectItem>)}</SelectContent>
        </Select>
        <Button type="submit" size="icon-sm" aria-label="Kirim ke agent" disabled={!text.trim()}><ArrowUp /></Button>
      </div>
    </form>
  );
}
