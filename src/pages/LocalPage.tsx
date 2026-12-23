import { clearPictures } from "@/state/pictures";
import { Emblem } from "@/components/Emblem";
import type { Command } from "@/shared";
import { Eye, LogOut, Plus, RotateCcw, Settings } from "lucide-react";
import { Fragment, useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Redirect, useLocation } from "wouter";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger } from "@/components/ui/dropdown-menu";
import { Missing } from "@/components/Missing";
import { WorkspaceSkeleton } from "@/components/Skeletons";
import { resolveView, WorkspaceShell } from "@/components/WorkspaceShell";
import type { User } from "@/lib/api";
import { useSession } from "@/lib/session";
import { OrgGeneral, OrgPeople } from "@/components/settings/OrgSettings";
import { groupIcons } from "@/components/settings/Settings";
import { canCreate, canInvite, manages, orgOf, useOrgs } from "@/state/orgs";
import { personalGroup } from "./SettingsPage";
import type { DemoStore } from "@/state/demoStore";
import { homePath, inviteLocal, listLocal, openLocal, removeLocal, setOpenLocal } from "@/state/projects";
import { sampleProjects } from "@/state/samples";

const nobody: never[] = [];

/** Project dengan data contoh di browser. Diganti LivePage begitu VITE_DATA_LIVE diisi. */
export default function LocalPage({ id, view }: { id: string; view?: string }) {
  const { user, loading } = useSession();
  if (loading) return <WorkspaceSkeleton view={view} />;
  if (!user) return <Redirect to={`/login?next=${encodeURIComponent(`/p/${id}${view ? `/${view}` : ""}`)}`} />;
  const store = openLocal(user, id);
  if (!store) return <Missing title="Project ini tidak ada" text="Mungkin sudah dihapus. Pilih project lain dari daftarmu." href={homePath} action="Buka daftar organisasi" />;
  return <Local key={id} id={id} view={view} user={user} store={store} />;
}

function Local({ id, view, user, store }: { id: string; view?: string; user: User; store: DemoStore }) {
  const project = useSyncExternalStore(store.subscribe, store.get);
  const { askLogout } = useSession();
  const [, navigate] = useLocation();
  const [meId, setMeId] = useState(user.id);
  const [asking, setAsking] = useState<"reset" | "hapus" | null>(null);
  const me = project.members.find((m) => m.id === meId) ?? project.members[0], sample = !!sampleProjects[id];
  const send = useCallback(async (command: Command) => { try { store.send(me.id, command); return true; } catch (e) { toast.error((e as Error).message); return false; } }, [store, me.id]);
  const orgs = useOrgs(user), org = orgOf(orgs, id);
  const invite = useMemo(() => ({ add: (personId: string) => inviteLocal(user, store, me.id, personId), org: org.name, suggest: org.people.filter((x) => !project.members.some((m) => m.id === x.id)), orgPeople: canInvite(org, me.id) ? `/app/${org.id}/anggota` : undefined, open: !!org.open?.includes(id), setOpen: (open: boolean) => setOpenLocal(user, store, me.id, open) }), [user, store, me.id, org, project.members]);
  const settings = { personal: personalGroup(user), org: { title: "Organisasi", name: org.name, items: [
    ...(manages(org, me.id) ? [{ id: "organisasi", label: "Umum", Icon: groupIcons.org, panel: <OrgGeneral user={user} actor={me.id} org={org} /> }] : []),
    { id: "orang", label: "Anggota", Icon: groupIcons.people, panel: <OrgPeople user={user} actor={me.id} org={org} /> },
  ] } };
  const projects = listLocal(user);
  const confirm = () => { if (asking === "reset") { store.reset(); clearPictures(user, "project", id); toast.success("Data contoh sudah kembali seperti semula"); } else { removeLocal(user, id); toast("Project dihapus"); navigate(`/app/${org.id}`); } };
  // Satu orang bisa mencoba peran lain, supaya beda hak Ketua dan Anggota terlihat tanpa akun kedua.
  const people = project.members.length > 1 && <DropdownMenuRadioGroup value={me.id} onValueChange={setMeId}>{project.members.map((m) => <DropdownMenuRadioItem key={m.id} value={m.id}>{m.name} ({m.role})</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>;
  const self = project.members.find((m) => m.id === user.id);
  const banner = self && me.id !== self.id && (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b bg-ai px-4 py-2 text-sm"><Eye aria-hidden className="size-4 text-ai-ink max-sm:hidden" /><p className="min-w-0 flex-1 text-pretty">Kamu melihat sebagai <span className="font-semibold">{me.name}</span>. {me.role === "Ketua" ? "Ketua bisa menyetujui draf." : "Anggota bisa meminta draf, tetapi hanya Ketua yang menyetujuinya."}</p><Button variant="outline" size="sm" onClick={() => setMeId(self.id)}>Kembali ke {self.name.split(" ")[0]}</Button></div>
  );
  return (
    <>
      <WorkspaceShell banner={banner} peeking={!!banner} peek={people && <><DropdownMenuLabel>Lihat sebagai</DropdownMenuLabel>{people}<p className="px-2 pt-1 pb-2 text-xs text-pretty text-muted-foreground">Coba project ini dari sisi anggota lain. Ketua menyetujui draf, Anggota meminta dan mengerjakan.</p></>} project={project} me={me} mode="demo" invite={invite} send={send} online={nobody} org={org.name} settings={settings} onDelete={() => setAsking("hapus")} view={resolveView(project, view)} onView={(v) => navigate(`/p/${id}/${v}`)}
        projects={<>
          <DropdownMenuRadioGroup value={id} onValueChange={(next) => navigate(`/p/${next}`)}>{orgs.map((o) => <Fragment key={o.id}>{projects.some((p) => orgOf(orgs, p.id) === o) && <DropdownMenuLabel>{o.name}</DropdownMenuLabel>}{projects.filter((p) => orgOf(orgs, p.id) === o).map((p) => <DropdownMenuRadioItem key={p.id} value={p.id}><Emblem owner="project" of={p} /> {p.name}</DropdownMenuRadioItem>)}</Fragment>)}</DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate(`/app/${org.id}`)}>Semua project di organisasi ini</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate("/app")}>Daftar organisasi</DropdownMenuItem>
          {canCreate(org, user.id) && <DropdownMenuItem onSelect={() => navigate(`/new?org=${org.id}`)}><Plus /> Project baru</DropdownMenuItem>}
        </>}
        menu={<>
          {people && <DropdownMenuSub><DropdownMenuSubTrigger><Eye /> Lihat sebagai</DropdownMenuSubTrigger><DropdownMenuSubContent>{people}</DropdownMenuSubContent></DropdownMenuSub>}
          <DropdownMenuItem onSelect={() => navigate(`/p/${id}/profil`)}><Settings /> Pengaturan akun</DropdownMenuItem>
          {sample && <DropdownMenuItem onSelect={() => setAsking("reset")}><RotateCcw /> Kembalikan data contoh</DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => askLogout()}><LogOut /> Keluar</DropdownMenuItem>
        </>} />
      <AlertDialog open={!!asking} onOpenChange={(open) => { if (!open) setAsking(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>{asking === "reset" ? "Kembalikan data contoh?" : `Hapus ${project.name}?`}</AlertDialogTitle><AlertDialogDescription>{asking === "reset" ? "Semua perubahanmu di project ini akan hilang." : "Semua dokumen, tugas, dan obrolannya ikut terhapus. Ini tidak bisa dibatalkan."}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel><AlertDialogAction variant={asking === "hapus" ? "destructive" : "default"} onClick={confirm}>{asking === "reset" ? "Kembalikan" : "Hapus project"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
