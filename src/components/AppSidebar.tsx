import { Emblem } from "./Emblem";
import {
  Bot,
  ChartNoAxesColumn,
  ChevronsUpDown,
  FileText,
  House,
  ListTodo,
  type LucideIcon,
  MessagesSquare,
  Settings,
  StickyNote,
} from "lucide-react";
import type { ReactNode } from "react";
import { useUnread } from "@/state/chat";
import { usePresence } from "@/state/presence";
import { useWorkspace } from "@/state/workspace";
import { PresenceAvatar } from "./PresenceAvatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "./ui/dropdown-menu";

/** Tujuh halaman utama dan pengaturan. `views` adalah tampilan lain yang masih bagian dari halaman itu. */
export const sections: { id: string; name: string; Icon: LucideIcon; views?: string[] }[] = [
  { id: "beranda", name: "Beranda", Icon: House },
  { id: "agent", name: "Agent", Icon: Bot, views: ["daftar-agent", "otomatis"] },
  { id: "obrolan", name: "Obrolan", Icon: MessagesSquare },
  { id: "tugas", name: "Tugas", Icon: ListTodo, views: ["rencana", "jadwal"] },
  { id: "dokumen", name: "Dokumen", Icon: FileText },
  { id: "catatan", name: "Catatan", Icon: StickyNote },
  { id: "laporan", name: "Laporan", Icon: ChartNoAxesColumn },
  {
    id: "pengaturan",
    name: "Pengaturan",
    Icon: Settings,
    views: ["profil", "tampilan", "pemberitahuan", "project", "anggota", "organisasi", "orang"],
  },
];

export function useSection(view: string) {
  const { project } = useWorkspace();
  return project.outputs.some((o) => o.id === view)
    ? "dokumen"
    : (sections.find((s) => s.id === view || s.views?.includes(view))?.id ?? "beranda");
}
/** Angka di menu hanya untuk hal yang menunggu dibaca, menunggu keputusan, atau sedang berjalan. */
export function useBadge(id: string): [number, string] {
  const { project } = useWorkspace(),
    { total } = useUnread();
  if (id === "obrolan") return [total, "pesan belum dibaca"];
  if (id === "dokumen")
    return [project.outputs.flatMap((o) => o.units).filter((u) => u.draft).length, "draf perlu diperiksa"];
  if (id === "agent") return [project.runs.filter((r) => r.state === "jalan").length, "sedang bekerja"];
  return [0, ""];
}

function Item({
  id,
  name,
  Icon,
  active,
  onView,
}: {
  id: string;
  name: string;
  Icon: LucideIcon;
  active: boolean;
  onView: (id: string) => void;
}) {
  const [count, hint] = useBadge(id);
  return (
    <li className={id === "pengaturan" ? "mt-auto pt-2" : ""}>
      <button
        type="button"
        data-tour={id}
        aria-current={active ? "page" : undefined}
        onClick={() => onView(id)}
        className="flex h-10 w-full items-center gap-3 rounded-full px-3.5 text-left text-[0.9375rem] font-medium text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-[0_2px_0_var(--lip)]"
      >
        <Icon aria-hidden className={`size-[1.125rem] shrink-0 ${active ? "text-ai-ink" : ""}`} />
        <span className="flex-1 truncate">{name}</span>
        {count > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
            {count}
            <span className="sr-only"> {hint}</span>
          </span>
        )}
      </button>
    </li>
  );
}

const trigger =
  "flex w-full items-center gap-2.5 rounded-2xl p-2 text-left text-sm outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-sidebar-accent";

export function AppSidebar({
  view,
  onView,
  projects,
  menu,
  org,
}: {
  org?: string;
  view: string;
  onView: (id: string) => void;
  projects: ReactNode;
  menu: ReactNode;
}) {
  const { project, me } = useWorkspace(),
    { status } = usePresence()(me.id);
  const section = useSection(view);
  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <DropdownMenu>
        <DropdownMenuTrigger className={trigger} aria-label={`Project ${project.name}. Pindah project`}>
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-card text-lg shadow-[0_2px_0_var(--lip)]"
          >
            <Emblem fill of={project} />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="line-clamp-2 font-semibold">{project.name}</span>
            {org && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{org}</span>}
          </span>
          <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          {projects}
        </DropdownMenuContent>
      </DropdownMenu>
      <nav aria-label="Menu utama" className="min-h-0 flex-1 overflow-y-auto">
        <ul className="flex min-h-full flex-col gap-1">
          {sections.map((s) => (
            <Item key={s.id} {...s} active={section === s.id} onView={onView} />
          ))}
        </ul>
      </nav>
      <DropdownMenu>
        <DropdownMenuTrigger className={trigger} aria-label={`Akun ${me.name}, ${me.role}`}>
          <PresenceAvatar id={me.id} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate font-semibold">{me.name}</span>
            <span className="block truncate text-muted-foreground">
              {status ? `${status.emoji} ${status.text}` : me.role}
            </span>
          </span>
          <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          {menu}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
