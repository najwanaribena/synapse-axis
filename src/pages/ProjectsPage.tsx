import { Plus, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, Redirect, useLocation } from "wouter";
import { Logo } from "@/components/Logo";
import { ProjectCards } from "@/components/ProjectCards";
import { ProjectCardsSkeleton } from "@/components/Skeletons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { api, type ProjectSummary } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useAppLook } from "@/lib/theme";
import { useTitle } from "@/lib/useTitle";
import { dataLive } from "@/state/projects";

export function ProjectsPage() {
  useAppLook();
  useTitle("Project-mu");
  const { user, loading, askLogout } = useSession();
  const [, navigate] = useLocation();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState("");
  const load = () => { setError(""); api<{ projects: ProjectSummary[] }>("/projects").then((r) => setProjects(r.projects), (e: Error) => setError(e.message)); };
  useEffect(() => { if (user && dataLive) load(); }, [user]);
  const [opening, setOpening] = useState(false);
  if (!dataLive) return <Redirect to="/app" />;
  if (!loading && !user) return <Redirect to="/login" />;
  const create = async (body: object) => { try { const { id } = await api<{ id: string }>("/projects", { body }); navigate(`/p/${id}`); return true; } catch (e) { toast.error((e as Error).message); return false; } };
  const sample = () => { setOpening(true); void create({ name: "Hackathon Nusantara 2027", goal: "Hackathon 24 jam untuk 200 mahasiswa", icon: "🏆", sample: true }).finally(() => setOpening(false)); };
  const newProject = <Button asChild><Link href="/new"><Plus /> Project baru</Link></Button>;
  return (
    <div className="mx-auto max-w-5xl px-5 pb-20">
      <header className="flex items-center gap-1 py-4"><Link href="/" className="mr-auto rounded outline-none focus-visible:ring-3 focus-visible:ring-ring/50"><Logo /></Link><ThemeToggle /><Button asChild variant="ghost" size="icon"><Link href="/settings/profil" aria-label="Pengaturan akun"><Settings /></Link></Button><Button variant="ghost" onClick={() => askLogout()}>Keluar</Button></header>
      <main className="pt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl">Project-mu</h1><p className="mt-1 text-muted-foreground">Pilih project untuk melanjutkan pekerjaan.</p></div>{newProject}</div>
        {error && <div role="alert" className="rounded-xl border p-5"><p>{error}</p><Button variant="outline" className="mt-3" onClick={load}>Coba lagi</Button></div>}
        {!error && !projects && <ProjectCardsSkeleton />}
        {projects?.length === 0 && (
          <div className="tile p-6"><h2 className="text-lg font-semibold">Belum ada project</h2><p className="mt-1 mb-4 max-w-prose text-muted-foreground">Buat project sendiri, atau buka contoh yang sudah terisi.</p><Button variant="outline" busy={opening} onClick={sample}>Buka project contoh</Button></div>
        )}
        {projects && <ProjectCards projects={projects} />}
      </main>
    </div>
  );
}
