import {
  ArrowLeft,
  Bell,
  Building2,
  FolderCog,
  type LucideIcon,
  Palette,
  UserRound,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { useMedia } from "@/lib/useMedia";
import { Page } from "../Page";
import { Button } from "../ui/button";

export interface SettingsGroup {
  title: string;
  name?: string;
  items: { id: string; label: string; Icon: LucideIcon; panel: ReactNode }[];
}
export const groupIcons = {
  profile: UserRound,
  look: Palette,
  notices: Bell,
  project: FolderCog,
  people: Users,
  org: Building2,
};

/** Daftar di kiri, isinya di kanan. Di HP daftarnya tampil dulu. */
export function Settings({
  view,
  groups,
  onView,
}: {
  view: string;
  groups: SettingsGroup[];
  onView: (id: string) => void;
}) {
  const split = useMedia("(min-width: 900px)");
  const items = groups.flatMap((g) => g.items),
    chosen = items.find((i) => i.id === view),
    current = chosen ?? (split ? items[0] : undefined);
  const list = (
    <nav aria-label="Daftar pengaturan" className={split ? "w-52 shrink-0 space-y-5" : "space-y-5"}>
      {groups.map((g) => (
        <div key={g.title}>
          <h2 className="px-3 pb-1 text-sm font-medium text-muted-foreground">{g.title}</h2>
          {g.name && <p className="truncate px-3 pb-1.5 text-sm font-semibold">{g.name}</p>}
          <ul>
            {g.items.map(({ id, label, Icon }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-current={current?.id === id ? "page" : undefined}
                  onClick={() => onView(id)}
                  className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[0.9375rem] font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-accent aria-[current=page]:text-ai-ink pointer-coarse:h-12"
                >
                  <Icon aria-hidden className="size-4.5 shrink-0 text-muted-foreground" />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
  if (!split && current)
    return (
      <div className="page mx-auto max-w-3xl px-4 pt-3 pb-16 sm:px-8">
        <Button variant="ghost" className="mb-3 -ml-2" onClick={() => onView("pengaturan")}>
          <ArrowLeft /> Pengaturan
        </Button>
        <h1 className="sr-only">{current.label}</h1>
        {current.panel}
      </div>
    );
  return (
    <Page wide title="Pengaturan">
      <div className="flex gap-10">
        {list}
        {split && <div className="max-w-2xl min-w-0 flex-1">{current?.panel}</div>}
      </div>
    </Page>
  );
}
