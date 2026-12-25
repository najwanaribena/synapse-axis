import { isActive } from "@/shared";
import { ChevronRight } from "lucide-react";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";

/** Penunjuk ke thread dari tempat lain, misalnya pesan di saluran atau sebuah tugas. */
export function ThreadLink({ id, onOpen }: { id: string; onOpen?: () => void }) {
  const { project, agent } = useWorkspace(),
    thread = project.threads.find((t) => t.id === id),
    run = project.runs.findLast((r) => r.thread === id);
  if (!thread) return null;
  const working = run && isActive(run),
    answer =
      !working &&
      (run?.reply || project.messages.findLast((m) => m.thread === id && m.from === thread.agentId)?.text);
  return (
    <button
      type="button"
      onClick={() => {
        onOpen?.();
        agent.open(id);
      }}
      className="tile tile-open mt-1.5 flex w-full max-w-md items-start gap-2.5 p-3 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <ActorAvatar project={project} id={thread.agentId} />
      <span className="min-w-0 flex-1">
        <span className={`line-clamp-3 break-words ${working ? "shimmer font-medium" : ""}`}>
          {working
            ? (run.steps.at(-1) ?? "Menunggu giliran")
            : answer
              ? answer.replace(/[*#|`]/g, "")
              : thread.title}
        </span>
        <span className="mt-1 flex items-center gap-0.5 font-medium text-ai-ink">
          {run?.asks?.length ? "Perlu izin, buka thread" : "Buka thread"}
          <ChevronRight aria-hidden className="size-3.5" />
        </span>
      </span>
    </button>
  );
}
