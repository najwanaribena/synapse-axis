import { findAgent, type Project } from "@/shared";
import { Mascot } from "./Mascot";

const sizes = { sm: "size-6 text-xs", default: "size-8 text-sm", lg: "size-10 text-base" };

/** Orang memakai huruf di lingkaran, agent memakai karakternya, supaya bedanya terlihat tanpa membaca. */
export function ActorAvatar({ project, id, size = "sm" }: { project: Project; id: string; size?: keyof typeof sizes }) {
  const member = project.members.find((m) => m.id === id), agent = findAgent(project, id);
  if (agent) return <Mascot role={agent.role} className={`shrink-0 ${sizes[size]}`} />;
  return <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-medium text-white ${sizes[size]}`} style={{ background: member?.color ?? "#66666e" }}>{member?.name[0].toUpperCase() ?? "?"}</span>;
}
