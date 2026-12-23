import { savePicture } from "@/state/pictures";
import { Emblem } from "../Emblem";
import { ArrowRight, Pin, Plus } from "lucide-react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import type { User } from "@/lib/api";
import { formatDate, today } from "@/lib/dates";
import { useTitle } from "@/lib/useTitle";
import { addOrg, answerInvitation, hasInvitation, invitation, orgOf, roleIn, togglePin, useOrgs, usePins } from "@/state/orgs";
import { localProjects } from "@/state/projects";
import { taskHref, waitingFor } from "@/state/waiting";
import { FormDialog } from "../FormDialog";
import { identityFields } from "../settings/parts";
import { Button } from "../ui/button";
import { Cover, People } from "./Cover";

export function OrgList({ user }: { user: User }) {
  const orgs = useOrgs(user), pins = usePins(user), [, navigate] = useLocation();
  useTitle("Organisasimu");
  const projects = localProjects(user).filter((p) => !orgOf(orgs, p.id)?.archived?.includes(p.id));
  const waiting = projects.flatMap((project) => waitingFor(project, user.id).map((task) => ({ project, task }))).sort((a, b) => Number(b.task.status === "review") - Number(a.task.status === "review") || (a.task.due || "9").localeCompare(b.task.due || "9"));
  const sorted = [...orgs].sort((a, b) => Number(pins.includes(b.id)) - Number(pins.includes(a.id)));
  const create = (trigger: React.ReactNode) => (
    <FormDialog trigger={trigger} title="Organisasi baru" description="Tempat untuk project dan orang yang sama, misalnya satu himpunan atau satu kantor." submitLabel="Buat organisasi" fields={identityFields("organisasi", { name: "", about: "", icon: "" })}
      onSubmit={(v) => { const org = addOrg(user, { name: v.name, about: v.about, icon: v.icon }); if (v.picture) savePicture(user, "org", org.id, "icon", v.picture); toast.success("Organisasi dibuat"); navigate(`/app/${org.id}`); return true; }} />
  );
  const now = today(), asked = hasInvitation(user);
  return (
    <>
      <section aria-labelledby="org-list">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1 id="org-list" className="text-3xl">Organisasimu</h1>{create(<Button variant="outline"><Plus /> Organisasi baru</Button>)}</div>
        {!orgs.length && <div className="rounded-2xl border border-dashed p-8 text-center"><h2 className="text-lg font-semibold">Belum ada organisasi</h2><p className="mt-1 text-muted-foreground">Buat satu untuk timmu, atau tunggu undangan dari orang lain.</p></div>}
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {sorted.map((o) => { const inside = projects.filter((p) => orgOf(orgs, p.id) === o), pinned = pins.includes(o.id); return (
            <li key={o.id} className="tile tile-open relative flex min-w-0 flex-col overflow-hidden">
              <Cover org={o} className="h-26" face="size-24" />
              <div className="flex flex-1 flex-col px-5 pb-5">
                <span aria-hidden className="relative -mt-7 mb-3 grid size-14 place-items-center rounded-2xl border bg-card text-3xl shadow-[0_2px_0_var(--lip)]"><Emblem fill owner="org" of={o} /></span>
                <h2 className="pr-10 text-lg leading-snug font-semibold"><Link href={`/app/${o.id}`} className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50">{o.name}</Link></h2>
                <p className="mt-0.5 flex-1 text-[0.9375rem] text-muted-foreground">{o.about || "Keterangan belum ditulis"}</p>
                {inside.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5 text-sm">{inside.slice(0, 3).map((p) => <li key={p.id} className="relative z-1 max-w-full"><Link href={`/p/${p.id}`} className="block truncate rounded-full bg-muted px-3 py-1.5 outline-none hover:bg-accent hover:text-ai-ink focus-visible:ring-3 focus-visible:ring-ring/50"><Emblem owner="project" of={p} /> {p.name}</Link></li>)}{inside.length > 3 && <li className="px-1 py-1 text-muted-foreground">+{inside.length - 3}</li>}</ul>}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"><People org={o} /><span>{o.people.length} orang · {roleIn(o, user.id)}</span></div>
              </div>
              <Button variant="ghost" size="icon" aria-pressed={pinned} aria-label={pinned ? `Lepas sematan ${o.name}` : `Sematkan ${o.name}`} onClick={() => togglePin(user, o.id)} className={`absolute top-28 right-3 ${pinned ? "text-ai-ink" : "text-muted-foreground"}`}><Pin className={pinned ? "fill-current" : ""} /></Button>
            </li>
          ); })}
        </ul>
      </section>

      {asked && <div className="tile mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 p-4"><span aria-hidden className="hue-hijau hue-fill grid size-12 shrink-0 place-items-center rounded-2xl text-2xl"><Emblem fill owner="org" of={invitation.org} /></span><p className="min-w-48 flex-1"><span className="font-medium">{invitation.by} mengundangmu ke {invitation.org.name}</span><span className="block text-sm text-muted-foreground">{invitation.org.about}. {invitation.org.people.length} orang di dalamnya.</span></p><div className="flex gap-2"><Button variant="outline" onClick={() => { answerInvitation(user, false); toast("Undangan ditolak"); }}>Tolak</Button><Button onClick={() => { answerInvitation(user, true); toast.success(`Kamu bergabung ke ${invitation.org.name}`); }}>Gabung</Button></div></div>}
      {waiting.length > 0 && <section aria-labelledby="menunggu" className="mt-10"><h2 id="menunggu" className="mb-3 font-semibold text-muted-foreground">Menunggu kamu</h2>
          <ul className="tile divide-y overflow-hidden">{waiting.slice(0, 3).map(({ project: p, task: t }) => (
            <li key={`${p.id}${t.id}`}><Link href={taskHref(p, t)} className="group flex min-h-17 items-center gap-3 px-4 py-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{t.title}</span><span className="block truncate text-sm text-muted-foreground"><Emblem owner="project" of={p} /> {p.name}</span></span>
              <span className={`shrink-0 text-sm ${t.due && t.due < now ? "font-medium text-destructive" : t.status === "review" ? "font-medium text-ai-ink" : "text-muted-foreground"}`}>{t.status === "review" ? "Perlu diperiksa" : t.due ? formatDate(t.due) : ""}</span><ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" /></Link></li>
          ))}</ul>
        </section>}
    </>
  );
}
