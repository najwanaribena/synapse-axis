import { Emblem } from "../Emblem";
import { nameOf, type Org, type Project } from "@/shared";
import { ExternalLink, Megaphone, Plus, X } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "wouter";
import { formatDate, timeAgo, today } from "@/lib/dates";
import { sendOrg } from "@/state/home";
import { taskHref } from "@/state/waiting";
import { ActorAvatar } from "../ActorAvatar";
import { FormDialog } from "../FormDialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";

interface Props {
  org: Org;
  manager: boolean;
}
const safeUrl = (text: string) => {
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.hostname.includes(".") ? url.href : null;
  } catch {
    return null;
  }
};

function Block({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="tile p-4">
      <div className="mb-2 flex min-h-8 items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function News({ org, manager }: Props) {
  const news = org.news ?? [];
  if (!news.length && !manager) return null;
  const add = (
    <FormDialog
      trigger={
        <Button variant="outline" size="sm">
          <Plus /> Tulis
        </Button>
      }
      title="Pengumuman baru"
      description={`Dilihat semua orang di ${org.name}.`}
      submitLabel="Umumkan"
      fields={[
        {
          name: "text",
          label: "Isi",
          validate: (v) => (v.length < 5 ? "Tulis pengumumannya, minimal 5 huruf." : undefined),
          render: (p) => (
            <Textarea
              {...p}
              rows={3}
              maxLength={300}
              placeholder="Misalnya: rapat pengurus Jumat pukul 19.00"
            />
          ),
        },
      ]}
      onSubmit={(v) => sendOrg(org.id, { type: "news.add", text: v.text })}
    />
  );
  const item = (n: (typeof news)[number]) => (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <p className="break-words whitespace-pre-line">{n.text}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {org.people.find((p) => p.id === n.by)?.name ?? "Mantan anggota"}, {timeAgo(n.at)}
        </p>
      </div>
      {manager && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Hapus pengumuman: ${n.text.slice(0, 30)}`}
          onClick={() => void sendOrg(org.id, { type: "news.delete", newsId: n.id })}
        >
          <X />
        </Button>
      )}
    </div>
  );
  return (
    <section aria-label="Pengumuman" className="tile p-4 sm:p-5">
      <div className="mb-2 flex min-h-8 items-center gap-2">
        <Megaphone aria-hidden className="size-4.5 text-ai-ink" />
        <h2 className="flex-1 font-semibold">Pengumuman</h2>
        {manager && add}
      </div>
      {news.length ? (
        item(news[0])
      ) : (
        <p className="text-muted-foreground">Belum ada. Tulis hal yang perlu diketahui semua orang.</p>
      )}
      {news.length > 1 && (
        <details className="mt-3">
          <summary className="w-fit cursor-pointer rounded text-sm font-medium text-ai-ink outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            {news.length - 1} pengumuman sebelumnya
          </summary>
          <ul className="mt-3 space-y-3 border-t pt-3">
            {news.slice(1).map((n) => (
              <li key={n.id}>{item(n)}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Links({ org, manager }: Props) {
  const links = org.links ?? [];
  if (!links.length && !manager) return null;
  return (
    <Block
      title="Tautan penting"
      action={
        manager && (
          <FormDialog
            trigger={
              <Button variant="ghost" size="icon-sm" aria-label="Tambah tautan">
                <Plus />
              </Button>
            }
            title="Tautan baru"
            description="Halaman yang sering dibuka, misalnya folder bersama."
            submitLabel="Tambah"
            fields={[
              {
                name: "name",
                label: "Nama",
                validate: (v) => (v ? undefined : "Beri nama tautan ini."),
                render: (p) => <Input {...p} maxLength={50} autoComplete="off" />,
              },
              {
                name: "url",
                label: "Alamat",
                validate: (v) =>
                  safeUrl(v) ? undefined : "Tulis alamat yang benar, misalnya drive.google.com.",
                render: (p) => (
                  <Input {...p} inputMode="url" maxLength={500} autoComplete="off" placeholder="https://" />
                ),
              },
            ]}
            onSubmit={(v) => sendOrg(org.id, { type: "link.add", name: v.name, url: safeUrl(v.url)! })}
          />
        )
      }
    >
      {links.length === 0 && <p className="text-sm text-muted-foreground">Belum ada tautan.</p>}
      <ul className="-mx-2">
        {links.map((l) => (
          <li key={l.id} className="flex items-center">
            <a
              href={l.url}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 text-[0.9375rem] outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ExternalLink aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{l.name}</span>
              <span className="sr-only">, buka di tab baru</span>
            </a>
            {manager && (
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground"
                aria-label={`Hapus tautan ${l.name}`}
                onClick={() => void sendOrg(org.id, { type: "link.delete", linkId: l.id })}
              >
                <X />
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Block>
  );
}

/** Kabar dari semua project di organisasi yang diikuti pengguna. */
export function OrgSide({ projects, ...props }: Props & { projects: Project[] }) {
  const shown = (id: "tenggat" | "tautan" | "kegiatan") => !props.org.hidden?.includes(id),
    now = today();
  const due = projects
    .flatMap((project) =>
      project.tasks
        .filter((t) => t.type !== "epic" && t.due >= now && t.due && t.status !== "selesai")
        .map((task) => ({ project, task })),
    )
    .sort((a, b) => a.task.due.localeCompare(b.task.due))
    .slice(0, 5);
  const activity = projects
    .flatMap((project) => project.activity.map((entry) => ({ project, entry })))
    .sort((a, b) => b.entry.at - a.entry.at)
    .slice(0, 5);
  return (
    <div className="space-y-4">
      {shown("tenggat") && (
        <Block title="Tenggat terdekat">
          {due.length ? (
            <ul className="-mx-2">
              {due.map(({ project: p, task: t }) => (
                <li key={`${p.id}${t.id}`}>
                  <Link
                    href={taskHref(p, t)}
                    className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-1.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <Emblem of={p} />
                    <span className="sr-only">{p.name}: </span>
                    <span className="line-clamp-2 min-w-0 flex-1 text-[0.9375rem] leading-snug">
                      {t.title}
                    </span>
                    <span
                      className={`shrink-0 text-sm ${t.due === now ? "font-medium text-destructive" : "text-muted-foreground"}`}
                    >
                      {t.due === now ? "Hari ini" : formatDate(t.due)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Tidak ada tenggat yang dekat.</p>
          )}
        </Block>
      )}
      {shown("tautan") && <Links {...props} />}
      {shown("kegiatan") && (
        <Block title="Kegiatan terbaru">
          {activity.length ? (
            <ol className="space-y-3">
              {activity.map(({ project: p, entry: a }) => (
                <li key={a.id + p.id} className="flex gap-2.5 text-sm">
                  <ActorAvatar project={p} id={a.actor} />
                  <p className="min-w-0 flex-1 break-words">
                    <span className="font-medium">{nameOf(p, a.actor)}</span> {a.text}{" "}
                    <span className="text-muted-foreground">
                      di {p.name}, {timeAgo(a.at)}
                    </span>
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">Belum ada kegiatan.</p>
          )}
        </Block>
      )}
    </div>
  );
}
