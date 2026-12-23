import type { Project } from "@/shared";
import { Menu, MessagesSquare } from "lucide-react";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { useMedia } from "@/lib/useMedia";
import { type Workspace, WorkspaceContext } from "@/state/workspace";
import { AgentRoom } from "./AgentRoom";
import { AskBar } from "./AskBar";
import { AppSidebar } from "./AppSidebar";
import { Chat } from "./Chat";
import { ContextPage } from "./ContextPage";
import { HomePage } from "./HomePage";
import { type Focus, OutputView } from "./OutputView";
import { SummaryPage } from "./SummaryPage";
import { TasksPage } from "./tasks/TasksPage";
import { TaskSheet } from "./tasks/TaskSheet";
import { ThemeToggle } from "./ThemeToggle";
import { ActorAvatar } from "./ActorAvatar";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetTitle } from "./ui/sheet";

const pages: Record<string, { name: string; render: (onView: (id: string) => void) => ReactNode }> = {
  beranda: { name: "Beranda", render: (onView) => <HomePage onView={onView} /> },
  tugas: { name: "Tugas", render: () => <TasksPage /> }, agent: { name: "Agent", render: () => <AgentRoom /> },
  konteks: { name: "Konteks", render: () => <ContextPage /> }, ringkasan: { name: "Ringkasan tim", render: () => <SummaryPage /> },
};

/** Halaman yang dibuka. Alamat yang tidak dikenal jatuh ke Beranda. */
export const resolveView = (p: Project, view?: string) => (view && (pages[view] || p.outputs.some((o) => o.id === view)) ? view : "beranda");

interface Props extends Omit<Workspace, "openResult" | "openTask"> { view: string; onView: (id: string) => void; menu: ReactNode; footer?: ReactNode; actions?: ReactNode; banner?: ReactNode }

export function WorkspaceShell({ view, onView, menu, footer, actions, banner, ...base }: Props) {
  const { project, online, me } = base;
  const showSidebar = useMedia("(min-width: 768px)"), dockChat = useMedia("(min-width: 1180px)");
  const [focus, setFocus] = useState<Focus | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const output = project.outputs.find((o) => o.id === view);

  const openView = (id: string) => { setFocus(null); setMenuOpen(false); onView(id); main.current?.scrollTo({ top: 0 }); };
  const workspace = useMemo<Workspace>(() => ({
    ...base, openTask: setTaskId,
    openResult: (id) => {
      const task = project.tasks.find((t) => t.id === id);
      const target = project.outputs.find((o) => o.units.some((u) => u.draft?.taskId === id)) ?? project.outputs.find((o) => o.id === task?.outputId);
      if (!target) return;
      const unitId = target.units.find((u) => u.draft?.taskId === id)?.id ?? task?.unitId;
      setFocus(unitId ? { unitId } : null);
      onView(target.id);
      if (!dockChat) setChatOpen(false);
    },
  }), [project, online, me, base.mode, base.send, dockChat]);

  const others = [...new Map(online.filter((o) => o.id !== me.id).map((o) => [o.id, o])).values()];
  const sidebar = <AppSidebar view={view} onView={openView} menu={menu} footer={footer} />;
  const chat = <Chat onClose={() => setChatOpen(false)} />;

  return (
    <WorkspaceContext value={workspace}>
      <div className="flex h-dvh">
        {showSidebar ? <aside aria-label="Menu" className="w-60 shrink-0 border-r">{sidebar}</aside> : (
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}><SheetContent side="left" aria-describedby={undefined} className="gap-0"><SheetTitle className="sr-only">Menu</SheetTitle>{sidebar}</SheetContent></Sheet>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-11 shrink-0 items-center gap-1 px-3 text-sm">
            {!showSidebar && <Button variant="ghost" size="icon" aria-label="Buka menu" onClick={() => setMenuOpen(true)}><Menu /></Button>}
            <p className="mr-auto min-w-0 truncate px-1"><span className="text-muted-foreground max-sm:hidden">{project.name} / </span>{output?.name ?? pages[view]?.name}</p>
            {others.length > 0 && <ul aria-label="Sedang online" className="mr-1 flex -space-x-1.5">{others.slice(0, 4).map((o) => <li key={o.id} className="rounded-full ring-2 ring-background" title={project.members.find((m) => m.id === o.id)?.name}><ActorAvatar project={project} id={o.id} /></li>)}</ul>}
            {actions}
            <ThemeToggle />
            {!(dockChat && chatOpen) && <Button variant="ghost" aria-label="Obrolan" onClick={() => setChatOpen(true)}><MessagesSquare /><span className="max-sm:hidden">Obrolan</span></Button>}
          </header>
          {banner}
          <main ref={main} className="min-h-0 flex-1 overflow-y-auto">{output ? <OutputView key={output.id} output={output} focus={focus} /> : pages[view]?.render(openView)}</main>
          {output && output.units.length > 0 && <div className="px-5 pt-2 pb-4 sm:px-10"><div className="mx-auto max-w-3xl"><AskBar key={output.id} outputId={output.id} /></div></div>}
        </div>
        {dockChat ? chatOpen && <aside aria-label="Panel obrolan" className="w-[21rem] shrink-0 border-l">{chat}</aside> : (
          <Sheet open={chatOpen} onOpenChange={setChatOpen}><SheetContent aria-describedby={undefined} showCloseButton={false} className="data-[side=right]:w-full"><SheetTitle className="sr-only">Obrolan</SheetTitle>{chat}</SheetContent></Sheet>
        )}
      </div>
      <TaskSheet taskId={taskId} onClose={() => setTaskId(null)} />
    </WorkspaceContext>
  );
}
