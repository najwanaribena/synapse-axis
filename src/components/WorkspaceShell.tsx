import { Emblem } from "./Emblem";
import { isChannel, type Project } from "@/shared";
import {
  Bot,
  ChevronLeft,
  Compass,
  Menu,
  MessagesSquare,
  Settings2,
  SmilePlus,
  UserPlus,
} from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useAppLook } from "@/lib/theme";
import { useTitle } from "@/lib/useTitle";
import { useMedia } from "@/lib/useMedia";
import { directThread, peopleOf, type Place } from "@/state/chat";
import { type About, type AgentDesk, type Workspace, WorkspaceContext } from "@/state/workspace";
import { AgentList } from "./agent/AgentList";
import { AgentPage, AgentPanel } from "./agent/AgentPage";
import { AppSidebar, sections, useBadge, useSection } from "./AppSidebar";
import { AutomationPage } from "./AutomationPage";
import { CallBar } from "./chat/CallBar";
import { ChatPage } from "./chat/ChatPage";
import { ChatPanel } from "./chat/ChatPanel";
import { ContextPage } from "./ContextPage";
import { DocumentsPage } from "./DocumentsPage";
import { ErrorCatch } from "./ErrorCatch";
import { Finder } from "./Finder";
import { HomePage } from "./HomePage";
import { Notices } from "./Notices";
import { type Focus, OutputView } from "./OutputView";
import { ReportPage } from "./ReportPage";
import { ProjectGeneral, ProjectPeople } from "./settings/ProjectSettings";
import { groupIcons, Settings, type SettingsGroup } from "./settings/Settings";
import { SidePanel } from "./SidePanel";
import { StatusDialog } from "./StatusDialog";
import { TasksPage } from "./tasks/TasksPage";
import { TaskSheet } from "./tasks/TaskSheet";
import { TeamDialog } from "./TeamDialog";
import { TeamFaces } from "./TeamFaces";
import { ThemeToggle } from "./ThemeToggle";
import { Tour, tourSeen } from "./Tour";
import { Button } from "./ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "./ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "./ui/sheet";

type OnView = (id: string) => void;
const pages: Record<string, (onView: OnView) => ReactNode> = {
  beranda: (v) => <HomePage onView={v} />,
  dokumen: (v) => <DocumentsPage onView={v} />,
  catatan: () => <ContextPage />,
  laporan: () => <ReportPage />,
  tugas: (v) => <TasksPage view="tugas" onView={v} />,
  rencana: (v) => <TasksPage view="rencana" onView={v} />,
  jadwal: (v) => <TasksPage view="jadwal" onView={v} />,
  "daftar-agent": (v) => <AgentList onView={v} />,
  otomatis: (v) => <AutomationPage onView={v} />,
};

/** Tampilan yang tidak punya tempat sendiri di menu, dan namanya di judul tab. */
const innerNames: Record<string, string> = {
  rencana: "Rencana",
  jadwal: "Jadwal",
  otomatis: "Otomatis",
  "daftar-agent": "Daftar agent",
};
const settingViews = sections.find((s) => s.id === "pengaturan")!;
const isSettings = (view: string) => view === settingViews.id || !!settingViews.views?.includes(view);

/** Halaman yang dibuka. Alamat yang tidak dikenal jatuh ke Beranda. */
export const resolveView = (p: Project, view?: string) =>
  view &&
  (view === "obrolan" ||
    view === "agent" ||
    isSettings(view) ||
    pages[view] ||
    p.outputs.some((o) => o.id === view))
    ? view
    : "beranda";

function BottomBar({ view, onView, onMenu }: { view: string; onView: OnView; onMenu: () => void }) {
  const section = useSection(view),
    more = !sections.slice(0, 4).some((s) => s.id === section);
  const tab =
    "relative flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-ai-ink";
  const Tab = ({ id, name, Icon }: (typeof sections)[number]) => {
    const [count, hint] = useBadge(id);
    return (
      <button
        type="button"
        data-tour={id}
        className={tab}
        aria-current={section === id ? "page" : undefined}
        onClick={() => onView(id)}
      >
        <Icon aria-hidden className="size-5" />
        {name}
        {count > 0 && (
          <span className="absolute top-1 left-[calc(50%+0.4rem)] grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[0.6875rem] text-primary-foreground">
            {count}
            <span className="sr-only"> {hint}</span>
          </span>
        )}
      </button>
    );
  };
  return (
    <nav aria-label="Menu utama" className="bottom-bar shrink-0 border-t bg-background">
      <div className="flex px-1">
        {sections.slice(0, 4).map((s) => (
          <Tab key={s.id} {...s} />
        ))}
        <button
          type="button"
          data-tour="lainnya"
          className={tab}
          aria-current={more ? "page" : undefined}
          onClick={onMenu}
        >
          <Menu aria-hidden className="size-5" />
          Lainnya
        </button>
      </div>
    </nav>
  );
}

interface Props extends Omit<Workspace, "openResult" | "openTask" | "follow" | "agent"> {
  view: string;
  onView: OnView;
  projects: ReactNode;
  menu: ReactNode;
  banner?: ReactNode;
  /** Nama organisasinya, dan pengaturan akun serta organisasi yang tidak bergantung pada project. */ org?: string;
  settings: { personal: SettingsGroup; org?: SettingsGroup };
  onDelete?: () => void;
}

type Panel = "agent" | "obrolan" | null;
const PANEL = "synapse-panel-agent";
/** Di layar lebar panel agent terbuka sejak awal, kecuali pernah ditutup. */
const firstPanel = (): Panel => {
  try {
    return matchMedia("(min-width: 1440px)").matches && localStorage.getItem(PANEL) !== "tutup"
      ? "agent"
      : null;
  } catch {
    return null;
  }
};

export function WorkspaceShell({
  view,
  onView,
  projects,
  menu,
  banner,
  org,
  settings,
  onDelete,
  ...base
}: Props) {
  useAppLook();
  const { project, people, me } = base;
  const wide = useMedia("(min-width: 768px)"),
    dockChat = useMedia("(min-width: 1180px)");
  const [focus, setFocus] = useState<Focus | null>(null);
  // Tautan dari luar project bisa langsung membuka satu tugas.
  const [taskId, setTaskId] = useState(() => new URLSearchParams(location.search).get("tugas"));
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, showPanel] = useState<Panel>(firstPanel);
  const setPanel = (next: Panel) => {
    showPanel(next);
    if (next === "agent" || panel === "agent")
      try {
        localStorage.setItem(PANEL, next === "agent" ? "buka" : "tutup");
      } catch {
        /* pilihannya tidak diingat */
      }
  };
  const [desk, setDesk] = useState(() => ({
    thread: new URLSearchParams(location.search).get("thread") ?? "",
    agentId: "",
    about: null as About | null,
    focus: 0,
    list: !location.search.includes("thread="),
  }));
  const [chatPlace, setPlace] = useState<Place>({ thread: "grup", list: true });
  const [joined, setJoined] = useState(""),
    [callOpen, setCallOpen] = useState(false);
  // Room menggantikan isi halaman. Menunya tetap ada, dan membuka halaman lain mengecilkannya menjadi bar.
  const calling = callOpen && project.calls.some((c) => c.thread === joined && c.people.includes(me.id));
  const [teamOpen, setTeamOpen] = useState(false),
    [statusOpen, setStatusOpen] = useState(false);
  // Link yang langsung menuju satu halaman tidak disela. Turnya menunggu sampai Beranda dibuka.
  const [touring, setTouring] = useState(false);
  useEffect(() => {
    if (view === "beranda" && !tourSeen(me.id)) setTouring(true);
  }, [view, me.id]);
  const main = useRef<HTMLElement>(null);
  const output = project.outputs.find((o) => o.id === view);

  // Saluran yang sedang dibuka bisa dihapus anggota lain.
  const place =
    isChannel(project, chatPlace.thread) ||
    peopleOf(base).some((m) => directThread(m.id) === chatPlace.thread)
      ? chatPlace
      : { thread: "grup" };
  // Beranda punya kotaknya sendiri dan halaman Agent sudah menampilkan threadnya, jadi panelnya tidak diulang di sana.
  // Di Obrolan panelnya hanya muncul kalau diminta, supaya tidak ada dua kotak pesan berdampingan.
  const [beside, setBeside] = useState(false);
  useEffect(() => setBeside(false), [view]);
  const agentPanel =
      panel === "agent" && view !== "agent" && view !== "beranda" && (view !== "obrolan" || beside),
    panelOpen = agentPanel || (panel === "obrolan" && view !== "obrolan");
  // Dokumen yang sedang dibuka ikut disebut ke agent.
  useEffect(() => setDesk((d) => ({ ...d, about: output ? { outputId: output.id } : null })), [output?.id]);
  // Panel yang menempel di layar lebar tidak boleh tiba-tiba menutupi layar kecil.
  useEffect(() => {
    if (!dockChat) showPanel(null);
  }, [dockChat]);

  const openView = (id: string) => {
    setCallOpen(false);
    setFocus(null);
    setMenuOpen(false);
    onView(id);
    main.current?.scrollTo({ top: 0 });
  };
  const reveal = () => {
    if (view === "beranda") openView("agent");
    else if (view !== "agent") {
      setPanel("agent");
      setBeside(true);
    }
  };
  const agent: AgentDesk = {
    ...desk,
    setAgentId: (agentId) => setDesk((d) => ({ ...d, agentId })),
    setAbout: (about) => setDesk((d) => ({ ...d, about })),
    open: (thread, more = {}) => {
      setDesk((d) => ({
        thread,
        agentId: more.agentId ?? "",
        about: more.about ?? (output ? { outputId: output.id } : null),
        focus: d.focus + 1,
        list: !!more.list,
      }));
      reveal();
    },
    ask: async (text, more = {}) => {
      const known =
          !more.fresh &&
          (agentPanel || view === "agent") &&
          project.threads.some((t) => t.id === desk.thread),
        thread = known ? desk.thread : crypto.randomUUID();
      const ok = await base.send({
        type: "thread.send",
        thread,
        fresh: !known,
        text,
        agentId: more.agentId ?? (desk.agentId || undefined),
        ...(more.about ?? desk.about),
      });
      if (ok) {
        setDesk((d) => ({ ...d, thread, list: false, about: output ? { outputId: output.id } : null }));
        reveal();
      }
      return ok;
    },
  };
  const workspace = useMemo<Workspace>(
    () => ({
      ...base,
      agent,
      openTask: setTaskId,
      follow: ({ taskId: id, view: target, unitId, thread }) => {
        if (id) return project.tasks.some((t) => t.id === id) ? () => setTaskId(id) : undefined;
        if (!target || (resolveView(project, target) === "beranda" && target !== "beranda")) return undefined;
        return () => {
          if (thread) setPlace({ thread });
          openView(target);
          if (unitId) setFocus({ unitId });
          if (!dockChat) showPanel(null);
        };
      },
      openResult: (id) => {
        const task = project.tasks.find((t) => t.id === id);
        const target =
          project.outputs.find((o) => o.units.some((u) => u.draft?.taskId === id)) ??
          project.outputs.find((o) => o.id === task?.outputId);
        if (!target) {
          setTaskId(id);
          return;
        }
        const unitId = target.units.find((u) => u.draft?.taskId === id)?.id ?? task?.unitId;
        setFocus(unitId ? { unitId } : null);
        onView(target.id);
        if (!dockChat) showPanel(null);
      },
    }),
    [project, people, me, base.opened, base.send, base.invite, dockChat, desk, view, panel],
  );

  const sidebar = (
    <AppSidebar
      org={org}
      view={view}
      onView={openView}
      menu={
        <>
          <DropdownMenuItem onSelect={() => setStatusOpen(true)}>
            <SmilePlus /> Atur status
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              openView("beranda");
              setTouring(true);
            }}
          >
            <Compass /> Ulangi tur
          </DropdownMenuItem>
          {menu}
        </>
      }
      projects={
        <>
          <DropdownMenuItem onSelect={() => setTeamOpen(true)}>
            <UserPlus /> Undang anggota
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => openView("project")}>
            <Settings2 /> Pengaturan project
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {projects}
        </>
      }
    />
  );
  const openTalk = (thread: string, root?: string) => {
    if (!project.threads.some((t) => t.id === thread)) {
      setPlace({ thread, root });
      return openView("obrolan");
    }
    setDesk((d) => ({ ...d, thread, agentId: "", list: false }));
    openView("agent");
  };
  const settingGroups: SettingsGroup[] = [
    settings.personal,
    {
      title: "Project",
      name: project.name,
      items: [
        {
          id: "project",
          label: "Umum",
          Icon: groupIcons.project,
          panel: <ProjectGeneral onDelete={onDelete} />,
        },
        { id: "anggota", label: "Anggota", Icon: groupIcons.people, panel: <ProjectPeople /> },
      ],
    },
    ...(settings.org ? [settings.org] : []),
  ];
  const group = settingGroups.find((g) => g.items.some((i) => i.id === view)),
    setting = group?.items.find((i) => i.id === view);
  useTitle(
    output?.name ??
      innerNames[view] ??
      (isSettings(view) ? "Pengaturan" : sections.find((s) => s.id === view)?.name),
    setting?.label,
    group ? group.name : project.name,
  );
  const openNotes = () => {
    if (!dockChat) showPanel(null);
    openView("catatan");
  };
  const side =
    panel === "agent" ? (
      <AgentPanel
        onExpand={() => {
          showPanel(dockChat ? "agent" : null);
          setDesk((d) => ({ ...d, list: !d.thread }));
          openView("agent");
        }}
        onClose={() => toggle("agent")}
      />
    ) : (
      <ChatPanel place={place} go={setPlace} onClose={() => setPanel(null)} onOpenNotes={openNotes} />
    );
  const toggle = (id: "agent" | "obrolan") => {
    if (id === "agent" && !agentPanel) setDesk((d) => ({ ...d, focus: d.focus + 1 }));
    if (id === "agent" && view === "obrolan") {
      setBeside(!agentPanel);
      if (!agentPanel) setPanel("agent");
    } else setPanel(panel === id ? null : id);
  };

  return (
    <WorkspaceContext value={workspace}>
      <div className="flex h-dvh md:gap-1 md:p-2 md:pl-0">
        {wide ? (
          <aside aria-label="Menu" className="w-60 shrink-0">
            {sidebar}
          </aside>
        ) : (
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetContent side="left" aria-describedby={undefined} className="gap-0 bg-[var(--stage)]! pt-9">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              {sidebar}
            </SheetContent>
          </Sheet>
        )}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background md:rounded-[1.25rem] md:border md:shadow-[0_3px_0_var(--lip)]">
          <header
            className={`${calling ? "hidden" : "flex"} @container h-14 shrink-0 items-center gap-1.5 border-b px-3 text-sm md:px-4`}
          >
            {output ? (
              <Button variant="ghost" onClick={() => openView("dokumen")}>
                <ChevronLeft /> Dokumen
              </Button>
            ) : (
              !wide && (
                <p className="min-w-0 truncate px-1 text-base font-semibold">
                  <Emblem of={project} /> {project.name}
                </p>
              )
            )}
            <div className={output || !wide ? "ml-auto shrink-0" : ""}>
              <Finder
                onView={openView}
                onUnit={(outputId, unitId) => {
                  onView(outputId);
                  setFocus({ unitId });
                }}
                onChat={openTalk}
              />
            </div>
            <div className="flex shrink-0 items-center gap-1.5 md:ml-auto">
              <TeamFaces onTeam={() => setTeamOpen(true)} onStatus={() => setStatusOpen(true)} />
              {wide && (
                <Button variant="outline" aria-label="Undang anggota" onClick={() => setTeamOpen(true)}>
                  <UserPlus />
                  <span className="hidden @4xl:inline">Undang</span>
                </Button>
              )}
              {wide && <ThemeToggle />}
              <Notices
                onOpen={({ taskId: id, view: target, thread, root }) => {
                  if (target === "obrolan" || (target === "agent" && thread))
                    openTalk(thread ?? "grup", root);
                  else if (id && project.tasks.some((t) => t.id === id)) {
                    target ? workspace.openResult(id) : setTaskId(id);
                  } else if (target) openView(target);
                }}
              />
              {view !== "obrolan" && (
                <Button
                  variant={panel === "obrolan" && dockChat ? "secondary" : "ghost"}
                  aria-label="Obrolan tim"
                  aria-expanded={panel === "obrolan"}
                  onClick={() => toggle("obrolan")}
                >
                  <MessagesSquare />
                  <span className="hidden @4xl:inline">Obrolan</span>
                </Button>
              )}
              {view !== "agent" && view !== "beranda" && (
                <Button
                  variant={agentPanel && dockChat ? "secondary" : "default"}
                  aria-label="Tanya agent"
                  aria-expanded={agentPanel}
                  onClick={() => toggle("agent")}
                >
                  <Bot />
                  <span className="hidden @2xl:inline">Tanya agent</span>
                </Button>
              )}
            </div>
          </header>
          {banner}
          <CallBar
            joined={joined}
            open={calling}
            onOpen={setCallOpen}
            onJoined={setJoined}
            onOpenNotes={openNotes}
          />
          <main ref={main} className={`min-h-0 flex-1 overflow-y-auto ${calling ? "hidden" : ""}`}>
            <ErrorCatch key={view}>
              {output ? (
                <OutputView key={output.id} output={output} focus={focus} onView={openView} />
              ) : view === "agent" ? (
                <AgentPage onView={openView} />
              ) : view === "obrolan" ? (
                <ChatPage
                  place={place}
                  go={setPlace}
                  onOpenNotes={openNotes}
                  onCall={async (thread) => {
                    setCallOpen(true);
                    setJoined(thread);
                    if (!(await base.send({ type: "call.join", thread }))) setJoined("");
                  }}
                />
              ) : isSettings(view) ? (
                <Settings view={view} groups={settingGroups} onView={openView} />
              ) : (
                pages[view]?.(openView)
              )}
            </ErrorCatch>
          </main>
          {!wide && <BottomBar view={view} onView={openView} onMenu={() => setMenuOpen(true)} />}
        </div>
        {dockChat ? (
          panelOpen &&
          !calling && (
            <SidePanel label={panel === "agent" ? "Panel agent" : "Panel obrolan"}>
              <ErrorCatch key={panel}>{side}</ErrorCatch>
            </SidePanel>
          )
        ) : (
          <Sheet
            open={panelOpen}
            onOpenChange={(open) => {
              if (!open) showPanel(null);
            }}
          >
            <SheetContent
              aria-describedby={undefined}
              showCloseButton={false}
              className="data-[side=right]:w-full"
            >
              <SheetTitle className="sr-only">{panel === "agent" ? "Agent" : "Obrolan"}</SheetTitle>
              {side}
            </SheetContent>
          </Sheet>
        )}
      </div>
      <TeamDialog open={teamOpen} onOpenChange={setTeamOpen} />
      {touring && <Tour userId={me.id} onView={openView} onClose={() => setTouring(false)} />}
      {statusOpen && <StatusDialog onClose={() => setStatusOpen(false)} />}
      <TaskSheet taskId={taskId} onClose={() => setTaskId(null)} />
    </WorkspaceContext>
  );
}
