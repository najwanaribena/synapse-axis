import { isActive, type Thread } from "@/shared";
import { useEffect, useRef } from "react";
import { timeAgo } from "@/lib/dates";
import { lastAt, useMarkRead, useUnread } from "@/state/chat";
import { ideasFor } from "@/state/ideas";
import { useWorkspace } from "@/state/workspace";
import { MessageItem, useMessageActions } from "../chat/Conversation";
import { Face } from "../landing/Face";
import { Button } from "../ui/button";
import { AgentComposer } from "./AgentComposer";

/** Thread terbaru di atas. Titik biru berarti ada yang baru sejak terakhir dibuka. */
export function ThreadList({ limit, active }: { limit?: number; active?: string }) {
  const { project, agent } = useWorkspace(),
    { fresh } = useUnread();
  const threads = [...project.threads]
    .sort((a, b) => lastAt(project, b.id) - lastAt(project, a.id))
    .slice(0, limit);
  if (!threads.length)
    return (
      <p className="px-3 py-2 text-sm text-muted-foreground">
        Belum ada thread. Yang pertama muncul setelah kamu meminta sesuatu.
      </p>
    );
  return (
    <ul>
      {threads.map((t) => {
        const run = project.runs.findLast((r) => r.thread === t.id),
          working = run && isActive(run),
          unread = t.id !== active && fresh(t.id);
        return (
          <li key={t.id}>
            <button
              type="button"
              aria-current={t.id === active ? "true" : undefined}
              onClick={() => agent.open(t.id)}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=true]:bg-accent pointer-coarse:min-h-12"
            >
              <span className="min-w-0 flex-1">
                <span
                  className={`block truncate text-[0.9375rem] ${unread || t.id === active ? "font-semibold" : ""}`}
                >
                  {t.title}
                </span>
                <span
                  className={`block truncate text-[0.8125rem] ${working ? "shimmer font-medium" : run?.asks?.length ? "font-medium text-ai-ink" : "text-muted-foreground"}`}
                >
                  {working
                    ? "Sedang bekerja"
                    : run?.asks?.length
                      ? "Perlu izin"
                      : timeAgo(lastAt(project, t.id))}
                </span>
              </span>
              {unread && (
                <span className="size-2 shrink-0 rounded-full bg-primary">
                  <span className="sr-only">Ada yang baru</span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Layar sebelum thread dimulai. `recent` menampilkan thread sebelumnya, untuk panel yang tidak punya daftar di sampingnya. */
function Start({ recent }: { recent?: boolean }) {
  const { project, agent } = useWorkspace(),
    output = project.outputs.find((o) => o.id === agent.about?.outputId);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className={`mx-auto w-full max-w-2xl px-4 ${recent ? "pt-6" : "my-auto pt-4 pb-10"}`}>
        <Face role="umum" className={recent ? "size-16" : "mx-auto size-24"} />
        <h1
          className={recent ? "mt-2 text-xl font-semibold" : "mt-2 text-center text-[1.75rem] leading-tight"}
        >
          Mau dikerjakan apa?
        </h1>
        <p className={`mt-1 mb-4 text-pretty text-muted-foreground ${recent ? "text-sm" : "text-center"}`}>
          Agent bisa membaca dan mengubah tugas, dokumen, catatan, dan jadwal. Seluruh tim bisa melihat dan
          ikut menulis di sini.
        </p>
        <AgentComposer />
        <ul
          aria-label="Contoh permintaan"
          className={`mt-3 flex flex-wrap gap-2 ${recent ? "" : "justify-center"}`}
        >
          {ideasFor(project, output).map((idea) => (
            <li key={idea}>
              <Button variant="outline" size="sm" onClick={() => void agent.ask(idea)}>
                {idea}
              </Button>
            </li>
          ))}
        </ul>
      </div>
      {recent && project.threads.length > 0 && (
        <section aria-labelledby="thread-lama" className="mt-7 px-2 pb-4">
          <h2 id="thread-lama" className="px-3 pb-1 text-sm font-medium text-muted-foreground">
            Thread sebelumnya
          </h2>
          <ThreadList />
        </section>
      )}
    </div>
  );
}

function Messages({ thread }: { thread: Thread }) {
  const { project } = useWorkspace(),
    { actions, dialogs } = useMessageActions(`"${thread.title}"`);
  const list = useRef<HTMLDivElement>(null),
    stick = useRef(true);
  const messages = project.messages.filter((m) => m.thread === thread.id),
    run = project.runs.findLast((r) => r.thread === thread.id);
  useMarkRead(thread.id);
  // Mengikuti jawaban yang sedang ditulis, kecuali pembacanya sedang menggulir ke atas.
  useEffect(() => {
    stick.current = true;
  }, [thread.id, messages.length]);
  useEffect(() => {
    if (stick.current) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [thread.id, messages.length, run?.steps.length, run?.state, run?.reply.length]);
  return (
    <>
      <div
        ref={list}
        onScroll={(e) => {
          const { scrollHeight, scrollTop, clientHeight } = e.currentTarget;
          stick.current = scrollHeight - scrollTop - clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
      >
        <ol
          aria-live="polite"
          aria-label={`Isi thread ${thread.title}`}
          className="mx-auto max-w-3xl space-y-5"
        >
          {messages.map((m) => (
            <MessageItem
              key={m.id}
              message={m}
              right={project.members.some((x) => x.id === m.from)}
              {...actions}
            />
          ))}
        </ol>
      </div>
      <div className="mx-auto w-full max-w-3xl shrink-0 px-3 pt-1 pb-3 sm:px-4">
        <AgentComposer />
      </div>
      {dialogs}
    </>
  );
}

export function ThreadView({ recent }: { recent?: boolean }) {
  const { project, agent } = useWorkspace(),
    thread = project.threads.find((t) => t.id === agent.thread);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {thread ? <Messages key={thread.id} thread={thread} /> : <Start recent={recent} />}
    </div>
  );
}
