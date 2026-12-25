import { LogOut, Plus, Settings } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { toast } from "sonner";
import { Redirect, useLocation } from "wouter";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Emblem } from "@/components/Emblem";
import { Missing } from "@/components/Missing";
import { OrgGeneral, OrgPeople } from "@/components/settings/OrgSettings";
import { groupIcons } from "@/components/settings/Settings";
import { WorkspaceSkeleton } from "@/components/Skeletons";
import { resolveView, WorkspaceShell } from "@/components/WorkspaceShell";
import type { User } from "@/lib/api";
import { useSession } from "@/lib/session";
import { canCreate, canInvite, manages } from "@/shared";
import { change, useHome } from "@/state/home";
import { useLiveProject } from "@/state/useLiveProject";
import { personalGroup } from "./SettingsPage";

function Live({ id, view, user }: { id: string; view?: string; user: User }) {
  const { askLogout } = useSession(),
    [, navigate] = useLocation(),
    [deleting, setDeleting] = useState(false);
  const { project, people, status, send, wire, opened } = useLiveProject(id, user.id, view ?? ""),
    { home } = useHome(user.id);
  const org = home?.orgs.find((o) => o.id === project?.orgId),
    members = project?.members,
    open = !!project?.open;
  const invite = useMemo(
    () => ({
      org: org?.name ?? "organisasi ini",
      open,
      orgPeople: org && canInvite(org, user.id) ? `/app/${org.id}/anggota` : undefined,
      suggest: org?.people.filter((x) => !members?.some((m) => m.id === x.id)) ?? [],
      add: async (personId: string) => !!(await change(`/projects/${id}/people`, { body: { personId } })),
      setOpen: async (open: boolean) =>
        !!(await change(`/projects/${id}`, { method: "PATCH", body: { open } })),
    }),
    [id, user.id, org, members, open],
  );
  const me = members?.find((m) => m.id === user.id);
  if (status === "tidak-ada")
    return (
      <Missing
        title="Project ini tidak bisa dibuka"
        text="Project-nya sudah dihapus, atau kamu belum diajak. Minta Ketua-nya memasukkanmu."
        href="/app"
        action="Buka daftar organisasi"
      />
    );
  if (!project || !me)
    return (
      <WorkspaceSkeleton
        view={view}
        notice={status === "terputus" ? "Server belum bisa dihubungi. Mencoba lagi…" : undefined}
      />
    );
  const projects = home?.projects.filter((p) => !p.archived || p.id === id) ?? [];
  const settings = {
    personal: personalGroup(user),
    org: org && {
      title: "Organisasi",
      name: org.name,
      items: [
        ...(manages(org, user.id)
          ? [
              {
                id: "organisasi",
                label: "Umum",
                Icon: groupIcons.org,
                panel: (
                  <OrgGeneral
                    user={user}
                    org={org}
                    projects={home!.projects.filter((p) => p.orgId === org.id)}
                  />
                ),
              },
            ]
          : []),
        {
          id: "orang",
          label: "Anggota",
          Icon: groupIcons.people,
          panel: (
            <OrgPeople user={user} org={org} projects={home!.projects.filter((p) => p.orgId === org.id)} />
          ),
        },
      ],
    },
  };
  const remove = async () => {
    if (await change(`/projects/${id}`, { method: "DELETE" })) {
      toast("Project dihapus");
      navigate(org ? `/app/${org.id}` : "/app");
    }
  };
  return (
    <>
      <WorkspaceShell
        project={project}
        me={me}
        invite={invite}
        send={send}
        wire={wire}
        opened={opened}
        people={people}
        org={org?.name}
        logo={org?.picture || project.picture}
        settings={settings}
        onDelete={() => setDeleting(true)}
        view={resolveView(project, view)}
        onView={(v) => navigate(`/p/${id}/${v}`)}
        banner={
          status === "terputus" && (
            <p role="status" className="bg-tag-red px-4 py-1.5 text-sm text-tag-red-ink">
              Koneksi terputus. Menyambung ulang, dan perubahan baru belum tersimpan.
            </p>
          )
        }
        projects={
          <>
            <DropdownMenuRadioGroup value={id} onValueChange={(next) => navigate(`/p/${next}`)}>
              {home?.orgs.map((o) => {
                const inside = projects.filter((p) => p.orgId === o.id);
                return (
                  inside.length > 0 && (
                    <Fragment key={o.id}>
                      <DropdownMenuLabel>{o.name}</DropdownMenuLabel>
                      {inside.map((p) => (
                        <DropdownMenuRadioItem key={p.id} value={p.id}>
                          <Emblem of={p} /> {p.name}
                        </DropdownMenuRadioItem>
                      ))}
                    </Fragment>
                  )
                );
              })}
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            {org && (
              <DropdownMenuItem onSelect={() => navigate(`/app/${org.id}`)}>
                Semua project di organisasi ini
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => navigate("/app")}>Daftar organisasi</DropdownMenuItem>
            {org && canCreate(org, user.id) && (
              <DropdownMenuItem onSelect={() => navigate(`/new?org=${org.id}`)}>
                <Plus /> Project baru
              </DropdownMenuItem>
            )}
          </>
        }
        menu={
          <>
            <DropdownMenuItem onSelect={() => navigate(`/p/${id}/profil`)}>
              <Settings /> Pengaturan akun
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => askLogout()}>
              <LogOut /> Keluar
            </DropdownMenuItem>
          </>
        }
      />
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {project.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Semua dokumen, tugas, dan obrolannya ikut terhapus untuk seluruh anggota. Ini tidak bisa
              dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void remove()}>
              Hapus project
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default function LivePage({ id, view }: { id: string; view?: string }) {
  const { user, loading } = useSession();
  if (loading) return <WorkspaceSkeleton view={view} />;
  if (!user)
    return (
      <Redirect
        to={`/login?next=${encodeURIComponent(`/p/${id}${view ? `/${view}` : ""}${location.search}`)}`}
      />
    );
  return <Live id={id} view={view} user={user} />;
}
