import { type Channel, channelName, findAgent, isChannel, nameOf, type Project } from "@/shared";
import { ArrowLeft, Bot, ChevronRight, Hash, Phone, Plus, Settings2, Sparkles, Video, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useMedia } from "@/lib/useMedia";
import { type ChatProps, roomName, roomsOf, useUnread } from "@/state/chat";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { FormDialog, type FormField } from "../FormDialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Conversation } from "./Conversation";

type OnCall = (thread: string, camera: boolean) => void;
const NONE = "-";
const channelFields = (project: Project, value?: Channel): FormField[] => [nameField(value?.name), {
  name: "agentId", label: "Yang menjawab otomatis", render: ({ id, name }) => <Select name={name} defaultValue={value?.agentId && findAgent(project, value.agentId) ? value.agentId : NONE}><SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value={NONE}>Tidak ada, agent dipanggil dengan @</SelectItem>{project.agents.map((a) => <SelectItem key={a.id} value={a.id}><ActorAvatar project={project} id={a.id} /> {a.name}</SelectItem>)}</SelectContent></Select>,
}];
const agentOf = (v: Record<string, string>) => (v.agentId === NONE ? undefined : v.agentId);
const nameField = (value = ""): FormField => ({ name: "name", label: "Nama saluran", validate: (v) => (v.replace(/[^\p{L}\d]/gu, "").length < 2 ? "Beri nama, minimal 2 huruf." : undefined), render: (p) => <Input {...p} defaultValue={value} maxLength={30} autoComplete="off" placeholder="Misalnya: konsumsi" /> });

function Room({ active, icon, name, count, busy, onClick }: { active: boolean; icon: ReactNode; name: string; count: number; busy?: number; onClick: () => void }) {
  return (
    <li><button type="button" aria-current={active ? "true" : undefined} onClick={onClick} className={`flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[0.9375rem] outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=true]:bg-accent aria-[current=true]:font-semibold pointer-coarse:h-12 ${count ? "font-semibold" : ""}`}>
      <span className="grid w-6 shrink-0 place-items-center text-muted-foreground [&>svg]:size-4">{icon}</span><span className="min-w-0 flex-1 truncate">{name}</span>
      {!!busy && <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-[#1f7a48] dark:text-[#6fd39b]"><Phone aria-hidden className="size-3.5" />{busy}<span className="sr-only"> orang sedang call</span></span>}
      {count > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">{count}<span className="sr-only"> belum dibaca</span></span>}
    </button></li>
  );
}

function RoomList({ place, go }: Pick<ChatProps, "place" | "go">) {
  const { project, me, send } = useWorkspace();
  const { count } = useUnread();
  const room = (id: string, icon: ReactNode, name: string, unread = count(id)) => <Room key={id} active={!place.list && place.thread === id} icon={icon} name={name} count={unread} busy={project.calls.find((c) => c.thread === id)?.people.length} onClick={() => go({ thread: id })} />;
  const others = project.members.filter((m) => m.id !== me.id);
  // Saluran yang baru dibuat langsung dibuka begitu datanya datang dari server.
  const [made, setMade] = useState(""), fresh = made && project.channels.find((c) => c.name === made)?.id;
  useEffect(() => { if (fresh) { setMade(""); go({ thread: fresh }); } }, [fresh]);
  return (
    <nav aria-label="Daftar obrolan" className="h-full overflow-y-auto p-3">
      <div className="flex h-9 items-center justify-between pr-1 pl-3"><h2 className="text-sm font-medium text-muted-foreground">Saluran</h2>
        <FormDialog trigger={<Button variant="ghost" size="icon-sm" aria-label="Saluran baru"><Plus /></Button>} title="Saluran baru" description="Satu saluran untuk satu topik. Semua anggota tim bisa membacanya." submitLabel="Buat saluran" fields={channelFields(project)} onSubmit={async (v) => { const ok = await send({ type: "channel.add", name: v.name, agentId: agentOf(v) }); if (ok) setMade(channelName(v.name)); return ok; }} />
      </div>
      <ul>{roomsOf(project).map((r) => room(r.id, r.agentId && findAgent(project, r.agentId) ? <ActorAvatar project={project} id={r.agentId} /> : <Hash aria-hidden />, r.name))}</ul>
      <h2 className="flex h-9 items-end px-3 pb-1 text-sm font-medium text-muted-foreground">Dengan agent</h2>
      <ul>{room(me.id, project.agents[0] ? <ActorAvatar project={project} id={project.agents[0].id} /> : <Bot aria-hidden />, roomName(project, me.id, me.id))}</ul>
      {others.length > 0 && <details className="group mt-1" open={others.some((m) => m.id === place.thread) || undefined}>
        <summary className="flex h-10 cursor-pointer list-none items-center gap-2.5 rounded-xl px-3 text-[0.9375rem] text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"><span className="grid w-6 place-items-center"><ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" /></span>Punya anggota lain</summary>
        <ul>{others.map((m) => room(m.id, <ActorAvatar project={project} id={m.id} />, m.name, 0))}</ul>
      </details>}
    </nav>
  );
}

function ChannelSettings({ id, onGone }: { id: string; onGone: () => void }) {
  const { project, me, send } = useWorkspace();
  const [asking, setAsking] = useState(false);
  const channel = project.channels.find((c) => c.id === id);
  if (!channel || (channel.createdBy !== me.id && me.role !== "Ketua")) return null;
  return (
    <>
      <FormDialog trigger={<Button variant="ghost" size="icon" aria-label={`Atur saluran ${channel.name}`}><Settings2 /></Button>} title="Atur saluran" description="Nama baru langsung terlihat oleh seluruh tim." submitLabel="Simpan" fields={channelFields(project, channel)}
        onSubmit={(v) => send({ type: "channel.update", channelId: id, name: v.name, agentId: agentOf(v) })} danger={{ label: "Hapus saluran", run: async () => { setAsking(true); return true; } }} />
      <FormDialog open={asking} onOpenChange={setAsking} title={`Hapus #${channel.name}?`} description="Semua pesannya ikut terhapus dan tidak bisa dikembalikan." red submitLabel="Hapus" fields={[]}
        onSubmit={async () => { const ok = await send({ type: "channel.delete", channelId: id }); if (ok) onGone(); return ok; }} />
    </>
  );
}

export function ChatPage({ place, go, onOpenNotes, onCall }: ChatProps & { onCall: OnCall }) {
  const { project, me, send } = useWorkspace();
  const split = useMedia("(min-width: 1024px)"), three = useMedia("(min-width: 1360px)");
  const { thread, root } = place, name = roomName(project, thread, me.id), channel = isChannel(project, thread);
  const call = project.calls.find((c) => c.thread === thread), joined = call?.people.includes(me.id);
  const host = findAgent(project, project.channels.find((c) => c.id === thread)?.agentId ?? "");
  const helper = project.agents.find((a) => a.role === "umum") ?? project.agents[0];
  if (!split && place.list) return <div className="h-full"><h1 className="sr-only">Obrolan</h1><RoomList place={place} go={go} /></div>;
  return (
    <div className="flex h-full">
      {split && <div className="w-60 shrink-0 border-r"><RoomList place={{ ...place, list: false }} go={go} /></div>}
      {(!root || three) && (
        <section aria-label={name} className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-h-14 shrink-0 items-center gap-1 border-b px-3 py-1.5">
            {!split && <Button variant="ghost" size="icon" aria-label="Kembali ke daftar obrolan" onClick={() => go({ thread, list: true })}><ArrowLeft /></Button>}
            <div className="min-w-0 flex-1 px-1"><h1 className="truncate text-base font-semibold">{name}</h1>{(!channel || host) && <p className="truncate text-xs text-muted-foreground">{host ? `Dijawab ${host.name}, tanpa perlu @` : "Bisa dibaca seluruh tim"}</p>}</div>
            {channel && <>
              {helper && <Button variant="ghost" aria-label="Ringkas obrolan" onClick={() => void send({ type: "message.send", thread, text: `@${helper.handle} ringkas obrolan ini` })}><Sparkles /><span className="max-sm:hidden">Ringkas</span></Button>}
              <ChannelSettings key={thread} id={thread} onGone={() => go({ thread: "grup", list: true })} />
              {!joined && !call && <><Button variant="ghost" size="icon" aria-label="Mulai call" onClick={() => onCall(thread, false)}><Phone /></Button><Button variant="ghost" size="icon" aria-label="Mulai video call" onClick={() => onCall(thread, true)}><Video /></Button></>}
            </>}
          </div>
          {call && !joined && (
            <div className="flex shrink-0 items-center gap-3 border-b bg-accent px-4 py-2 text-sm">
              <span className="flex -space-x-1.5">{call.people.slice(0, 4).map((id) => <ActorAvatar key={id} project={project} id={id} />)}</span>
              <span className="min-w-0 flex-1 truncate">{new Intl.ListFormat("id").format(call.people.map((id) => nameOf(project, id)))} sedang call</span><Button size="sm" onClick={() => onCall(thread, false)}>Gabung</Button>
            </div>
          )}
          <Conversation thread={thread} go={go} onOpenNotes={onOpenNotes} />
        </section>
      )}
      {root && (
        <section aria-label="Balasan pesan" className={three ? "flex w-90 shrink-0 flex-col border-l" : "flex min-w-0 flex-1 flex-col"}>
          <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3">
            {three ? <h2 className="px-1 font-semibold">Balasan</h2> : <Button variant="ghost" onClick={() => go({ thread })}><ArrowLeft /> {name}</Button>}
            {three && <Button variant="ghost" size="icon-sm" aria-label="Tutup balasan" onClick={() => go({ thread })}><X /></Button>}
          </div>
          <Conversation thread={thread} root={root} go={go} onOpenNotes={onOpenNotes} />
        </section>
      )}
    </div>
  );
}
