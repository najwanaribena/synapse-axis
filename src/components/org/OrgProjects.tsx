import { Emblem, ProjectCover } from "../Emblem";
import { canCreate, type Hue, hues, type Org, type Project, workOf } from "@/shared";
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  Copy,
  Ellipsis,
  Globe,
  LayoutGrid,
  LockKeyhole,
  Palette,
  Pin,
  PinOff,
  Rows3,
  Search,
  Settings,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import type { User } from "@/lib/api";
import { daysBetween, formatDate, today } from "@/lib/dates";
import { healthOf } from "@/state/health";
import { change } from "@/state/home";
import { usePrefs } from "@/state/prefs";
import { hueNames } from "../tasks/meta";
import { Letter } from "../Letter";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { Progress } from "../ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

const filters = { semua: "Semua", ketua: "Yang kupimpin", perhatian: "Perlu perhatian", selesai: "Selesai" };
type Only = keyof typeof filters;
const orders = { target: "Target terdekat", terbaru: "Terbaru", nama: "Nama", kemajuan: "Kemajuan" };
type Order = keyof typeof orders;
const tones = {
  aman: "bg-tag-green text-tag-green-ink",
  perhatian: "bg-destructive/10 text-destructive",
  selesai: "bg-muted text-muted-foreground",
};
const VIEW = "synapse-org-view";
const savedView = () => {
  try {
    return localStorage.getItem(VIEW) === "baris" ? "baris" : "kartu";
  } catch {
    return "kartu";
  }
};
const progress = (p: Project) => {
  const work = workOf(p),
    done = work.filter((t) => t.status === "selesai").length;
  return {
    done,
    total: work.length,
    share: work.length ? (done / work.length) * 100 : 0,
    review: work.filter((t) => t.status === "review").length,
  };
};

export function OrgProjects({
  user,
  org,
  manager,
  projects,
}: {
  user: User;
  org: Org;
  manager: boolean;
  projects: Project[];
}) {
  const { pins, togglePin } = usePrefs();
  const [query, setQuery] = useState(""),
    [order, setOrder] = useState<Order>("terbaru"),
    [only, setOnly] = useState<Only>("semua"),
    [view, setView] = useState(savedView);
  const [, navigate] = useLocation();
  const leads = (p: Project) => p.members.find((m) => m.id === user.id)?.role === "Ketua";
  const show = (next: "kartu" | "baris") => {
    setView(next);
    try {
      localStorage.setItem(VIEW, next);
    } catch {
      /* pilihan berlaku sampai halaman ditutup */
    }
  };
  const compare: Record<Order, (a: Project, b: Project) => number> = {
    target: (a, b) => (a.target || "9").localeCompare(b.target || "9"),
    terbaru: (a, b) => (b.activity[0]?.at ?? 0) - (a.activity[0]?.at ?? 0),
    nama: (a, b) => a.name.localeCompare(b.name),
    kemajuan: (a, b) => progress(b).share - progress(a).share,
  };
  const found = projects
    .filter(
      (p) =>
        `${p.name} ${p.goal}`.toLowerCase().includes(query.trim().toLowerCase()) &&
        (only === "semua" || (only === "ketua" ? leads(p) : healthOf(p).id === only)),
    )
    .sort((a, b) => Number(pins.includes(b.id)) - Number(pins.includes(a.id)) || compare[order](a, b));
  const active = found.filter((p) => !p.archived),
    archived = found.filter((p) => p.archived);
  const place = (p: Project, patch: { hue?: Hue; archived?: boolean }) =>
    change(`/projects/${p.id}`, { method: "PATCH", body: patch }, (h) => ({
      ...h,
      projects: h.projects.map((x) => (x.id === p.id ? { ...x, ...patch } : x)),
    }));
  const copy = async (p: Project) => {
    const made = await change<{ id: string }>(`/projects/${p.id}/copy`);
    if (made)
      toast.success("Salinan dibuat", {
        description: "Dokumen, catatan, dan tugas ikut. Tanggal dan obrolan tidak.",
        action: { label: "Buka", onClick: () => navigate(`/p/${made.id}`) },
      });
  };

  const menu = (p: Project) => {
    const pinned = pins.includes(p.id),
      mayEdit = manager || leads(p);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative z-1 text-muted-foreground"
            aria-label={`Atur ${p.name}`}
          >
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => togglePin(p.id)}>
            {pinned ? (
              <>
                <PinOff /> Lepas sematan
              </>
            ) : (
              <>
                <Pin /> Sematkan
              </>
            )}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate(`/p/${p.id}/project`)}>
            <Settings /> Pengaturan project
          </DropdownMenuItem>
          {canCreate(org, user.id) && (
            <DropdownMenuItem onSelect={() => void copy(p)}>
              <Copy /> Buat salinan
            </DropdownMenuItem>
          )}
          {mayEdit && (
            <>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Palette /> Warna
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={p.hue ?? "biru"}
                    onValueChange={(hue) => void place(p, { hue: hue as Hue })}
                  >
                    {hues.map((h) => (
                      <DropdownMenuRadioItem key={h} value={h}>
                        <span aria-hidden className={`hue-${h} size-3 rounded-full bg-[var(--hue)]`} />
                        {hueNames[h]}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() =>
                  void place(p, { archived: !p.archived }).then(
                    (ok) => ok && toast(p.archived ? `${p.name} aktif lagi` : `${p.name} diarsipkan`),
                  )
                }
              >
                {p.archived ? (
                  <>
                    <ArchiveRestore /> Aktifkan lagi
                  </>
                ) : (
                  <>
                    <Archive /> Arsipkan
                  </>
                )}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };
  const icon = (p: Project, size: string) => (
    <span aria-hidden className={`hue-${p.hue ?? "biru"} hue-fill grid shrink-0 place-items-center ${size}`}>
      <Emblem fill of={p} />
    </span>
  );
  const link = (p: Project) => (
    <Link
      href={`/p/${p.id}`}
      className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
    >
      {p.name}
    </Link>
  );
  const pin = (p: Project) =>
    pins.includes(p.id) && (
      <Pin aria-label="Disematkan" className="size-4 shrink-0 fill-current text-ai-ink" />
    );
  const people = (p: Project) => (
    <span className="flex -space-x-1.5">
      {p.members.slice(0, 5).map((m) => (
        <span key={m.id} title={m.name} className="rounded-full ring-2 ring-card">
          <Letter of={m} className="size-6 text-xs" />
        </span>
      ))}
      <span className="sr-only">{p.members.map((m) => m.name).join(", ")}</span>
    </span>
  );
  const access = (p: Project) => (
    <span className="flex items-center gap-1.5">
      {p.open ? (
        <>
          <Globe aria-hidden className="size-3.5" /> Semua orang
        </>
      ) : (
        <>
          <LockKeyhole aria-hidden className="size-3.5" /> Yang diundang
        </>
      )}
    </span>
  );

  const health = (p: Project) => {
    const h = healthOf(p);
    return (
      <span
        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap ${tones[h.id]}`}
      >
        {h.text}
      </span>
    );
  };
  const target = (p: Project) => {
    if (!p.target) return "Tanpa target";
    const left = daysBetween(today(), p.target);
    return `Target ${formatDate(p.target)}${left > 0 && healthOf(p).id !== "selesai" ? `, ${left} hari lagi` : ""}`;
  };
  const list = (items: Project[]) =>
    view === "kartu" ? (
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((p) => {
          const n = progress(p);
          return (
            <li key={p.id} className="tile tile-open relative flex flex-col p-5">
              <ProjectCover
                of={p}
                className="-mx-5 -mt-5 mb-4 w-[calc(100%+2.5rem)]! max-w-none rounded-t-[15px]"
              />
              <div className="mb-4 flex items-start gap-2">
                {icon(p, "size-12 rounded-2xl text-2xl")}
                <span className="ml-auto flex h-8 items-center gap-1.5">
                  {health(p)}
                  {pin(p)}
                  {menu(p)}
                </span>
              </div>
              <h3 className="text-lg leading-snug font-semibold">{link(p)}</h3>
              <p className="mt-1 line-clamp-2 flex-1 text-sm text-muted-foreground">
                {p.goal || "Tujuan belum ditulis"}
              </p>
              <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
                <CalendarDays aria-hidden className="size-3.5" />
                {target(p)}
              </p>
              {n.total > 0 && (
                <div className="mt-3 text-sm">
                  <Progress value={n.share} aria-label="Tugas selesai" className="mb-2 h-2" />
                  <p className="flex justify-between gap-2">
                    <span className="text-muted-foreground">
                      {n.done} dari {n.total} tugas selesai
                    </span>
                    {n.review > 0 && (
                      <span className="font-medium text-ai-ink">{n.review} perlu diperiksa</span>
                    )}
                  </p>
                </div>
              )}
              <div className="mt-4 flex items-center justify-between gap-2 text-sm text-muted-foreground">
                {people(p)}
                {access(p)}
              </div>
            </li>
          );
        })}
      </ul>
    ) : (
      <ul className="tile divide-y">
        {items.map((p) => {
          const n = progress(p);
          return (
            <li
              key={p.id}
              className="relative flex min-h-17 items-center gap-3 px-4 py-3 first:rounded-t-2xl last:rounded-b-2xl hover:bg-muted"
            >
              {icon(p, "size-10 rounded-xl text-xl")}
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-medium">{link(p)}</h3>
                <p className="truncate text-sm text-muted-foreground">
                  {target(p)}
                  {n.review > 0 && ` · ${n.review} perlu diperiksa`}
                </p>
              </div>
              <span className="max-md:hidden">{health(p)}</span>
              <span className="max-sm:hidden">{people(p)}</span>
              <span className="w-20 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
                {Math.round(n.share)}%
                <Progress
                  value={n.share}
                  aria-label={`${n.done} dari ${n.total} tugas selesai`}
                  className="mt-1 h-1.5"
                />
              </span>
              {pin(p)}
              {menu(p)}
            </li>
          );
        })}
      </ul>
    );
  return (
    <section aria-label="Project">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-xl font-semibold max-sm:w-full">
          Project <span className="font-normal text-muted-foreground">{active.length}</span>
        </h2>
        <div className="relative min-w-40 max-sm:flex-1 sm:w-56">
          <Search
            aria-hidden
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            aria-label="Cari project"
            placeholder="Cari project"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="bg-card pl-9"
          />
        </div>
        <Select value={only} onValueChange={(v) => setOnly(v as Only)}>
          <SelectTrigger aria-label="Saring" className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(filters).map(([id, label]) => (
              <SelectItem key={id} value={id}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={order} onValueChange={(v) => setOrder(v as Order)}>
          <SelectTrigger aria-label="Urutkan" className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(orders).map(([id, label]) => (
              <SelectItem key={id} value={id}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div role="group" aria-label="Bentuk daftar" className="flex gap-1 rounded-full bg-muted p-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-pressed={view === "kartu"}
            aria-label="Tampilkan sebagai kartu"
            onClick={() => show("kartu")}
            className="text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
          >
            <LayoutGrid />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-pressed={view === "baris"}
            aria-label="Tampilkan sebagai baris"
            onClick={() => show("baris")}
            className="text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
          >
            <Rows3 />
          </Button>
        </div>
      </div>
      {active.length > 0 ? (
        list(active)
      ) : (
        <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">
          {query || only !== "semua"
            ? "Tidak ada project yang cocok dengan pencarian ini."
            : "Semua project sudah diarsipkan."}
        </p>
      )}
      {archived.length > 0 && (
        <details className="mt-6" open={!!query || undefined}>
          <summary className="mb-3 w-fit cursor-pointer rounded font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
            Arsip ({archived.length})
          </summary>
          <div className="opacity-75">{list(archived)}</div>
        </details>
      )}
    </section>
  );
}
