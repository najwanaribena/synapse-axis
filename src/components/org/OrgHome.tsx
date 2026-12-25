import { Emblem } from "../Emblem";
import { ArrowLeft, Plus, UserPlus } from "lucide-react";
import { Link, Redirect, useLocation } from "wouter";
import type { User } from "@/lib/api";
import { useTitle } from "@/lib/useTitle";
import { canCreate, canInvite, type Home, manages } from "@/shared";
import { ViewTabs } from "../Page";
import { OrgGeneral, OrgPeople, orgSections } from "../settings/OrgSettings";
import { Button } from "../ui/button";
import { Cover, People } from "./Cover";
import { OrgCharts } from "./OrgCharts";
import { OrgProjects } from "./OrgProjects";
import { News, OrgSide } from "./OrgSide";

export function OrgHome({
  user,
  home,
  id,
  tab = "project",
}: {
  user: User;
  home: Home;
  id: string;
  tab?: string;
}) {
  const [, navigate] = useLocation();
  const org = home.orgs.find((o) => o.id === id);
  useTitle(
    tab === "ringkasan"
      ? "Ringkasan"
      : tab === "anggota"
        ? "Anggota"
        : tab === "pengaturan" && org && manages(org, user.id) && "Pengaturan",
    org?.name,
  );
  if (!org) return <Redirect to="/app" />;
  const manager = manages(org, user.id),
    view = tab === "anggota" || tab === "ringkasan" || (tab === "pengaturan" && manager) ? tab : "project";
  const all = home.projects.filter((p) => p.orgId === id),
    active = all.filter((p) => !p.archived);
  const create = canCreate(org, user.id) && (
    <Button asChild>
      <Link href={`/new?org=${org.id}`}>
        <Plus /> Project baru
      </Link>
    </Button>
  );
  return (
    <>
      <Button asChild variant="ghost" className="mb-3 -ml-2 max-sm:-mt-4 max-sm:mb-1">
        <Link href="/app">
          <ArrowLeft /> Semua organisasi
        </Link>
      </Button>
      <div className="tile overflow-hidden">
        <Cover org={org} className={org.cover ? "aspect-[5/1]" : "h-14 sm:h-28"} face="size-16 sm:size-28" />
        <div className="px-4 pb-4 sm:px-7 sm:pb-6">
          <span
            aria-hidden
            className="relative -mt-6 grid size-12 place-items-center rounded-2xl border bg-card text-2xl sm:-mt-9 sm:size-16 sm:text-4xl shadow-[0_3px_0_var(--lip)]"
          >
            <Emblem fill of={org} />
          </span>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="min-w-56 flex-1">
              <h1 className="text-2xl text-balance sm:text-3xl">{org.name}</h1>
              <p className="text-pretty text-muted-foreground max-sm:truncate max-sm:text-sm sm:mt-1">
                {org.about || "Keterangan belum ditulis"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>[data-variant]]:flex-1">
              <Link
                href={`/app/${org.id}/anggota`}
                aria-label={`${org.people.length} anggota`}
                className="mr-1 rounded-full outline-none max-sm:hidden focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <People org={org} />
              </Link>
              {canInvite(org, user.id) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    navigate(`/app/${org.id}/anggota`);
                    setTimeout(() => document.getElementById("email-undangan")?.focus(), 50);
                  }}
                >
                  <UserPlus /> Undang
                </Button>
              )}
              {create}
            </div>
          </div>
        </div>
      </div>
      <div className="my-4 sm:my-6">
        <ViewTabs
          label="Bagian organisasi"
          value={view}
          onView={(next) => navigate(`/app/${org.id}${next === "project" ? "" : `/${next}`}`)}
          items={[
            ["project", "Project"],
            ["ringkasan", "Ringkasan"],
            ["anggota", "Anggota"],
            ...(manager ? [["pengaturan", "Pengaturan"] as [string, string]] : []),
          ]}
        />
      </div>
      {view === "anggota" ? (
        <div>
          <OrgPeople user={user} org={org} projects={all} />
        </div>
      ) : view === "pengaturan" ? (
        <div className="grid items-start gap-6 lg:grid-cols-[12rem_minmax(0,1fr)]">
          <nav aria-label="Bagian pengaturan" className="flex flex-wrap gap-1 lg:sticky lg:top-4 lg:flex-col">
            {orgSections.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                className="flex min-h-10 items-center rounded-full px-4 text-[0.9375rem] font-medium text-muted-foreground outline-none hover:bg-card hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {label}
              </a>
            ))}
          </nav>
          <OrgGeneral user={user} org={org} projects={all} />
        </div>
      ) : view === "ringkasan" ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-4">
            {!org.hidden?.includes("pengumuman") && <News org={org} manager={manager} />}
            {!org.hidden?.includes("grafik") && <OrgCharts projects={active} />}
          </div>
          <OrgSide org={org} manager={manager} projects={active} />
        </div>
      ) : all.length ? (
        <OrgProjects user={user} org={org} manager={manager} projects={all} />
      ) : (
        <div className="rounded-2xl border border-dashed p-8 text-center">
          <h2 className="text-lg font-semibold">Belum ada project</h2>
          <p className="mt-1 mb-4 text-muted-foreground">
            {create
              ? "Undang orangnya dulu, lalu buat project pertama."
              : "Pemilik atau Admin yang membuat project di sini."}
          </p>
          {create}
        </div>
      )}
    </>
  );
}
