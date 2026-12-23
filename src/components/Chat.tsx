import { type Message, nameOf } from "@/shared";
import { ArrowUp, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { timeAgo } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { RunCard } from "./RunCard";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";

function Item({ message }: { message: Message }) {
  const { project, me, send, openResult } = useWorkspace();
  const run = message.runId ? project.runs.find((r) => r.id === message.runId) : undefined;
  if (message.from === me.id) return <li className="ml-10 flex justify-end text-sm"><p className="rounded-2xl bg-secondary px-3.5 py-2 leading-relaxed break-words whitespace-pre-line">{message.text}</p></li>;
  const asked = run && !project.messages.some((m) => m.text === run.prompt && m.thread === message.thread);
  return (
    <li className="flex gap-2.5 text-sm">
      <ActorAvatar project={project} id={message.from} />
      <div className="min-w-0 flex-1">
        <p className="leading-6"><span className="font-semibold">{nameOf(project, message.from)}</span> <span className="text-xs text-muted-foreground">{timeAgo(message.at)}</span></p>
        {asked && <p className="mb-1 line-clamp-2 border-l-2 pl-2.5 text-muted-foreground">{nameOf(project, run.requestedBy)}: {run.prompt}</p>}
        {run && <RunCard project={project} run={run} me={me.id} onOpen={openResult} onCancel={(runId) => void send({ type: "run.cancel", runId })} />}
        {message.text && <p className="leading-relaxed break-words whitespace-pre-line">{message.text}</p>}
      </div>
    </li>
  );
}

export function Chat({ onClose }: { onClose: () => void }) {
  const { project, me, send } = useWorkspace();
  const [thread, setThread] = useState("grup");
  const [text, setText] = useState("");
  const list = useRef<HTMLOListElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const messages = project.messages.filter((m) => m.thread === thread);
  const lastRun = project.runs.find((r) => r.id === messages.at(-1)?.runId);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [thread, messages.length, lastRun?.steps.length, lastRun?.state]);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText("");
    if (!(await send({ type: "message.send", thread, text: value }))) setText(value);
  };
  const mention = (handle: string) => { setText((t) => `@${handle} ${t.replace(/^@\S+\s*/, "")}`); requestAnimationFrame(() => input.current?.focus()); };

  return (
    <section aria-label="Obrolan" className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center justify-between px-3">
        <Select value={thread} onValueChange={setThread}>
          <SelectTrigger size="sm" aria-label="Pilih thread" className="border-transparent bg-transparent font-medium shadow-none hover:bg-accent"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="grup">Obrolan grup</SelectItem>
            {project.members.map((m) => <SelectItem key={m.id} value={m.id}>Thread {m.name}{m.id === me.id ? " (kamu)" : ""}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="ghost" size="icon-sm" aria-label="Tutup obrolan" onClick={onClose}><X /></Button>
      </div>
      <ol ref={list} aria-live="polite" className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
        {messages.length === 0 && <li className="text-sm text-muted-foreground">{thread === "grup" ? "Belum ada obrolan. Tulis ke tim, atau sebut @synapse untuk meminta sesuatu ke AI." : "Semua pesan di thread ini langsung dikerjakan Synapse. Anggota lain bisa ikut membaca."}</li>}
        {messages.map((m) => <Item key={m.id} message={m} />)}
      </ol>
      <form className="p-3" onSubmit={submit}>
        <div className="rounded-2xl border border-input bg-background p-2 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
          <Textarea ref={input} aria-label="Pesan" rows={2} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); } }}
            placeholder={thread === "grup" ? "Tulis ke tim, atau @synapse" : "Minta sesuatu ke Synapse"}
            className="max-h-40 min-h-12 resize-none border-0 bg-transparent px-2 py-1 shadow-none focus-visible:ring-0 dark:bg-transparent" />
          <div className="flex items-center justify-between">
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="sm" className="text-muted-foreground">@ Agent</Button></DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48" onCloseAutoFocus={(e) => e.preventDefault()}>
                {project.agents.map((a) => <DropdownMenuItem key={a.id} onSelect={() => mention(a.handle)}><ActorAvatar project={project} id={a.id} /> {a.name}</DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button type="submit" size="icon-sm" aria-label="Kirim" disabled={!text.trim()}><ArrowUp /></Button>
          </div>
        </div>
      </form>
    </section>
  );
}
