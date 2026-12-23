import { ArrowLeft, X } from "lucide-react";
import { type ChatProps, roomName, roomsOf } from "@/state/chat";
import { useWorkspace } from "@/state/workspace";
import { Button } from "../ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Conversation } from "./Conversation";

/** Obrolan yang sama dengan halamannya, supaya bisa dibaca sambil membuka dokumen atau tugas. */
export function ChatPanel({ place, go, onOpenNotes, onClose }: ChatProps & { onClose: () => void }) {
  const { project, me } = useWorkspace();
  const { thread, root } = place, rooms = [...roomsOf(project).map((r) => r.id), me.id];
  if (!rooms.includes(thread)) rooms.push(thread);
  return (
    <section aria-label="Obrolan" className="flex h-full min-h-0 flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3">
        {root ? <Button variant="ghost" onClick={() => go({ thread })}><ArrowLeft /> {roomName(project, thread, me.id)}</Button> : (
          <Select value={thread} onValueChange={(id) => go({ thread: id })}>
            <SelectTrigger aria-label="Pilih obrolan" className="min-w-0 border-transparent bg-transparent text-base font-semibold shadow-none hover:bg-accent"><SelectValue /></SelectTrigger>
            <SelectContent>{rooms.map((id) => <SelectItem key={id} value={id}>{roomName(project, id, me.id)}</SelectItem>)}</SelectContent>
          </Select>
        )}
        <Button variant="ghost" size="icon-sm" aria-label="Tutup obrolan" onClick={onClose}><X /></Button>
      </div>
      <Conversation thread={thread} root={root} go={go} onOpenNotes={onOpenNotes} />
    </section>
  );
}
