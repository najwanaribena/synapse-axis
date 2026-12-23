import { Copy, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link, Redirect, useLocation } from "wouter";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { WorkspaceSkeleton } from "@/components/Skeletons";
import { resolveView, WorkspaceShell } from "@/components/WorkspaceShell";
import { api, type User } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useLiveProject } from "@/state/useLiveProject";

function Invite({ code }: { code: string }) {
  const link = `${location.origin}/join/${code}`;
  const copy = () => navigator.clipboard.writeText(link).then(() => toast.success("Link undangan disalin"), () => toast.error("Browser menolak menyalin. Pilih link-nya lalu salin manual."));
  return (
    <Dialog>
      <DialogTrigger asChild><Button size="sm" className="mr-1"><UserPlus /> Undang</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Undang teman</DialogTitle><DialogDescription>Siapa pun yang punya link ini bisa bergabung sebagai Anggota. Bagikan hanya ke timmu.</DialogDescription></DialogHeader>
        <div className="flex gap-2"><Input readOnly aria-label="Link undangan" value={link} onFocus={(e) => e.target.select()} /><Button onClick={copy}><Copy /> Salin</Button></div>
      </DialogContent>
    </Dialog>
  );
}

function Live({ id, view, user }: { id: string; view?: string; user: User }) {
  const { logout } = useSession();
  const [, navigate] = useLocation();
  const [deleting, setDeleting] = useState(false);
  const { project, online, status, invite, send } = useLiveProject(id, user.id, view ?? "");
  const me = project?.members.find((m) => m.id === user.id);
  if (status === "tidak-ada") return <main className="mx-auto max-w-md px-6 py-24"><h1 className="text-2xl font-bold">Project ini tidak bisa dibuka</h1><p className="mt-2 mb-5 text-muted-foreground">Project-nya sudah dihapus, atau kamu belum diundang. Minta link undangan ke Ketua.</p><Button asChild><Link href="/projects">Lihat project-ku</Link></Button></main>;
  if (!project || !me) return <WorkspaceSkeleton view={view} notice={status === "terputus" ? "Server belum bisa dihubungi. Mencoba lagi…" : undefined} />;
  const remove = () => api(`/projects/${id}`, { method: "DELETE" }).then(() => { toast("Project dihapus"); navigate("/projects"); }, (e: Error) => toast.error(e.message));
  return (
    <>
      <WorkspaceShell project={project} me={me} mode="live" send={send} online={online} view={resolveView(project, view)} onView={(v) => navigate(`/p/${id}/${v}`)}
        actions={<Invite code={invite} />}
        banner={status === "terputus" && <p role="status" className="bg-tag-red px-4 py-1.5 text-sm text-tag-red-ink">Koneksi terputus. Menyambung ulang, dan perubahan baru belum tersimpan.</p>}
        menu={<>
          <DropdownMenuItem onSelect={() => navigate("/projects")}>Semua project</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void logout().then(() => navigate("/"))}>Keluar</DropdownMenuItem>
          {me.role === "Ketua" && <><DropdownMenuSeparator /><DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>Hapus project</DropdownMenuItem></>}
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
