import type { Thread } from "@/shared";
import { ArrowLeft, Ellipsis, Link2, Maximize2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useMedia } from "@/lib/useMedia";
import { roomName } from "@/state/chat";
import { useWorkspace } from "@/state/workspace";
import { agentTabs } from "../AutomationPage";
import { FormDialog } from "../FormDialog";
import { ViewTabs } from "../Page";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { ThreadList, ThreadView } from "./ThreadView";

function ThreadMenu({ thread }: { thread: Thread }) {
  const { project, me, send, agent } = useWorkspace(),
    [dialog, setDialog] = useState("");
  const mine = thread.createdBy === me.id || me.role === "Ketua";
  const copy = () =>
    void navigator.clipboard.writeText(`${location.origin}/p/${project.id}/agent?thread=${thread.id}`).then(
      () => toast.success("Link disalin. Semua anggota project bisa membukanya."),
      () => toast.error("Browser menolak menyalin link."),
    );
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Atur thread">
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onSelect={copy}>
            <Link2 /> Salin link
          </DropdownMenuItem>
          {mine && (
            <>
              <DropdownMenuItem onSelect={() => setDialog("nama")}>
                <Pencil /> Ganti nama
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => setDialog("hapus")}>
                <Trash2 /> Hapus thread
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <FormDialog
        open={dialog === "nama"}
        onOpenChange={(open) => {
          if (!open) setDialog("");
        }}
        title="Ganti nama thread"
        description="Nama baru langsung terlihat oleh seluruh tim."
        submitLabel="Simpan"
        onSubmit={(v) => send({ type: "thread.update", threadId: thread.id, title: v.title })}
        fields={[
          {
            name: "title",
            label: "Nama",
            validate: (v) => (v ? undefined : "Beri nama thread ini."),
            render: (p) => <Input {...p} defaultValue={thread.title} maxLength={80} autoComplete="off" />,
          },
        ]}
      />
      <FormDialog
        open={dialog === "hapus"}
        onOpenChange={(open) => {
          if (!open) setDialog("");
        }}
        title="Hapus thread ini?"
        description="Percakapannya hilang untuk seluruh tim. Tugas dan dokumen yang sudah dibuat tetap ada."
        red
        submitLabel="Hapus"
        fields={[]}
        onSubmit={async () => {
          const ok = await send({ type: "thread.delete", threadId: thread.id });
          if (ok) agent.open("", { list: true });
          return ok;
        }}
      />
    </>
  );
}

export function AgentPage({ onView }: { onView: (id: string) => void }) {
  const { project, me, agent } = useWorkspace(),
    split = useMedia("(min-width: 1024px)");
  const thread = project.threads.find((t) => t.id === agent.thread),
    listOnly = !split && agent.list;
  return (
    <div className="flex h-full flex-col">
      {(split || listOnly) && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2 md:px-4">
          <ViewTabs label="Bagian halaman Agent" items={agentTabs} value="agent" onView={onView} />
          <Button aria-label="Thread baru" onClick={() => agent.open("")}>
            <Plus />
            <span className="max-sm:hidden">Thread baru</span>
          </Button>
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        {(split || listOnly) && (
          <nav
            aria-label="Daftar thread"
            className={`overflow-y-auto p-2 ${split ? "w-68 shrink-0 border-r" : "flex-1"}`}
          >
            <ThreadList active={split ? agent.thread : undefined} />
          </nav>
        )}
        {!listOnly && (
          <section aria-label={thread?.title ?? "Thread baru"} className="flex min-w-0 flex-1 flex-col">
            {(thread || !split) && (
              <div className="flex min-h-14 shrink-0 items-center gap-1 border-b px-3 py-1.5">
                {!split && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Kembali ke daftar thread"
                    onClick={() => agent.open(agent.thread, { list: true })}
                  >
                    <ArrowLeft />
                  </Button>
                )}
                <div className="min-w-0 flex-1 px-1">
                  {thread ? (
                    <h1 className="truncate text-base font-semibold">{thread.title}</h1>
                  ) : (
                    <p className="font-semibold">Thread baru</p>
                  )}
                  {thread?.from && (
                    <p className="truncate text-xs text-muted-foreground">
                      Dimulai dari {roomName(project, thread.from)}
                    </p>
                  )}
                </div>
                {thread && <ThreadMenu key={`${thread.id}${me.id}`} thread={thread} />}
              </div>
            )}
            <ThreadView />
          </section>
        )}
      </div>
    </div>
  );
}

/** Thread yang sama di samping halaman lain, jadi hasilnya langsung terlihat berubah di sebelahnya. */
export function AgentPanel({ onExpand, onClose }: { onExpand: () => void; onClose: () => void }) {
  const { project, agent } = useWorkspace(),
    thread = project.threads.find((t) => t.id === agent.thread);
  return (
    <section aria-label="Agent" className="flex h-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-0.5 border-b px-2.5">
        {thread && (
          <Button variant="ghost" size="icon-sm" aria-label="Semua thread" onClick={() => agent.open("")}>
            <ArrowLeft />
          </Button>
        )}
        <h2 className="min-w-0 flex-1 truncate px-1.5 font-semibold">{thread?.title ?? "Agent"}</h2>
        {thread && (
          <Button variant="ghost" size="icon-sm" aria-label="Thread baru" onClick={() => agent.open("")}>
            <Plus />
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" aria-label="Buka di halaman Agent" onClick={onExpand}>
          <Maximize2 />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Tutup panel agent" onClick={onClose}>
          <X />
        </Button>
      </div>
      <ThreadView recent />
    </section>
  );
}
