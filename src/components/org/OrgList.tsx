import { type Home, roleIn } from "@/shared";
import { Emblem } from "../Emblem";
import { ArrowRight, Pin, Plus, Sparkles, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import type { User } from "@/lib/api";
import { formatDate, today } from "@/lib/dates";
import { useTitle } from "@/lib/useTitle";
import { change, savePicture } from "@/state/home";
import { usePrefs } from "@/state/prefs";
import { taskHref, waitingFor } from "@/state/waiting";
import { FormDialog } from "../FormDialog";
import { Face } from "../landing/Face";
import { identityFields } from "../settings/parts";
import { Button } from "../ui/button";
import { Cover, People } from "./Cover";

export function OrgList({ user, home: { orgs, projects: all, invitations } }: { user: User; home: Home }) {
  const { pins, togglePin } = usePrefs(),
    [, navigate] = useLocation();
  useTitle(orgs.length ? "Organisasimu" : "Selamat datang");
  const projects = all.filter((p) => !p.archived);
  const waiting = projects
    .flatMap((project) => waitingFor(project, user.id).map((task) => ({ project, task })))
    .sort(
      (a, b) =>
        Number(b.task.status === "review") - Number(a.task.status === "review") ||
        (a.task.due || "9").localeCompare(b.task.due || "9"),
    );
  const sorted = [...orgs].sort((a, b) => Number(pins.includes(b.id)) - Number(pins.includes(a.id)));
  const create = (trigger: React.ReactNode) => (
    <FormDialog
      trigger={trigger}
      title="Organisasi baru"
      description="Tempat untuk project dan orang yang sama, misalnya satu himpunan atau satu kantor."
      submitLabel="Buat organisasi"
      fields={identityFields("organisasi", { name: "", about: "", icon: "" })}
      onSubmit={async (v) => {
        const made = await change<{ id: string }>("/orgs", {
          body: { name: v.name, about: v.about, icon: v.icon },
        });
        if (!made) return false;
        await savePicture("orgs", made.id, "picture", v.picture);
        toast.success("Organisasi dibuat");
        navigate(`/app/${made.id}`);
        return true;
      }}
    />
  );
  const [opening, setOpening] = useState(false);
  const openSample = async () => {
    setOpening(true);
    const made = await change<{ id: string }>("/samples", { body: {} });
    if (made) navigate(`/p/${made.id}`);
    else setOpening(false);
  };
  const now = today();
  const card =
    "tile tile-open flex size-full flex-col items-start gap-1 p-5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60";
  const welcome = (
    <section aria-labelledby="sambutan" className="mx-auto max-w-2xl pt-4 text-center md:pt-12">
      <div aria-hidden className="flex justify-center gap-1">
        {(["penulis", "umum", "desainer"] as const).map((role) => (
          <Face
            key={role}
            role={role}
            happy
            className={role === "umum" ? "-mt-4 size-28 sm:size-36" : "mt-6 size-20 sm:size-24"}
          />
        ))}
      </div>
      <h1 id="sambutan" className="mt-3 text-3xl text-balance">
        Halo, {user.name.split(" ")[0]}! Mau mulai dari mana?
      </h1>
      <p className="mt-2 text-[1.0625rem] text-pretty text-muted-foreground">
        Synapse membantu timmu ngobrol, membagi tugas, dan membuat dokumen bersama AI
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        <li>
          <button type="button" disabled={opening} onClick={() => void openSample()} className={card}>
            <Sparkles aria-hidden className="mb-2 size-6 text-ai-ink" />
            <span className="text-lg font-semibold">
              {opening ? "Menyiapkan contoh…" : "Lihat contoh dulu"}
            </span>
            <span className="text-muted-foreground">
              Buka project yang sudah ada isinya, lalu kami kenalkan fiturnya satu per satu
            </span>
          </button>
        </li>
        <li>
          {create(
            <button type="button" className={card}>
              <Users aria-hidden className="mb-2 size-6 text-ai-ink" />
              <span className="text-lg font-semibold">Buat untuk timku</span>
              <span className="text-muted-foreground">
                Beri nama timmu, undang anggotanya, lalu buat project pertama
              </span>
            </button>,
          )}
        </li>
      </ul>
      <p className="mt-6 text-sm text-muted-foreground">
        Sudah diundang tim lain? Undangannya akan muncul di halaman ini
      </p>
    </section>
  );
  const answer = async (id: string, accept: boolean, name: string) => {
    if (await change(`/invites/${id}`, { body: { accept } }))
      accept ? toast.success(`Kamu bergabung ke ${name}`) : toast("Undangan ditolak");
  };
  return (
    <>
      {invitations.map(({ id, by, org }) => (
        <div key={id} className="tile mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
          <span
            aria-hidden
            className="hue-hijau hue-fill grid size-12 shrink-0 place-items-center rounded-2xl text-2xl"
          >
            <Emblem fill of={org} />
          </span>
          <p className="min-w-48 flex-1">
            <span className="font-medium">
              {by} mengundangmu ke {org.name}
            </span>
            <span className="block text-sm text-muted-foreground">
              {[org.about, `${org.people} orang di dalamnya`].filter(Boolean).join(" · ")}
            </span>
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => void answer(id, false, org.name)}>
              Tolak
            </Button>
            <Button onClick={() => void answer(id, true, org.name)}>Gabung</Button>
          </div>
        </div>
      ))}
      {!orgs.length ? (
        welcome
      ) : (
        <section aria-labelledby="org-list">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h1 id="org-list" className="text-3xl">
              Organisasimu
            </h1>
            {create(
              <Button variant="outline">
                <Plus /> Organisasi baru
              </Button>,
            )}
          </div>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {sorted.map((o) => {
              const inside = projects.filter((p) => p.orgId === o.id),
                pinned = pins.includes(o.id);
              return (
                <li key={o.id} className="tile tile-open relative flex min-w-0 flex-col overflow-hidden">
                  <Cover org={o} className="h-26" face="size-24" />
                  <div className="flex flex-1 flex-col px-5 pb-5">
                    <span
                      aria-hidden
                      className="relative -mt-7 mb-3 grid size-14 place-items-center rounded-2xl border bg-card text-3xl shadow-[0_2px_0_var(--lip)]"
                    >
                      <Emblem fill of={o} />
                    </span>
                    <h2 className="pr-10 text-lg leading-snug font-semibold">
                      <Link
                        href={`/app/${o.id}`}
                        className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                      >
                        {o.name}
                      </Link>
                    </h2>
                    <p className="mt-0.5 flex-1 text-[0.9375rem] text-muted-foreground">
                      {o.about || "Keterangan belum ditulis"}
                    </p>
                    {inside.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-1.5 text-sm">
                        {inside.slice(0, 3).map((p) => (
                          <li key={p.id} className="relative z-1 max-w-full">
                            <Link
                              href={`/p/${p.id}`}
                              className="block truncate rounded-full bg-muted px-3 py-1.5 outline-none hover:bg-accent hover:text-ai-ink focus-visible:ring-3 focus-visible:ring-ring/50"
                            >
                              <Emblem of={p} /> {p.name}
                            </Link>
                          </li>
                        ))}
                        {inside.length > 3 && (
                          <li className="px-1 py-1 text-muted-foreground">+{inside.length - 3}</li>
                        )}
                      </ul>
                    )}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                      <People org={o} />
                      <span>
                        {o.people.length} orang · {roleIn(o, user.id)}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-pressed={pinned}
                    aria-label={pinned ? `Lepas sematan ${o.name}` : `Sematkan ${o.name}`}
                    onClick={() => togglePin(o.id)}
                    className={`absolute top-28 right-3 ${pinned ? "text-ai-ink" : "text-muted-foreground"}`}
                  >
                    <Pin className={pinned ? "fill-current" : ""} />
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {waiting.length > 0 && (
        <section aria-labelledby="menunggu" className="mt-10">
          <h2 id="menunggu" className="mb-3 font-semibold text-muted-foreground">
            Menunggu kamu
          </h2>
          <ul className="tile divide-y overflow-hidden">
            {waiting.slice(0, 3).map(({ project: p, task: t }) => (
              <li key={`${p.id}${t.id}`}>
                <Link
                  href={taskHref(p, t)}
                  className="group flex min-h-17 items-center gap-3 px-4 py-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{t.title}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      <Emblem of={p} /> {p.name}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-sm ${t.due && t.due < now ? "font-medium text-destructive" : t.status === "review" ? "font-medium text-ai-ink" : "text-muted-foreground"}`}
                  >
                    {t.status === "review" ? "Perlu diperiksa" : t.due ? formatDate(t.due) : ""}
                  </span>
                  <ArrowRight
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
