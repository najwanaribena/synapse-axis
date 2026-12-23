import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Link, Redirect, useLocation } from "wouter";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { WorkspaceSkeleton } from "@/components/Skeletons";
import { resolveView, WorkspaceShell } from "@/components/WorkspaceShell";
import { personalGroup } from "./SettingsPage";
import { api, type User } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useLiveProject } from "@/state/useLiveProject";

function Live({ id, view, user }: { id: string; view?: string; user: User }) {
  const { askLogout } = useSession();
  const [, navigate] = useLocation();
  const [deleting, setDeleting] = useState(false);
  const { project, online, status, invite, send } = useLiveProject(id, user.id, view ?? "");
  const inviteMethod = useMemo(() => ({ link: `${location.origin}/join/${invite}` }), [invite]);
  const me = project?.members.find((m) => m.id === user.id);
  if (status === "tidak-ada") return <main className="mx-auto max-w-md px-6 py-24"><h1 className="text-2xl font-bold">Project ini tidak bisa dibuka</h1><p className="mt-2 mb-5 text-muted-foreground">Project-nya sudah dihapus, atau kamu belum diundang. Minta link undangan ke Ketua.</p><Button asChild><Link href="/projects">Lihat project-ku</Link></Button></main>;
  if (!project || !me) return <WorkspaceSkeleton view={view} notice={status === "terputus" ? "Server belum bisa dihubungi. Mencoba lagi…" : undefined} />;
  const remove = () => api(`/projects/${id}`, { method: "DELETE" }).then(() => { toast("Project dihapus"); navigate("/projects"); }, (e: Error) => toast.error(e.message));
  return (
    <>
      <WorkspaceShell project={project} me={me} mode="live" invite={inviteMethod} send={send} online={online} settings={{ personal: personalGroup(user) }} onDelete={() => setDeleting(true)} view={resolveView(project, view)} onView={(v) => navigate(`/p/${id}/${v}`)}
        banner={status === "terputus" && <p role="status" className="bg-tag-red px-4 py-1.5 text-sm text-tag-red-ink">Koneksi terputus. Menyambung ulang, dan perubahan baru belum tersimpan.</p>}
        projects={<><DropdownMenuItem onSelect={() => navigate("/projects")}>Lihat semua project</DropdownMenuItem><DropdownMenuItem onSelect={() => navigate("/new")}>Project baru</DropdownMenuItem></>}
        menu={<>
          <DropdownMenuItem onSelect={() => askLogout()}>Keluar</DropdownMenuItem>
        </>} />
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Hapus {project.name}?</AlertDialogTitle><AlertDialogDescription>Semua hasil, tugas, dan obrolan ikut terhapus untuk seluruh anggota. Ini tidak bisa dibatalkan.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => void remove()}>Hapus project</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default function LivePage({ id, view }: { id: string; view?: string }) {
  const { user, loading } = useSession();
  if (loading) return <WorkspaceSkeleton view={view} />;
  if (!user) return <Redirect to={`/login?next=${encodeURIComponent(`/p/${id}`)}`} />;
  return <Live id={id} view={view} user={user} />;
}
