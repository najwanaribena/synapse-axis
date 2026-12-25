import { findAgent, type Project } from "@/shared";
import { Letter } from "./Letter";
import { Mascot } from "./Mascot";

const sizes = { sm: "size-6 text-xs", default: "size-8 text-sm", lg: "size-10 text-base" };

/** Orang memakai foto atau huruf di lingkaran, agent memakai karakternya, supaya bedanya terlihat tanpa membaca. */
export function ActorAvatar({
  project,
  id,
  size = "sm",
}: {
  project: Project;
  id: string;
  size?: keyof typeof sizes;
}) {
  const member = project.members.find((m) => m.id === id),
    agent = findAgent(project, id);
  if (agent) return <Mascot role={agent.role} className={`shrink-0 ${sizes[size]}`} />;
  return <Letter of={member ?? { id, name: "?", color: "#66666e" }} className={sizes[size]} />;
}
