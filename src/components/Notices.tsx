import { nameOf } from "@/shared";
import { Bell } from "lucide-react";
import { useState } from "react";
import { timeAgo } from "@/lib/dates";
import { usePrefs } from "@/state/prefs";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const readSeen = (key: string) => {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
};

/** Kabar yang langsung menyangkut pengguna. Yang belum dibaca dihitung sejak daftar ini terakhir dibuka. */
export function Notices({
  onOpen,
}: {
  onOpen: (notice: { taskId?: string; view?: string; thread?: string; root?: string }) => void;
}) {
  const { project, me } = useWorkspace();
  const key = `synapse-seen:${project.id}:${me.id}`;
  const { muted } = usePrefs();
  const [, refresh] = useState(0),
    [since, setSince] = useState(0);
  const seen = readSeen(key),
    mine = project.notices.filter((n) => n.to === me.id && !(n.kind && muted.includes(n.kind))).slice(0, 20),
    unread = mine.filter((n) => n.at > seen).length;
  // Tanda "baru" tetap terlihat selama daftarnya terbuka.
  const toggle = (open: boolean) => {
    if (!open) return;
    setSince(seen);
    try {
      localStorage.setItem(key, String(Date.now()));
    } catch {
      /* semua akan terhitung baru lagi */
    }
    refresh((n) => n + 1);
  };
  return (
    <DropdownMenu onOpenChange={toggle}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={unread ? `Pemberitahuan, ${unread} belum dibaca` : "Pemberitahuan"}
        >
          <Bell />
          {unread > 0 && (
            <span
              aria-hidden
              className="absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#e5484d] px-1 text-[0.6875rem] leading-none font-semibold text-white"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-[70vh] w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto p-1.5"
      >
        <DropdownMenuLabel className="text-sm font-semibold text-foreground">Pemberitahuan</DropdownMenuLabel>
        {mine.length === 0 && (
          <p className="px-2 pt-1 pb-4 text-sm text-muted-foreground">
            Belum ada kabar untukmu. Tugas, komentar, dan draf baru akan muncul di sini.
          </p>
        )}
        {mine.map((n) => (
          <DropdownMenuItem
            key={n.id}
            onSelect={() => onOpen(n)}
            className="items-start gap-3 rounded-xl px-2 py-2.5"
          >
            <ActorAvatar project={project} id={n.from} size="default" />
            <span className="min-w-0 flex-1 text-sm leading-snug">
              <span className="line-clamp-3 break-words">
                <span className="font-semibold">{nameOf(project, n.from)}</span> {n.text}
              </span>
              <span className="text-xs text-muted-foreground">{timeAgo(n.at)}</span>
            </span>
            {n.at > since && (
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary">
                <span className="sr-only">Baru</span>
              </span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
