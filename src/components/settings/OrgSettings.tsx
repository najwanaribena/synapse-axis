import { canInvite, manages, type Org, type Project, roleIn } from "@/shared";
import { Crown, Ellipsis, IdCard, LogOut, ShieldCheck, UserMinus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import type { User } from "@/lib/api";
import { today } from "@/lib/dates";
import { change, savePicture, sendOrg } from "@/state/home";
import { FormDialog } from "../FormDialog";
import { InvitePeople } from "../org/InvitePeople";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { openTasks, PersonDialog } from "../org/PersonDialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Input } from "../ui/input";
import { Letter } from "../Letter";
import { OrgLookPanels } from "./OrgLook";
import { identityFields, Panel, PanelForm } from "./parts";

interface Props {
  user: User;
  org: Org;
  /** Project di organisasi ini yang diikuti pengguna. */ projects: Project[];
}

export const orgSections = [
  ["umum", "Umum"],
  ["sampul", "Sampul"],
  ["bagian", "Isi Ringkasan"],
  ["izin", "Izin"],
];

/** Hanya dibuka untuk Pemilik dan Admin. */
export function OrgGeneral({ user, org, projects }: Props) {
  const owner = roleIn(org, user.id) === "Pemilik",
    [, navigate] = useLocation();
  return (
    <div className="space-y-4">
      <Panel id="umum" title="Tentang organisasi" note="Dilihat semua orang di organisasi ini.">
        <PanelForm
          key={`${org.id}${org.picture}`}
          fields={identityFields("organisasi", org)}
          onSubmit={async (v) => {
            const ok =
              (await savePicture("orgs", org.id, "picture", v.picture, org.picture)) &&
              (await sendOrg(org.id, { type: "org.update", name: v.name, about: v.about, icon: v.icon }));
            if (ok) toast.success("Organisasi disimpan");
            return ok;
          }}
        />
      </Panel>
      <OrgLookPanels org={org} />
      {owner && (
        <Panel
          id="hapus"
          title="Hapus organisasi"
          note={
            projects.length
              ? "Hapus dulu semua project di dalamnya."
              : "Organisasi ini kosong, jadi aman dihapus."
          }
        >
          <FormDialog
            trigger={
              <Button variant="destructive" disabled={projects.length > 0}>
                Hapus organisasi
              </Button>
            }
            title={`Hapus ${org.name}?`}
            description="Anggota, pengumuman, dan tautannya ikut terhapus. Ini tidak bisa dibatalkan."
            red
            submitLabel="Hapus"
            fields={[]}
            onSubmit={async () => {
              const ok = !!(await change(`/orgs/${org.id}`, { method: "DELETE" }));
              if (ok) {
                toast("Organisasi dihapus");
                navigate("/app");
              }
              return ok;
            }}
          />
        </Panel>
      )}
    </div>
  );
}

export function OrgPeople({ user, org, projects }: Props) {
  const actor = user.id;
  const [leaving, setLeaving] = useState<string | null>(null),
    [naming, setNaming] = useState<string | null>(null),
    [query, setQuery] = useState(""),
    [only, setOnly] = useState("semua"),
    [seen, setSeen] = useState<string | null>(null),
    [giving, setGiving] = useState<string | null>(null);
  const [, navigate] = useLocation();
  const role = roleIn(org, actor),
    manager = manages(org, actor),
    inviter = canInvite(org, actor);
  const target = org.people.find((p) => p.id === leaving);
  const named = org.people.find((p) => p.id === naming),
    shown = org.people.filter(
      (p) =>
        `${p.name} ${p.title ?? ""} ${p.role}`.toLowerCase().includes(query.trim().toLowerCase()) &&
        (only === "semua" || (only === "bebas" ? !openTasks(projects, p.id).length : p.role === only)),
    );
  const heir = org.people.find((p) => p.id === giving);
  return (
    <Panel
      title="Anggota organisasi"
      note={
        inviter
          ? "Undang orang ke sini dulu, baru ajak ke project."
          : "Pemilik dan Admin bisa mengundang orang baru."
      }
    >
      {inviter && <InvitePeople org={org} manager={manager} />}
      {org.people.length > 4 && (
        <div className="mt-4 flex gap-2">
          <Input
            aria-label="Cari anggota"
            placeholder="Cari nama atau jabatan"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Select value={only} onValueChange={setOnly}>
            <SelectTrigger aria-label="Saring anggota">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua</SelectItem>
              <SelectItem value="Admin">Admin</SelectItem>
              <SelectItem value="Anggota">Anggota</SelectItem>
              <SelectItem value="bebas">Tanpa tugas</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
      {shown.length === 0 && <p className="mt-4 text-muted-foreground">Tidak ada anggota yang cocok.</p>}
      <ul aria-label="Anggota organisasi" className="mt-3">
        {shown.map((p) => {
          const names = projects.filter((x) => x.members.some((m) => m.id === p.id)).map((x) => x.name);
          const load = openTasks(projects, p.id),
            late = load.filter(({ task }) => task.due && task.due < today()).length;
          return (
            <li
              key={p.id}
              className="relative -mx-2 flex min-h-16 items-center gap-3 rounded-xl px-2 hover:bg-muted"
            >
              <Letter of={p} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-medium">
                  <button
                    type="button"
                    onClick={() => setSeen(p.id)}
                    className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                  >
                    {p.name}
                  </button>
                  {p.id === actor && <span className="font-normal text-muted-foreground"> (kamu)</span>}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  <span className="sm:hidden">{p.role} · </span>
                  {[p.title, names.join(", ")].filter(Boolean).join(" · ") || "Belum satu project denganmu"}
                </span>
              </span>
              <span className="w-32 text-sm text-muted-foreground max-sm:hidden">
                {load.length ? `${load.length} tugas` : "Tanpa tugas"}
                {late > 0 && <span className="font-medium text-destructive">, {late} terlambat</span>}
              </span>
              <span className="w-18 text-right text-sm text-muted-foreground max-sm:hidden">{p.role}</span>
              {((p.id === actor || role === "Pemilik" || (role === "Admin" && p.role === "Anggota")) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" className="relative" aria-label={`Atur ${p.name}`}>
                      <Ellipsis />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuItem onSelect={() => setNaming(p.id)}>
                      <IdCard /> Ubah jabatan
                    </DropdownMenuItem>
                    {p.id !== actor && role === "Pemilik" && (
                      <DropdownMenuItem
                        onSelect={() =>
                          void sendOrg(org.id, {
                            type: "person.role",
                            personId: p.id,
                            role: p.role === "Admin" ? "Anggota" : "Admin",
                          })
                        }
                      >
                        <ShieldCheck /> {p.role === "Admin" ? "Jadikan Anggota biasa" : "Jadikan Admin"}
                      </DropdownMenuItem>
                    )}
                    {p.id !== actor && role === "Pemilik" && (
                      <DropdownMenuItem onSelect={() => setGiving(p.id)}>
                        <Crown /> Jadikan Pemilik
                      </DropdownMenuItem>
                    )}
                    {p.id === actor && role !== "Pemilik" && (
                      <DropdownMenuItem variant="destructive" onSelect={() => setLeaving(p.id)}>
                        <LogOut /> Keluar dari organisasi
                      </DropdownMenuItem>
                    )}
                    {p.id !== actor && (
                      <DropdownMenuItem variant="destructive" onSelect={() => setLeaving(p.id)}>
                        <UserMinus /> Keluarkan
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )) || <span aria-hidden className="size-8 shrink-0" />}
            </li>
          );
        })}
      </ul>
      <PersonDialog
        actor={actor}
        org={org}
        projects={projects}
        manager={manager}
        person={org.people.find((p) => p.id === seen)}
        onClose={() => setSeen(null)}
      />
      <FormDialog
        open={!!heir}
        onOpenChange={(open) => {
          if (!open) setGiving(null);
        }}
        title={`Jadikan ${heir?.name ?? ""} Pemilik?`}
        description={`${heir?.name ?? "Orang ini"} akan memegang ${org.name}, dan kamu menjadi Admin. Hanya Pemilik baru yang bisa mengembalikannya.`}
        submitLabel="Serahkan"
        fields={[]}
        onSubmit={async () => {
          const ok = await sendOrg(org.id, { type: "person.own", personId: giving! });
          if (ok) toast.success(`${heir!.name} sekarang Pemilik`);
          return ok;
        }}
      />
      <FormDialog
        open={!!named}
        onOpenChange={(open) => {
          if (!open) setNaming(null);
        }}
        title={`Jabatan ${named?.name ?? ""}`}
        description="Terlihat di daftar anggota. Boleh dikosongkan."
        submitLabel="Simpan"
        fields={[
          {
            name: "title",
            label: "Jabatan",
            render: (p) => (
              <Input
                {...p}
                defaultValue={named?.title}
                maxLength={40}
                autoComplete="off"
                placeholder="Misalnya: Bendahara"
              />
            ),
          },
        ]}
        onSubmit={(v) => sendOrg(org.id, { type: "person.title", personId: naming!, title: v.title })}
      />
      <FormDialog
        open={!!target}
        onOpenChange={(open) => {
          if (!open) setLeaving(null);
        }}
        title={leaving === actor ? `Keluar dari ${org.name}?` : `Keluarkan ${target?.name ?? ""}?`}
        description={
          leaving === actor
            ? "Kamu juga keluar dari semua project di dalamnya. Untuk kembali, kamu perlu diundang lagi."
            : `Orang ini juga keluar dari semua project di ${org.name}. Tugasnya tetap ada.`
        }
        red
        submitLabel={leaving === actor ? "Keluar" : "Keluarkan"}
        fields={[]}
        onSubmit={async () => {
          const ok = await sendOrg(org.id, { type: "person.remove", personId: leaving! });
          if (ok && leaving === actor) {
            toast(`Kamu keluar dari ${org.name}`);
            navigate("/app");
          }
          return ok;
        }}
      />
    </Panel>
  );
}
