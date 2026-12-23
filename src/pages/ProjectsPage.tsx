import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, Redirect, useLocation } from "wouter";
import { Logo } from "@/components/Logo";
import { ProjectCardsSkeleton } from "@/components/Skeletons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { api, type ProjectSummary } from "@/lib/api";
import { timeAgo } from "@/lib/dates";
import { useSession } from "@/lib/session";

export function ProjectsPage() {
  const { user, loading, logout } = useSession();
  const [, navigate] = useLocation();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState("");
  const load = () => { setError(""); api<{ projects: ProjectSummary[] }>("/projects").then((r) => setProjects(r.projects), (e: Error) => setError(e.message)); };
  useEffect(() => { if (user) load(); }, [user]);
  const [opening, setOpening] = useState(false);
  if (!loading && !user) return <Redirect to="/login" />;
  const create = async (body: object) => { try { const { id } = await api<{ id: string }>("/projects", { body }); navigate(`/p/${id}`); return true; } catch (e) { toast.error((e as Error).message); return false; } };
  const sample = () => { setOpening(true); void create({ name: "Peluncuran KopiKita Botol", goal: "Proposal dan slides untuk rapat pimpinan", icon: "☕", sample: true }).finally(() => setOpening(false)); };
  const newProject = <Button asChild><Link href="/new"><Plus /> Project baru</Link></Button>;
  return (
    <div className="mx-auto max-w-5xl px-5 pb-20">
      <header className="flex items-center gap-1 py-4"><Link href="/" className="mr-auto rounded outline-none focus-visible:ring-3 focus-visible:ring-ring/50"><Logo /></Link><ThemeToggle /><Button variant="ghost" onClick={() => void logout().then(() => navigate("/"))}>Keluar</Button></header>
      <main className="pt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><h1 className="text-4xl font-medium tracking-[-0.022em]">{user ? `Project ${user.name}` : "Project"}</h1>{newProject}</div>
        {error && <div role="alert" className="rounded-xl border p-5"><p>{error}</p><Button variant="outline" className="mt-3" onClick={load}>Coba lagi</Button></div>}
        {!error && !projects && <ProjectCardsSkeleton />}
        {projects?.length === 0 && (
          <div className="rounded-xl border p-6"><h2 className="text-lg font-semibold">Belum ada project</h2><p className="mt-1 mb-4 max-w-prose text-muted-foreground">Buat project sendiri, atau buka contoh yang sudah terisi untuk mencoba agent dengan AI yang sebenarnya.</p><Button variant="outline" busy={opening} onClick={sample}>Buka project contoh</Button></div>
        )}
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects?.map((p) => (
            <li key={p.id} className="relative flex flex-col rounded-xl border bg-card p-5 transition-colors hover:border-foreground/30">
              <h2 className="text-lg leading-snug font-semibold"><Link href={`/p/${p.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">{p.name}</Link></h2>
              <p className="mt-1 line-clamp-2 flex-1 text-sm text-muted-foreground">{p.goal || "Tujuan belum ditulis"}</p>
              {p.tasks > 0 && <div className="mt-4 flex items-center gap-2 text-sm"><Progress value={(p.done / p.tasks) * 100} aria-label="Tugas selesai" className="w-24" /> {p.done}/{p.tasks} tugas {p.review > 0 && <span className="ml-auto font-medium text-ai-ink">{p.review} perlu review</span>}</div>}
              <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
                <span className="flex -space-x-1.5">{p.members.slice(0, 5).map((m) => <Avatar key={m.id} size="sm" className="ring-2 ring-card" title={m.name}><AvatarFallback className="font-semibold text-white" style={{ background: m.color }}>{m.name[0].toUpperCase()}</AvatarFallback></Avatar>)}<span className="sr-only">{p.members.map((m) => m.name).join(", ")}</span></span>
                {timeAgo(p.updated)}
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
