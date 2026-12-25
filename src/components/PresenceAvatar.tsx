import { usePresence } from "@/state/presence";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";

/** Avatar dengan titik hijau kalau orangnya online, dan titik kosong kalau tidak. Agent tidak punya titik. */
export function PresenceAvatar({ id, size = "default" }: { id: string; size?: "default" | "lg" }) {
  const { project } = useWorkspace(),
    { online } = usePresence()(id),
    person = project.members.some((m) => m.id === id);
  return (
    <span className="relative block size-fit shrink-0">
      <ActorAvatar project={project} id={id} size={size} />
      {person && (
        <span
          aria-hidden
          className={`absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-background ${online ? "bg-[#2c9a5b]" : "bg-background after:absolute after:inset-0 after:rounded-full after:border-2 after:border-muted-foreground/70"}`}
        />
      )}
    </span>
  );
}
