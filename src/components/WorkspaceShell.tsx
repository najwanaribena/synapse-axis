import { Emblem } from "./Emblem";
import { isChannel, type Project } from "@/shared";
import { ChevronDown, ChevronLeft, Menu, MessagesSquare, Settings2, UserPlus } from "lucide-react";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { useAppLook } from "@/lib/theme";
import { useTitle } from "@/lib/useTitle";
import { useMedia } from "@/lib/useMedia";
import type { Place } from "@/state/chat";
import { type Workspace, WorkspaceContext } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { AgentRoom } from "./AgentRoom";
import { AppSidebar, sections, useBadge, useSection } from "./AppSidebar";
import { AskBar } from "./AskBar";
import { AutomationPage } from "./AutomationPage";
import { CallBar } from "./chat/CallBar";
import { ChatPage } from "./chat/ChatPage";
import { ChatPanel } from "./chat/ChatPanel";
import { ContextPage } from "./ContextPage";
import { DocumentsPage } from "./DocumentsPage";
import { Finder } from "./Finder";
import { HomePage } from "./HomePage";
import { Notices } from "./Notices";
import { type Focus, OutputView } from "./OutputView";
import { ReportPage } from "./ReportPage";
import { ProjectGeneral, ProjectPeople } from "./settings/ProjectSettings";
import { groupIcons, Settings, type SettingsGroup } from "./settings/Settings";
import { TasksPage } from "./tasks/TasksPage";
import { TaskSheet } from "./tasks/TaskSheet";
import { TeamDialog } from "./TeamDialog";
import { ThemeToggle } from "./ThemeToggle";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "./ui/sheet";

type OnView = (id: string) => void;
const pages: Record<string, (onView: OnView) => ReactNode> = {
  beranda: (v) => <HomePage onView={v} />, dokumen: (v) => <DocumentsPage onView={v} />, catatan: () => <ContextPage />, laporan: () => <ReportPage />,
  tugas: (v) => <TasksPage view="tugas" onView={v} />, rencana: (v) => <TasksPage view="rencana" onView={v} />, jadwal: (v) => <TasksPage view="jadwal" onView={v} />,
  agent: (v) => <AgentRoom onView={v} />, otomatis: (v) => <AutomationPage onView={v} />,
};

/** Tampilan yang tidak punya tempat sendiri di menu, dan namanya di judul tab. */
const innerNames: Record<string, string> = { rencana: "Rencana", jadwal: "Jadwal", otomatis: "Otomatis" };
const settingViews = sections.find((s) => s.id === "pengaturan")!;
const isSettings = (view: string) => view === settingViews.id || !!settingViews.views?.includes(view);

/** Halaman yang dibuka. Alamat yang tidak dikenal jatuh ke Beranda. */
export const resolveView = (p: Project, view?: string) => (view && (view === "obrolan" || isSettings(view) || pages[view] || p.outputs.some((o) => o.id === view)) ? view : "beranda");

function BottomBar({ view, onView, onMenu }: { view: string; onView: OnView; onMenu: () => void }) {
  const section = useSection(view), more = !sections.slice(0, 4).some((s) => s.id === section);
  const tab = "relative flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-ai-ink";
  const Tab = ({ id, name, Icon }: (typeof sections)[number]) => { const [count, hint] = useBadge(id); return <button type="button" className={tab} aria-current={section === id ? "page" : undefined} onClick={() => onView(id)}><Icon aria-hidden className="size-5" />{name}{count > 0 && <span className="absolute top-1 left-[calc(50%+0.4rem)] grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[0.6875rem] text-primary-foreground">{count}<span className="sr-only"> {hint}</span></span>}</button>; };
  return <nav aria-label="Menu utama" className="bottom-bar shrink-0 border-t bg-background"><div className="flex px-1">{sections.slice(0, 4).map((s) => <Tab key={s.id} {...s} />)}<button type="button" className={tab} aria-current={more ? "page" : undefined} onClick={onMenu}><Menu aria-hidden className="size-5" />Lainnya</button></div></nav>;
}

interface Props extends Omit<Workspace, "openResult" | "openTask"> { view: string; onView: OnView; projects: ReactNode; menu: ReactNode; banner?: ReactNode; /** Pilihan "Lihat sebagai", hanya untuk data contoh. */ peek?: ReactNode; /** Sedang melihat sebagai orang lain. Call orang itu tidak ikut dibuka, supaya mikrofon tidak menyala. */ peeking?: boolean; /** Nama organisasinya, dan pengaturan akun serta organisasi yang tidak bergantung pada project. */ org?: string; settings: { personal: SettingsGroup; org?: SettingsGroup }; onDelete?: () => void }

export function WorkspaceShell({ view, onView, projects, menu, banner, peek, peeking, org, settings, onDelete, ...base }: Props) {
  useAppLook();
  const { project, online, me } = base;
  const wide = useMedia("(min-width: 768px)"), dockChat = useMedia("(min-width: 1180px)");
  const [focus, setFocus] = useState<Focus | null>(null);
  // Tautan dari luar project bisa langsung membuka satu tugas.
  const [taskId, setTaskId] = useState(() => new URLSearchParams(location.search).get("tugas"));
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatPlace, setPlace] = useState<Place>({ thread: "grup", list: true });
  const [camera, setCamera] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const output = project.outputs.find((o) => o.id === view);

  // Saluran yang sedang dibuka bisa dihapus anggota lain.
  const place = isChannel(project, chatPlace.thread) || project.members.some((m) => m.id === chatPlace.thread) ? chatPlace : { thread: "grup" };

  const openView = (id: string) => { setFocus(null); setMenuOpen(false); onView(id); main.current?.scrollTo({ top: 0 }); };
  const workspace = useMemo<Workspace>(() => ({
    ...base, openTask: setTaskId,
    openResult: (id) => {
      const task = project.tasks.find((t) => t.id === id);
      const target = project.outputs.find((o) => o.units.some((u) => u.draft?.taskId === id)) ?? project.outputs.find((o) => o.id === task?.outputId);
      if (!target) { setTaskId(id); return; }
      const unitId = target.units.find((u) => u.draft?.taskId === id)?.id ?? task?.unitId;
      setFocus(unitId ? { unitId } : null);
      onView(target.id);
      if (!dockChat) setChatOpen(false);
    },
  }), [project, online, me, base.mode, base.send, base.invite, dockChat]);

  const onlineIds = new Set(online.map((o) => o.id));
  const team = [...project.members].sort((a, b) => Number(onlineIds.has(b.id)) - Number(onlineIds.has(a.id)));
  const sidebar = <AppSidebar org={org} view={view} onView={openView} menu={menu} projects={<>
    <DropdownMenuItem onSelect={() => setTeamOpen(true)}><UserPlus /> Undang anggota</DropdownMenuItem>
    <DropdownMenuItem onSelect={() => openView("project")}><Settings2 /> Pengaturan project</DropdownMenuItem>
    <DropdownMenuSeparator />{projects}
  </>} />;
  const settingGroups: SettingsGroup[] = [settings.personal, { title: "Project", name: project.name, items: [
    { id: "project", label: "Umum", Icon: groupIcons.project, panel: <ProjectGeneral onDelete={onDelete} /> },
    { id: "anggota", label: "Anggota", Icon: groupIcons.people, panel: <ProjectPeople /> },
  ] }, ...(settings.org ? [settings.org] : [])];
  const group = settingGroups.find((g) => g.items.some((i) => i.id === view)), setting = group?.items.find((i) => i.id === view);
  useTitle(output?.name ?? innerNames[view] ?? (isSettings(view) ? "Pengaturan" : sections.find((s) => s.id === view)?.name), setting?.label, group ? group.name : project.name);
  const faces = <ul aria-label="Anggota tim" className={`-space-x-1.5 px-1 ${peek ? "flex" : "hidden @4xl:flex"}`}>{team.slice(0, 5).map((m) => <li key={m.id} title={`${m.name}, ${m.role}${onlineIds.has(m.id) ? ", sedang online" : ""}`} className={`rounded-full ring-2 ${onlineIds.has(m.id) ? "ring-[#2c9a5b]" : "ring-background"}`}><ActorAvatar project={project} id={m.id} size="default" /><span className="sr-only">{m.name}{onlineIds.has(m.id) && ", sedang online"}</span></li>)}</ul>;
  const openNotes = () => { if (!dockChat) setChatOpen(false); openView("catatan"); };
  const panelOpen = chatOpen && view !== "obrolan";
  const chat = <ChatPanel place={place} go={setPlace} onClose={() => setChatOpen(false)} onOpenNotes={openNotes} />;

  return (
    <WorkspaceContext value={workspace}>
      <div className="flex h-dvh md:gap-1 md:p-2 md:pl-0">
        {wide ? <aside aria-label="Menu" className="w-60 shrink-0">{sidebar}</aside> : (
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}><SheetContent side="left" aria-describedby={undefined} className="gap-0 bg-[var(--stage)]! pt-9"><SheetTitle className="sr-only">Menu</SheetTitle>{sidebar}</SheetContent></Sheet>
        )}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background md:rounded-[1.25rem] md:border md:shadow-[0_3px_0_var(--lip)]">
          <header className="@container flex h-14 shrink-0 items-center gap-1.5 border-b px-3 text-sm md:px-4">
            {output ? <Button variant="ghost" onClick={() => openView("dokumen")}><ChevronLeft /> Dokumen</Button> : !wide && <p className="min-w-0 truncate px-1 text-base font-semibold"><Emblem owner="project" of={project} /> {project.name}</p>}
            <div className={output || !wide ? "ml-auto shrink-0" : ""}><Finder onView={openView} onUnit={(outputId, unitId) => { onView(outputId); setFocus({ unitId }); }} onChat={(thread, root) => { setPlace({ thread, root }); openView("obrolan"); }} /></div>
            <div className="flex shrink-0 items-center gap-1.5 md:ml-auto">
            {peek ? <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" className="hidden pr-2.5 pl-1 @4xl:inline-flex" aria-label="Lihat sebagai anggota lain">{faces}<span className="hidden @5xl:inline">Lihat sebagai</span><ChevronDown className="text-muted-foreground" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-72">{peek}</DropdownMenuContent></DropdownMenu> : faces}
            {wide && <Button variant="outline" aria-label="Undang anggota" onClick={() => setTeamOpen(true)}><UserPlus /><span className="hidden @4xl:inline">Undang</span></Button>}
            {wide && <ThemeToggle />}
            <Notices onOpen={({ taskId: id, view: target, thread, root }) => { if (target === "obrolan") { setPlace({ thread: thread ?? "grup", root }); openView("obrolan"); } else if (id && project.tasks.some((t) => t.id === id)) { target ? workspace.openResult(id) : setTaskId(id); } else if (target) openView(target); }} />
            {view !== "obrolan" && <Button variant={chatOpen && dockChat ? "secondary" : "ghost"} aria-label="Obrolan tim" aria-expanded={chatOpen} onClick={() => setChatOpen(!chatOpen)}><MessagesSquare /><span className="hidden @4xl:inline">Obrolan</span></Button>}
            </div>
          </header>
          {banner}
          {!peeking && <CallBar camera={camera} onOpenNotes={openNotes} />}
          <main ref={main} className="min-h-0 flex-1 overflow-y-auto">{output ? <OutputView key={output.id} output={output} focus={focus} /> : view === "obrolan"
            ? <ChatPage place={place} go={setPlace} onOpenNotes={openNotes} onCall={(thread, withCamera) => { setCamera(withCamera); void base.send({ type: "call.join", thread }); }} /> : isSettings(view) ? <Settings view={view} groups={settingGroups} onView={openView} /> : pages[view]?.(openView)}</main>
          {output && output.units.length > 0 && <div className="px-4 pt-2 pb-4 sm:px-8"><div className="mx-auto max-w-3xl"><AskBar key={output.id} outputId={output.id} /></div></div>}
          {!wide && <BottomBar view={view} onView={openView} onMenu={() => setMenuOpen(true)} />}
        </div>
        {dockChat ? panelOpen && <aside aria-label="Panel obrolan" className="arrive w-[21rem] shrink-0 overflow-hidden rounded-[1.25rem] border bg-background shadow-[0_3px_0_var(--lip)]">{chat}</aside> : (
          <Sheet open={panelOpen} onOpenChange={setChatOpen}><SheetContent aria-describedby={undefined} showCloseButton={false} className="data-[side=right]:w-full"><SheetTitle className="sr-only">Obrolan</SheetTitle>{chat}</SheetContent></Sheet>
        )}
      </div>
      <TeamDialog open={teamOpen} onOpenChange={setTeamOpen} />
      <TaskSheet taskId={taskId} onClose={() => setTaskId(null)} />
    </WorkspaceContext>
  );
}
