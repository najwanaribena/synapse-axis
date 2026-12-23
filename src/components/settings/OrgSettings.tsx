import { clearPictures, savePicture, usePictures } from "@/state/pictures";
import { tellFull } from "./PictureField";
import { Crown, Ellipsis, IdCard, LogOut, ShieldCheck, UserMinus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import type { User } from "@/lib/api";
import { today } from "@/lib/dates";
import { canInvite, changeOrg, changeOrgs, manages, type Org, type OrgPerson, roleIn, useOrgs } from "@/state/orgs";
import { addPerson, leaveOrg, listLocal, localProjects, removePerson } from "@/state/projects";
import { FormDialog } from "../FormDialog";
import { NameForm } from "../TeamDialog";
import { Button } from "../ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { openTasks, PersonDialog } from "../org/PersonDialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Input } from "../ui/input";
import { Letter } from "../Letter";
import { OrgLookPanels } from "./OrgLook";
import { identityFields, Panel, PanelForm } from "./parts";

interface Props { user: User; actor: string; org: Org }

export const orgSections = [["umum", "Umum"], ["sampul", "Sampul"], ["bagian", "Isi Ringkasan"], ["izin", "Izin"]];

/** Hanya dibuka untuk Pemilik dan Admin. */
export function OrgGeneral({ user, actor, org }: Props) {
  const owner = roleIn(org, actor) === "Pemilik", orgs = useOrgs(user), [, navigate] = useLocation(), { icon: picture } = usePictures("org", org.id);
  const projects = listLocal(user).filter((p) => org.projects.includes(p.id));
  return (
    <div className="space-y-4">
      <Panel id="umum" title="Tentang organisasi" note="Dilihat semua orang di organisasi ini.">
        <PanelForm key={org.id} fields={identityFields("organisasi", { ...org, picture })} onSubmit={(v) => { if (!savePicture(user, "org", org.id, "icon", v.picture)) { tellFull(); return false; } changeOrg(user, org.id, () => ({ name: v.name, about: v.about, icon: v.icon })); toast.success("Organisasi disimpan"); return true; }} />
      </Panel>
      <OrgLookPanels user={user} org={org} />
      {owner && orgs.length > 1 && <Panel id="hapus" title="Hapus organisasi" note={projects.length ? "Hapus dulu semua project di dalamnya." : "Organisasi ini kosong, jadi aman dihapus."}><FormDialog trigger={<Button variant="destructive" disabled={projects.length > 0}>Hapus organisasi</Button>} title={`Hapus ${org.name}?`} description="Anggota, pengumuman, dan tautannya ikut terhapus. Ini tidak bisa dibatalkan." red submitLabel="Hapus" fields={[]}
        onSubmit={() => { navigate("/app"); clearPictures(user, "org", org.id); changeOrgs(user, (all) => all.filter((o) => o.id !== org.id)); toast("Organisasi dihapus"); return true; }} /></Panel>}
    </div>
  );
}

export function OrgPeople({ user, actor, org }: Props) {
  const [leaving, setLeaving] = useState<string | null>(null), [naming, setNaming] = useState<string | null>(null), [query, setQuery] = useState(""), [only, setOnly] = useState("semua"), [seen, setSeen] = useState<string | null>(null), [giving, setGiving] = useState<string | null>(null);
  const [, navigate] = useLocation();
  const role = roleIn(org, actor), manager = manages(org, actor), inviter = canInvite(org, actor), projects = localProjects(user).filter((p) => org.projects.includes(p.id));
  const target = org.people.find((p) => p.id === leaving);
  const named = org.people.find((p) => p.id === naming), shown = org.people.filter((p) => `${p.name} ${p.title ?? ""} ${p.role}`.toLowerCase().includes(query.trim().toLowerCase()) && (only === "semua" || (only === "bebas" ? !openTasks(projects, p.id).length : p.role === only)));
  const heir = org.people.find((p) => p.id === giving);
  const setRole = (id: string, next: OrgPerson["role"]) => changeOrg(user, org.id, (o) => ({ people: o.people.map((p) => (p.id === id ? { ...p, role: next } : p)) }));
  return (
    <Panel title="Anggota organisasi" note={inviter ? "Undang orang ke sini dulu, baru ajak ke project. Selama memakai data contoh, undangannya tidak dikirim." : "Pemilik dan Admin bisa mengundang orang baru."}>
      {inviter && <NameForm label="Nama orang baru" add={(name) => addPerson(user, org.id, name)} done={(name) => `${name} masuk ke ${org.name}`} />}
      {org.people.length > 4 && <div className="mt-4 flex gap-2"><Input aria-label="Cari anggota" placeholder="Cari nama atau jabatan" value={query} onChange={(e) => setQuery(e.target.value)} /><Select value={only} onValueChange={setOnly}><SelectTrigger aria-label="Saring anggota"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="semua">Semua</SelectItem><SelectItem value="Admin">Admin</SelectItem><SelectItem value="Anggota">Anggota</SelectItem><SelectItem value="bebas">Tanpa tugas</SelectItem></SelectContent></Select></div>}
      {shown.length === 0 && <p className="mt-4 text-muted-foreground">Tidak ada anggota yang cocok.</p>}
      <ul aria-label="Anggota organisasi" className="mt-3">
        {shown.map((p) => { const names = projects.filter((x) => x.members.some((m) => m.id === p.id)).map((x) => x.name); const load = openTasks(projects, p.id), late = load.filter(({ task }) => task.due && task.due < today()).length; return (
          <li key={p.id} className="relative -mx-2 flex min-h-16 items-center gap-3 rounded-xl px-2 hover:bg-muted"><Letter of={p} /><span className="min-w-0 flex-1 leading-tight"><span className="block truncate font-medium"><button type="button" onClick={() => setSeen(p.id)} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">{p.name}</button>{p.id === actor && <span className="font-normal text-muted-foreground"> (kamu)</span>}</span><span className="block truncate text-sm text-muted-foreground"><span className="sm:hidden">{p.role} · </span>{[p.title, names.join(", ") || "Belum ikut project"].filter(Boolean).join(" · ")}</span></span><span className="w-32 text-sm text-muted-foreground max-sm:hidden">{load.length ? `${load.length} tugas` : "Tanpa tugas"}{late > 0 && <span className="font-medium text-destructive">, {late} terlambat</span>}</span><span className="w-18 text-right text-sm text-muted-foreground max-sm:hidden">{p.role}</span>
            {(p.id === actor || role === "Pemilik" || (role === "Admin" && p.role === "Anggota")) && (
              <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" className="relative" aria-label={`Atur ${p.name}`}><Ellipsis /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onSelect={() => setNaming(p.id)}><IdCard /> Ubah jabatan</DropdownMenuItem>
                  {p.id !== actor && role === "Pemilik" && <DropdownMenuItem onSelect={() => setRole(p.id, p.role === "Admin" ? "Anggota" : "Admin")}><ShieldCheck /> {p.role === "Admin" ? "Jadikan Anggota biasa" : "Jadikan Admin"}</DropdownMenuItem>}
                  {p.id !== actor && role === "Pemilik" && <DropdownMenuItem onSelect={() => setGiving(p.id)}><Crown /> Jadikan Pemilik</DropdownMenuItem>}
                  {p.id === actor && role !== "Pemilik" && <DropdownMenuItem variant="destructive" onSelect={() => setLeaving(p.id)}><LogOut /> Keluar dari organisasi</DropdownMenuItem>}
                  {p.id !== actor && <DropdownMenuItem variant="destructive" onSelect={() => setLeaving(p.id)}><UserMinus /> Keluarkan</DropdownMenuItem>}
                </DropdownMenuContent></DropdownMenu>
            ) || <span aria-hidden className="size-8 shrink-0" />}</li>
        ); })}
      </ul>
      <PersonDialog user={user} actor={actor} org={org} projects={projects} manager={manager} person={org.people.find((p) => p.id === seen)} onClose={() => setSeen(null)} />
      <FormDialog open={!!heir} onOpenChange={(open) => { if (!open) setGiving(null); }} title={`Jadikan ${heir?.name ?? ""} Pemilik?`} description={`${heir?.name ?? "Orang ini"} akan memegang ${org.name}, dan kamu menjadi Admin. Hanya Pemilik baru yang bisa mengembalikannya.`} submitLabel="Serahkan" fields={[]}
        onSubmit={() => { changeOrg(user, org.id, (o) => ({ people: o.people.map((p) => (p.id === giving ? { ...p, role: "Pemilik" } : p.id === actor ? { ...p, role: "Admin" } : p)) })); toast.success(`${heir!.name} sekarang Pemilik`); return true; }} />
      <FormDialog open={!!named} onOpenChange={(open) => { if (!open) setNaming(null); }} title={`Jabatan ${named?.name ?? ""}`} description="Terlihat di daftar anggota. Boleh dikosongkan." submitLabel="Simpan" fields={[{ name: "title", label: "Jabatan", render: (p) => <Input {...p} defaultValue={named?.title} maxLength={40} autoComplete="off" placeholder="Misalnya: Bendahara" /> }]}
        onSubmit={(v) => { changeOrg(user, org.id, (o) => ({ people: o.people.map((p) => (p.id === naming ? { ...p, title: v.title } : p)) })); return true; }} />
      <FormDialog open={!!target} onOpenChange={(open) => { if (!open) setLeaving(null); }} title={leaving === actor ? `Keluar dari ${org.name}?` : `Keluarkan ${target?.name ?? ""}?`} description={leaving === actor ? "Kamu juga keluar dari semua project di dalamnya. Untuk kembali, kamu perlu diundang lagi." : `Orang ini juga keluar dari semua project di ${org.name}. Tugasnya tetap ada.`} red submitLabel={leaving === actor ? "Keluar" : "Keluarkan"} fields={[]}
        onSubmit={() => { const self = leaving === user.id, problem = self ? leaveOrg(user, org.id) : removePerson(user, org.id, leaving!); if (problem) toast.error(problem); else if (self) { toast(`Kamu keluar dari ${org.name}`); navigate("/app"); } return !problem; }} />
    </Panel>
  );
}
