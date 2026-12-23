import { ArrowLeft, Plus, UserPlus } from "lucide-react";
import { Link, Redirect, useLocation } from "wouter";
import type { User } from "@/lib/api";
import { canCreate, canInvite, manages, orgOf, useOrgs } from "@/state/orgs";
import { localProjects } from "@/state/projects";
import { ViewTabs } from "../Page";
import { OrgGeneral, OrgPeople, orgSections } from "../settings/OrgSettings";
import { Button } from "../ui/button";
import { Cover, People } from "./Cover";
import { OrgCharts } from "./OrgCharts";
import { OrgProjects } from "./OrgProjects";
import { News, OrgSide } from "./OrgSide";

export function OrgHome({ user, id, tab = "project" }: { user: User; id: string; tab?: string }) {
  const [, navigate] = useLocation();
  const orgs = useOrgs(user), org = orgs.find((o) => o.id === id);
  if (!org) return <Redirect to="/app" />;
  const manager = manages(org, user.id), view = tab === "anggota" || tab === "ringkasan" || (tab === "pengaturan" && manager) ? tab : "project";
  const all = localProjects(user).filter((p) => orgOf(orgs, p.id) === org), active = all.filter((p) => !org.archived?.includes(p.id));
  const create = canCreate(org, user.id) && <Button asChild><Link href={`/new?org=${org.id}`}><Plus /> Project baru</Link></Button>;
  return (
    <>
      <Button asChild variant="ghost" className="mb-3 -ml-2"><Link href="/app"><ArrowLeft /> Semua organisasi</Link></Button>
      <div className="tile overflow-hidden">
        <Cover org={org} className="h-24 sm:h-28" face="size-24 sm:size-28" />
        <div className="px-5 pb-5 sm:px-7 sm:pb-6">
          <span aria-hidden className="relative -mt-9 grid size-16 place-items-center rounded-2xl border bg-card text-4xl shadow-[0_3px_0_var(--lip)]">{org.icon}</span>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            <div className="min-w-56 flex-1"><h1 className="text-3xl text-balance">{org.name}</h1><p className="mt-1 text-pretty text-muted-foreground">{org.about || "Keterangan belum ditulis"}</p></div>
            <div className="flex flex-wrap items-center gap-2"><Link href={`/app/${org.id}/anggota`} aria-label={`${org.people.length} anggota`} className="mr-1 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"><People org={org} /></Link>{canInvite(org, user.id) && <Button variant="outline" onClick={() => { navigate(`/app/${org.id}/anggota`); setTimeout(() => document.getElementById("nama-anggota")?.focus(), 50); }}><UserPlus /> Undang</Button>}{create}</div>
          </div>
        </div>
      </div>
      <div className="my-6"><ViewTabs label="Bagian organisasi" value={view} onView={(next) => navigate(`/app/${org.id}${next === "project" ? "" : `/${next}`}`)} items={[["project", "Project"], ["ringkasan", "Ringkasan"], ["anggota", "Anggota"], ...(manager ? [["pengaturan", "Pengaturan"] as [string, string]] : [])]} /></div>
      {view === "anggota" ? <div><OrgPeople user={user} actor={user.id} org={org} /></div> : view === "pengaturan" ? <div className="grid items-start gap-6 lg:grid-cols-[12rem_minmax(0,1fr)]"><nav aria-label="Bagian pengaturan" className="flex flex-wrap gap-1 lg:sticky lg:top-4 lg:flex-col">{orgSections.map(([id, label]) => <a key={id} href={`#${id}`} className="flex min-h-10 items-center rounded-full px-4 text-[0.9375rem] font-medium text-muted-foreground outline-none hover:bg-card hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">{label}</a>)}</nav><OrgGeneral user={user} actor={user.id} org={org} /></div> : view === "ringkasan" ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-4">
            {!org.hidden?.includes("pengumuman") && <News user={user} org={org} manager={manager} />}
            {!org.hidden?.includes("grafik") && <OrgCharts projects={active} />}
          </div>
          <OrgSide user={user} org={org} manager={manager} projects={active} />
        </div>
      ) : (
        all.length ? <OrgProjects user={user} org={org} manager={manager} projects={all} /> : <div className="rounded-2xl border border-dashed p-8 text-center"><h2 className="text-lg font-semibold">Belum ada project</h2><p className="mt-1 mb-4 text-muted-foreground">{create ? "Undang orangnya dulu, lalu buat project pertama." : "Pemilik atau Admin yang membuat project di sini."}</p>{create}</div>
      )}
    </>
  );
}
