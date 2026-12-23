import { Link } from "wouter";
import type { ProjectSummary } from "@/lib/api";
import { timeAgo } from "@/lib/dates";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Progress } from "./ui/progress";

export function ProjectCards({ projects }: { projects: ProjectSummary[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map((p) => (
        <li key={p.id} className="tile tile-open relative flex flex-col p-5">
          <span aria-hidden className="tint-blue mb-4 grid size-12 place-items-center rounded-2xl text-2xl">{p.icon}</span>
          <h2 className="text-lg leading-snug font-semibold"><Link href={`/p/${p.id}`} className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">{p.name}</Link></h2>
          <p className="mt-1 line-clamp-2 flex-1 text-sm text-muted-foreground">{p.goal || "Tujuan belum ditulis"}</p>
          {p.tasks > 0 && <div className="mt-4 text-sm"><Progress value={(p.done / p.tasks) * 100} aria-label="Tugas selesai" className="mb-2 h-2" /><p className="flex justify-between gap-2"><span className="text-muted-foreground">{p.done} dari {p.tasks} tugas selesai</span>{p.review > 0 && <span className="font-medium text-ai-ink">{p.review} perlu diperiksa</span>}</p></div>}
          <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
            <span className="flex -space-x-1.5">{p.members.slice(0, 5).map((m) => <Avatar key={m.id} size="sm" className="ring-2 ring-card" title={m.name}><AvatarFallback className="font-semibold text-white" style={{ background: m.color }}>{m.name[0].toUpperCase()}</AvatarFallback></Avatar>)}<span className="sr-only">{p.members.map((m) => m.name).join(", ")}</span></span>
            {timeAgo(p.updated)}
          </div>
        </li>
      ))}
    </ul>
  );
}
