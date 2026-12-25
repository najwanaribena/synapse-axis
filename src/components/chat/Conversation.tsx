import { type Message, nameOf, type Project } from "@/shared";
import { AtSign, BookmarkPlus, Ellipsis, ListPlus, MessageSquareReply, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { timeAgo } from "@/lib/dates";
import { type ChatProps, personOf, roomName, useMarkRead } from "@/state/chat";
import { usePresence } from "@/state/presence";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { ThreadLink } from "../agent/ThreadLink";
import { PresenceAvatar } from "../PresenceAvatar";
import { PromptBox } from "../PromptBox";
import { Prose } from "../Prose";
import { RunCard } from "../RunCard";
import { NewTask } from "../tasks/NewTask";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { SaveNote } from "../SaveNote";

const firstName = (name: string) => name.split(" ")[0].toLowerCase();

/** Sebutan yang dikenal diberi warna, supaya terlihat siapa yang dipanggil. */
function Text({ project, text }: { project: Project; text: string }) {
  const known = new Set([
    ...project.agents.map((a) => a.handle),
    ...project.members.map((m) => firstName(m.name)),
  ]);
  return (
    <p className="leading-relaxed break-words whitespace-pre-line">
      {text.split(/(@[\p{L}\d-]+)/u).map((part, i) =>
        part[0] === "@" && known.has(part.slice(1).toLowerCase()) ? (
          <span key={i} className="rounded-md bg-accent px-1 font-medium text-ai-ink">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </p>
  );
}

interface ItemProps {
  message: Message;
  /** Di saluran, pesan sendiri di kanan. Di thread agent, semua orang di kanan dan agent di kiri. */ right?: boolean;
  replies?: Message[];
  onReply?: () => void;
  onSave: (text: string) => void;
  onTask: (text: string) => void;
}

/** Satu pesan, di saluran maupun di thread agent. */
export function MessageItem({ message, right, replies = [], onReply, onSave, onTask }: ItemProps) {
  const { project, me, send } = useWorkspace(),
    { status } = usePresence()(message.from);
  const run = message.runId ? project.runs.find((r) => r.id === message.runId) : undefined;
  if (message.event)
    return (
      <li className="text-center text-sm text-muted-foreground">
        {message.text} · {timeAgo(message.at)}
      </li>
    );
  const asked = run && !project.messages.some((m) => m.text === run.prompt && m.thread === message.thread);
  const content = (message.text || (run?.state === "selesai" ? run.reply : "")).replace(/^@\S+\s+/, "");
  const name = nameOf(project, message.from),
    canDelete = message.from === me.id || (me.role === "Ketua" && !personOf(message.thread));
  return (
    <li className={`group/item flex gap-3 text-[0.9375rem] ${right ? "flex-row-reverse" : ""}`}>
      <PresenceAvatar id={message.from} />
      <div className={right ? "flex max-w-[80%] min-w-0 flex-col items-end" : "min-w-0 flex-1"}>
        <div className={`flex min-h-7 max-w-full items-center gap-2 ${right ? "flex-row-reverse" : ""}`}>
          <span className="truncate font-semibold">{name}</span>
          {status && (
            <span title={status.text} className="-ml-0.5 shrink-0 text-sm">
              {status.emoji}
              <span className="sr-only"> {status.text}</span>
            </span>
          )}
          <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(message.at)}</span>
          {content && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Tindakan untuk pesan ${name}: ${content.slice(0, 40)}`}
                  className={`text-muted-foreground pointer-coarse:size-9 ${right ? "" : "ml-auto"}`}
                >
                  <Ellipsis />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align={right ? "start" : "end"} className="w-52">
                {onReply && (
                  <DropdownMenuItem onSelect={onReply}>
                    <MessageSquareReply /> Balas
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => onTask(content)}>
                  <ListPlus /> Jadikan tugas
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onSave(content)}>
                  <BookmarkPlus /> Simpan ke Catatan
                </DropdownMenuItem>
                {canDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => void send({ type: "message.delete", messageId: message.id })}
                    >
                      <Trash2 /> Hapus pesan
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {asked && (
          <p className="mb-1 line-clamp-2 border-l-2 pl-2.5 text-sm text-muted-foreground">
            {nameOf(project, run.requestedBy)}: {run.prompt}
          </p>
        )}
        {message.quote && (
          <blockquote
            aria-label="Teks yang diblok"
            className="mb-1 line-clamp-3 max-w-full border-l-2 border-ai-ink/40 pl-2.5 text-sm whitespace-pre-line text-muted-foreground"
          >
            {message.quote}
          </blockquote>
        )}
        {run && <RunCard run={run} />}
        {message.text &&
          (project.agents.some((a) => a.id === message.from) ? (
            <Prose className="leading-relaxed">{message.text}</Prose>
          ) : right ? (
            <div className="mt-0.5 max-w-full rounded-2xl rounded-tr-md bg-accent px-3.5 py-2 [&_span]:bg-transparent [&_span]:px-0">
              <Text project={project} text={message.text} />
            </div>
          ) : (
            <Text project={project} text={message.text} />
          ))}
        {message.opens && <ThreadLink id={message.opens} />}
        {replies.length > 0 && onReply && (
          <button
            type="button"
            onClick={onReply}
            className="mt-1.5 -ml-1.5 flex max-w-full items-center gap-2 rounded-full py-1 pr-3 pl-1.5 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex shrink-0 -space-x-1.5">
              {[...new Set(replies.map((r) => r.from))].slice(0, 3).map((id) => (
                <ActorAvatar key={id} project={project} id={id} />
              ))}
            </span>
            <span className="shrink-0 font-semibold text-ai-ink">{replies.length} balasan</span>
            <span className="truncate text-muted-foreground">{timeAgo(replies.at(-1)!.at)}</span>
          </button>
        )}
      </div>
    </li>
  );
}

function Composer({ thread, root, placeholder }: { thread: string; root?: string; placeholder: string }) {
  const { project, me, send } = useWorkspace();
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const mention = (handle: string) => {
    setText((t) => `${t}${t && !/\s$/.test(t) ? " " : ""}@${handle} `);
    requestAnimationFrame(() => input.current?.focus());
  };
  return (
    <div className="shrink-0 p-3">
      <PromptBox
        input={input}
        label={root ? "Balasan" : "Pesan"}
        placeholder={placeholder}
        sendLabel="Kirim"
        text={text}
        onText={setText}
        onSend={(value) => send({ type: "message.send", thread, text: value, replyTo: root })}
        left={
          !personOf(thread) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Sebut orang atau agent"
                  title="Sebut"
                >
                  <AtSign />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-52"
                onCloseAutoFocus={(e) => e.preventDefault()}
              >
                {project.agents.map((a) => (
                  <DropdownMenuItem key={a.id} onSelect={() => mention(a.handle)}>
                    <ActorAvatar project={project} id={a.id} /> {a.name}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                {project.members
                  .filter((m) => m.id !== me.id)
                  .map((m) => (
                    <DropdownMenuItem key={m.id} onSelect={() => mention(firstName(m.name))}>
                      <ActorAvatar project={project} id={m.id} /> {m.name}
                    </DropdownMenuItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />
    </div>
  );
}

/** Menjadikan pesan tugas atau catatan. `room` disebut di keterangannya. */
export function useMessageActions(
  room: string,
  onOpenNotes?: () => void,
): { actions: Pick<ItemProps, "onSave" | "onTask">; dialogs: ReactNode } {
  const [saving, setSaving] = useState<string | null>(null),
    [task, setTask] = useState<string | null>(null),
    { follow } = useWorkspace();
  return {
    actions: { onSave: setSaving, onTask: setTask },
    dialogs: (
      <>
        {saving !== null && (
          <SaveNote
            text={saving}
            onClose={() => setSaving(null)}
            onOpenNotes={onOpenNotes ?? follow({ text: "", view: "catatan" })!}
          />
        )}
        {task !== null && (
          <NewTask
            open
            onOpenChange={(open) => {
              if (!open) setTask(null);
            }}
            title={task.split("\n")[0].slice(0, 120)}
            description={`Dari obrolan ${room}:\n${task}`.slice(0, 4000)}
          />
        )}
      </>
    ),
  };
}

/** Isi satu saluran, atau balasan dari satu pesan kalau `root` diisi. Dipakai halaman Obrolan dan panel samping. */
export function Conversation({
  thread,
  root,
  go,
  onOpenNotes,
}: { thread: string; root?: string } & Pick<ChatProps, "go" | "onOpenNotes">) {
  const { project, me } = useWorkspace(),
    room = roomName(project, thread),
    { actions, dialogs } = useMessageActions(room, onOpenNotes);
  const list = useRef<HTMLOListElement>(null);
  const all = project.messages.filter((m) => m.thread === thread),
    first = root && all.find((m) => m.id === root);
  const shown = all.filter((m) => m.replyTo === root);
  useMarkRead(thread);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [thread, root, shown.length]);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ol
        ref={list}
        aria-live="polite"
        aria-label={root ? "Balasan" : `Pesan di ${room}`}
        className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4"
      >
        {first && (
          <>
            <MessageItem message={first} right={first.from === me.id} {...actions} />
            <li className="border-b pb-2 text-sm text-muted-foreground">
              {shown.length ? `${shown.length} balasan` : "Belum ada balasan"}
            </li>
          </>
        )}
        {!root && shown.length === 0 && (
          <li className="text-sm text-muted-foreground">
            {personOf(thread)
              ? `Belum ada pesan dengan ${room}. Anggota lain dan agent tidak bisa membacanya.`
              : `Belum ada obrolan di ${room}. Tulis ke tim, atau sebut @${project.agents[0].handle} untuk memulai thread dengan agent.`}
          </li>
        )}
        {shown.map((m) => (
          <MessageItem
            key={m.id}
            message={m}
            right={m.from === me.id}
            replies={root ? undefined : all.filter((r) => r.replyTo === m.id)}
            onReply={!root && !personOf(thread) ? () => go({ thread, root: m.id }) : undefined}
            {...actions}
          />
        ))}
      </ol>
      <Composer
        key={`${thread}${root ?? ""}`}
        thread={thread}
        root={root}
        placeholder={root ? "Tulis balasan" : `Tulis ke ${room}`}
      />
      {dialogs}
    </div>
  );
}
