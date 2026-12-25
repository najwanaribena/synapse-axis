import type { Member, Project } from "@/shared";
import { SmilePlus, Users } from "lucide-react";
import { Tooltip } from "radix-ui";
import { formatDate, today } from "@/lib/dates";
import { usePresence } from "@/state/presence";
import { useWorkspace } from "@/state/workspace";
import { sections } from "./AppSidebar";
import { PresenceAvatar } from "./PresenceAvatar";
import { openTasks } from "./org/PersonDialog";
import { StatusDot } from "./tasks/meta";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

const SHOWN = 5;
const placeName = (p: Project, view: string) =>
  p.outputs.find((o) => o.id === view)?.name ??
  sections.find((s) => s.id === view || s.views?.includes(view))?.name ??
  "Beranda";
const round =
  "relative rounded-full outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-ring";

interface Doors {
  onTeam: () => void;
  onStatus: () => void;
}
function Face({ member, onTeam, onStatus }: Doors & { member: Member }) {
  const { project, me, openTask } = useWorkspace(),
    { online, view, status, text } = usePresence()(member.id);
  const mine = member.id === me.id,
    tasks = openTasks([project], member.id),
    now = today();
  const where = online && !mine && view !== undefined ? `Sedang membuka ${placeName(project, view)}` : text,
    doing = status && `${status.emoji} ${status.text}`;
  return (
    <DropdownMenu>
      <Tooltip.Root>
        <Tooltip.Trigger
          asChild
          onFocus={(e) => {
            if (!e.currentTarget.matches(":focus-visible")) e.preventDefault();
          }}
        >
          <DropdownMenuTrigger
            aria-label={`${member.name}, ${member.role}, ${[status?.text, where].filter(Boolean).join(", ").toLowerCase()}`}
            className={`block ${round}`}
          >
            <PresenceAvatar id={member.id} />
            {status && (
              <span aria-hidden className="absolute -top-1.5 -right-1 text-sm leading-none">
                {status.emoji}
              </span>
            )}
          </DropdownMenuTrigger>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            sideOffset={8}
            collisionPadding={8}
            className="z-50 rounded-xl bg-foreground px-3 py-1.5 text-center text-sm text-background shadow-lg"
          >
            <p className="font-medium">
              {member.name}
              {mine && " (kamu)"}
            </p>
            {doing && <p>{doing}</p>}
            <p className="text-xs opacity-75">{where}</p>
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
      <DropdownMenuContent align="end" className="w-72">
        <div className="flex items-center gap-3 px-2 pt-2 pb-1.5">
          <PresenceAvatar id={member.id} size="lg" />
          <p className="min-w-0 flex-1 leading-tight">
            <span className="block truncate font-semibold">
              {member.name}
              <span className="font-normal text-muted-foreground">
                {" "}
                · {mine ? `${member.role}, kamu` : member.role}
              </span>
            </span>
            <span className="block truncate text-sm text-muted-foreground">{where}</span>
          </p>
        </div>
        {doing && (
          <p className="mx-2 mb-1.5 rounded-xl bg-muted px-3 py-2 text-sm">
            {doing}
            {status.until > 0 && (
              <span className="text-muted-foreground">
                {" "}
                · sampai{" "}
                {new Date(status.until).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
          </p>
        )}
        {mine && (
          <DropdownMenuItem onSelect={onStatus}>
            <SmilePlus /> {doing ? "Ubah status" : "Atur status"}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>
          {tasks.length ? `Belum selesai (${tasks.length})` : "Tidak ada tugas yang belum selesai"}
        </DropdownMenuLabel>
        {tasks.slice(0, 4).map(({ task: t }) => (
          <DropdownMenuItem key={t.id} onSelect={() => openTask(t.id)}>
            <StatusDot status={t.status} />
            <span className="min-w-0 flex-1 truncate">{t.title}</span>
            {t.due && (
              <span
                className={`shrink-0 text-xs ${t.due < now ? "font-medium text-destructive" : "text-muted-foreground"}`}
              >
                {t.due < now ? "Terlambat" : formatDate(t.due)}
              </span>
            )}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onTeam}>
          <Users /> Lihat semua anggota
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Anggota tim di pojok atas, yang sedang online lebih dulu. Arahkan untuk melihat namanya, tekan untuk melihat tugasnya. */
export function TeamFaces(doors: Doors) {
  const { project } = useWorkspace(),
    of = usePresence();
  const team = [...project.members].sort((a, b) => Number(of(b.id).online) - Number(of(a.id).online)),
    rest = team.length - SHOWN;
  return (
    <Tooltip.Provider delayDuration={150} disableHoverableContent>
      <ul aria-label="Anggota tim" className="hidden gap-1.5 px-1 @4xl:flex">
        {team.slice(0, SHOWN).map((m) => (
          <li key={m.id}>
            <Face member={m} {...doors} />
          </li>
        ))}
        {rest > 0 && (
          <li>
            <button
              type="button"
              aria-label={`Lihat ${rest} anggota lain`}
              onClick={doors.onTeam}
              className={`${round} grid size-8 place-items-center bg-muted text-xs font-semibold`}
            >
              +{rest}
            </button>
          </li>
        )}
      </ul>
    </Tooltip.Provider>
  );
}
