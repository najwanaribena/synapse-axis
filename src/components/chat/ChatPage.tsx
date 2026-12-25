import { type Channel, channelName, nameOf } from "@/shared";
import { ArrowLeft, Hash, Headphones, Plus, Settings2, Sparkles, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useMedia } from "@/lib/useMedia";
import { type ChatProps, directThread, peopleOf, personOf, roomName, roomsOf, useUnread } from "@/state/chat";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { PresenceAvatar } from "../PresenceAvatar";
import { FormDialog, type FormField } from "../FormDialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Conversation } from "./Conversation";

type OnCall = (thread: string) => void;
const channelFields = (value?: Channel): FormField[] => [
  {
    name: "name",
    label: "Nama saluran",
    validate: (v) => (v.replace(/[^\p{L}\d]/gu, "").length < 2 ? "Beri nama, minimal 2 huruf." : undefined),
    render: (p) => (
      <Input
        {...p}
        defaultValue={value?.name}
        maxLength={30}
        autoComplete="off"
        placeholder="Misalnya: konsumsi"
      />
    ),
  },
];

/** Satu baris di daftar. `inside`: siapa yang sedang di room suaranya. */
function Room({
  active,
  icon,
  name,
  count,
  inside = [],
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  name: string;
  count: number;
  inside?: string[];
  onClick: () => void;
}) {
  const { project } = useWorkspace();
  return (
    <li>
      <button
        type="button"
        aria-current={active ? "true" : undefined}
        onClick={onClick}
        className={`flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[0.9375rem] outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=true]:bg-accent aria-[current=true]:font-semibold pointer-coarse:h-12 ${count ? "font-semibold" : ""}`}
      >
        <span className="grid w-6 shrink-0 place-items-center text-muted-foreground [&>svg]:size-4">
          {icon}
        </span>
        <span className="min-w-0 flex-1 truncate">{name}</span>
        {count > 0 && (
          <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
            {count}
            <span className="sr-only"> belum dibaca</span>
          </span>
        )}
      </button>
      {inside.length > 0 && (
        <ul aria-label={`Di room ${name}`} className="mb-1 ml-9 space-y-0.5">
          {inside.map((id) => (
            <li key={id} className="flex items-center gap-2 py-0.5 text-sm text-muted-foreground">
              <ActorAvatar project={project} id={id} size="sm" />
              <span className="truncate">{nameOf(project, id)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function RoomList({ place, go }: Pick<ChatProps, "place" | "go">) {
  const workspace = useWorkspace(),
    { project, send } = workspace,
    people = peopleOf(workspace);
  const { count } = useUnread();
  const room = (id: string, icon: ReactNode, name: string) => (
    <Room
      key={id}
      active={!place.list && place.thread === id}
      icon={icon}
      name={name}
      count={count(id)}
      inside={project.calls.find((c) => c.thread === id)?.people}
      onClick={() => go({ thread: id })}
    />
  );
  // Saluran yang baru dibuat langsung dibuka begitu datanya datang dari server.
  const [made, setMade] = useState(""),
    fresh = made && project.channels.find((c) => c.name === made)?.id;
  useEffect(() => {
    if (fresh) {
      setMade("");
      go({ thread: fresh });
    }
  }, [fresh]);
  return (
    <nav aria-label="Daftar obrolan" className="h-full overflow-y-auto p-3">
      <div className="flex h-9 items-center justify-between pr-1 pl-3">
        <h2 className="text-sm font-medium text-muted-foreground">Saluran</h2>
        <FormDialog
          trigger={
            <Button variant="ghost" size="icon-sm" aria-label="Saluran baru">
              <Plus />
            </Button>
          }
          title="Saluran baru"
          description="Satu saluran untuk satu topik. Semua anggota tim bisa membacanya."
          submitLabel="Buat saluran"
          fields={channelFields()}
          onSubmit={async (v) => {
            const ok = await send({ type: "channel.add", name: v.name });
            if (ok) setMade(channelName(v.name));
            return ok;
          }}
        />
      </div>
      <ul>{roomsOf(project).map((r) => room(r.id, <Hash aria-hidden />, r.name))}</ul>
      {people.length > 0 && (
        <>
          <h2 className="mt-4 flex h-9 items-center pl-3 text-sm font-medium text-muted-foreground">
            Pesan pribadi
          </h2>
          <ul>
            {people.map((m) =>
              room(
                directThread(m.id),
                <span className="block scale-75">
                  <PresenceAvatar id={m.id} />
                </span>,
                m.name,
              ),
            )}
          </ul>
        </>
      )}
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
      <FormDialog
        trigger={
          <Button variant="ghost" size="icon" aria-label={`Atur saluran ${channel.name}`}>
            <Settings2 />
          </Button>
        }
        title="Atur saluran"
        description="Nama baru langsung terlihat oleh seluruh tim."
        submitLabel="Simpan"
        fields={channelFields(channel)}
        onSubmit={(v) => send({ type: "channel.update", channelId: id, name: v.name })}
        danger={{
          label: "Hapus saluran",
          run: async () => {
            setAsking(true);
            return true;
          },
        }}
      />
      <FormDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Hapus #${channel.name}?`}
        description="Semua pesannya ikut terhapus dan tidak bisa dikembalikan."
        red
        submitLabel="Hapus"
        fields={[]}
        onSubmit={async () => {
          const ok = await send({ type: "channel.delete", channelId: id });
          if (ok) onGone();
          return ok;
        }}
      />
    </>
  );
}

export function ChatPage({ place, go, onOpenNotes, onCall }: ChatProps & { onCall: OnCall }) {
  const { project, me, send } = useWorkspace();
  const split = useMedia("(min-width: 1024px)"),
    three = useMedia("(min-width: 1360px)");
  const { thread, root } = place,
    name = roomName(project, thread);
  const call = project.calls.find((c) => c.thread === thread),
    joined = call?.people.includes(me.id);
  const helper = project.agents.find((a) => a.role === "umum") ?? project.agents[0];
  if (!split && place.list)
    return (
      <div className="h-full">
        <h1 className="sr-only">Obrolan</h1>
        <RoomList place={place} go={go} />
      </div>
    );
  return (
    <div className="flex h-full">
      {split && (
        <div className="w-60 shrink-0 border-r">
          <RoomList place={{ ...place, list: false }} go={go} />
        </div>
      )}
      {(!root || three) && (
        <section aria-label={name} className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-h-14 shrink-0 items-center gap-1 border-b px-3 py-1.5">
            {!split && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Kembali ke daftar obrolan"
                onClick={() => go({ thread, list: true })}
              >
                <ArrowLeft />
              </Button>
            )}
            <div className="min-w-0 flex-1 px-1">
              <h1 className="truncate text-base font-semibold">{name}</h1>
              {personOf(thread) && (
                <p className="truncate text-xs text-muted-foreground">
                  Hanya kalian berdua yang bisa membaca
                </p>
              )}
            </div>
            {helper && !personOf(thread) && (
              <Button
                variant="ghost"
                aria-label="Ringkas obrolan"
                onClick={() =>
                  void send({ type: "message.send", thread, text: `@${helper.handle} ringkas obrolan ini` })
                }
              >
                <Sparkles />
                <span className="max-sm:hidden">Ringkas</span>
              </Button>
            )}
            <ChannelSettings key={thread} id={thread} onGone={() => go({ thread: "grup", list: true })} />
            {!joined && !call && !personOf(thread) && (
              <Button variant="ghost" onClick={() => onCall(thread)}>
                <Headphones /> Masuk room
              </Button>
            )}
          </div>
          {call && !joined && (
            <div className="flex shrink-0 items-center gap-3 border-b bg-accent px-4 py-2 text-sm">
              <span className="flex -space-x-1.5">
                {call.people.slice(0, 4).map((id) => (
                  <ActorAvatar key={id} project={project} id={id} />
                ))}
              </span>
              <span className="min-w-0 flex-1 truncate">
                {new Intl.ListFormat("id").format(call.people.map((id) => nameOf(project, id)))} di room
              </span>
              <Button size="sm" onClick={() => onCall(thread)}>
                Gabung
              </Button>
            </div>
          )}
          <Conversation thread={thread} go={go} onOpenNotes={onOpenNotes} />
        </section>
      )}
      {root && (
        <section
          aria-label="Balasan pesan"
          className={three ? "flex w-90 shrink-0 flex-col border-l" : "flex min-w-0 flex-1 flex-col"}
        >
          <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3">
            {three ? (
              <h2 className="px-1 font-semibold">Balasan</h2>
            ) : (
              <Button variant="ghost" onClick={() => go({ thread })}>
                <ArrowLeft /> {name}
              </Button>
            )}
            {three && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Tutup balasan"
                onClick={() => go({ thread })}
              >
                <X />
              </Button>
            )}
          </div>
          <Conversation thread={thread} root={root} go={go} onOpenNotes={onOpenNotes} />
        </section>
      )}
    </div>
  );
}
