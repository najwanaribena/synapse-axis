import { currentContent } from "@/shared";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { PromptBox } from "../PromptBox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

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
  return (
    <PromptBox input={input} label="Permintaan untuk agent" placeholder={thread ? "Lanjutkan di sini" : "Tanya apa saja"} sendLabel="Kirim ke agent" text={text} onText={setText} onSend={desk.ask} large={large} voice
      top={output && <p className="mb-1 ml-1 flex w-fit max-w-full items-center gap-1 rounded-full bg-ai py-0.5 pr-1 pl-3 text-[0.8125rem] text-ai-ink"><span className="truncate">{unit ? `${currentContent(unit).heading}, ${output.name}` : output.name}</span><button type="button" aria-label="Jangan kaitkan dengan dokumen ini" onClick={() => desk.setAbout(null)} className="grid size-6 shrink-0 place-items-center rounded-full outline-none hover:bg-ai-strong focus-visible:ring-3 focus-visible:ring-ring/50"><X className="size-3.5" /></button></p>}
      left={<Select value={agent.id} onValueChange={desk.setAgentId}>
        <SelectTrigger aria-label={`Agent yang mengerjakan: ${agent.name}`} className="h-9 border-transparent bg-transparent px-2 shadow-none hover:bg-accent dark:bg-transparent"><SelectValue><ActorAvatar project={project} id={agent.id} /><span className={large ? "" : "hidden @sm:inline"}>{agent.name}</span></SelectValue></SelectTrigger>
        <SelectContent>{project.agents.map((a) => <SelectItem key={a.id} value={a.id}><ActorAvatar project={project} id={a.id} /> {a.name}</SelectItem>)}</SelectContent>
      </Select>} />
  );
}
