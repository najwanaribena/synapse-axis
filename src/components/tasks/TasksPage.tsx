import { activeSprint, codeOf, workOf } from "@/shared";
import { CalendarPlus, Download, Ellipsis, ListFilter, Search, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { downloadCalendar, downloadTable } from "@/lib/export";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { Page, ViewTabs } from "../Page";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { Board } from "./Board";
import { groupsOf } from "./meta";
import { NewGroup, NewTask } from "./NewTask";
import { PlanView } from "./PlanView";
import { Roadmap } from "./Roadmap";

const notes: Record<string, string> = {
  tugas: "Geser kartu ke kanan saat pekerjaannya maju.",
  rencana: "Pilih yang dikerjakan sekarang dan yang nanti dulu.",
  jadwal: "Lihat kapan tiap kelompok dimulai dan selesai.",
};
const clean = { query: "", people: [] as string[], group: "", mine: false, bugs: false, high: false };

export function TasksPage({ view, onView }: { view: string; onView: (id: string) => void }) {
  const { project, me } = useWorkspace();
  const [f, setF] = useState(clean);
  const set = (patch: Partial<typeof clean>) => setF({ ...f, ...patch });
  const all = workOf(project),
    groups = groupsOf(project);
  const words = f.query.trim().toLowerCase();
  const tasks = all.filter(
    (t) =>
      (!f.people.length || f.people.includes(t.owner)) &&
      (!f.group || t.epicId === f.group) &&
      (!f.mine || t.owner === me.id) &&
      (!f.bugs || t.type === "bug") &&
      (!f.high || t.priority === "tinggi") &&
      `${codeOf(project, t)} ${t.title}`.toLowerCase().includes(words),
  );
  const extra = Number(!!f.group) + Number(f.mine) + Number(f.bugs) + Number(f.high),
    filtered = extra > 0 || f.people.length > 0 || !!words;
  const people = [me, ...project.members.filter((m) => m.id !== me.id), ...project.agents].filter(
    (a) => a.id === me.id || all.some((t) => t.owner === a.id),
  );
  const save = (kind: "tabel" | "kalender") => {
    if (kind === "kalender" && !tasks.some((t) => t.due))
      return toast.error("Belum ada tugas yang punya tenggat.");
    kind === "tabel" ? downloadTable(project, tasks) : downloadCalendar(project, tasks);
    toast.success(
      kind === "tabel"
        ? "Tabel tugas diunduh"
        : "Kalender diunduh. Buka berkasnya untuk memasukkannya ke kalendermu.",
    );
  };
  return (
    <Page
      wide
      title="Tugas"
      note={notes[view]}
      actions={
        <div className="flex gap-2">
          {view === "jadwal" && <NewGroup />}
          <NewTask sprintId={view === "tugas" ? activeSprint(project)?.id : ""} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Menu tugas">
                <Ellipsis />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuItem onSelect={() => save("tabel")}>
                <Download /> Unduh sebagai tabel (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => save("kalender")}>
                <CalendarPlus /> Unduh ke kalender (ICS)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-3">
        <ViewTabs
          label="Tampilan tugas"
          items={[
            ["tugas", "Papan"],
            ["rencana", "Rencana"],
            ["jadwal", "Jadwal"],
          ]}
          value={view}
          onView={onView}
        />
        <div className="flex min-w-0 flex-1 basis-full flex-wrap items-center gap-2 sm:basis-80 lg:justify-end">
          <div className="relative min-w-36 flex-1 lg:max-w-52">
            <Search
              aria-hidden
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label="Cari tugas"
              placeholder="Cari tugas"
              className="rounded-full! pl-9"
              value={f.query}
              onChange={(e) => set({ query: e.target.value })}
            />
          </div>
          <div
            role="group"
            aria-label="Saring menurut orang"
            className="flex min-w-0 gap-0.5 overflow-x-auto p-0.5 max-sm:hidden"
          >
            {people.slice(0, 7).map((a) => {
              const on = f.people.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={on}
                  aria-label={`Tugas ${a.name}`}
                  title={a.name}
                  onClick={() =>
                    set({ people: on ? f.people.filter((x) => x !== a.id) : [...f.people, a.id] })
                  }
                  className={`shrink-0 rounded-full p-0.5 ring-2 outline-none transition-opacity focus-visible:ring-ring ${on ? "ring-primary" : `ring-transparent hover:ring-border ${f.people.length ? "opacity-45" : ""}`}`}
                >
                  <ActorAvatar project={project} id={a.id} size="default" />
                </button>
              );
            })}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <ListFilter /> Saring{extra > 0 && ` (${extra})`}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuCheckboxItem
                checked={f.mine}
                onSelect={(e) => e.preventDefault()}
                onCheckedChange={(mine) => set({ mine })}
              >
                Tugasku saja
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={f.high}
                onSelect={(e) => e.preventDefault()}
                onCheckedChange={(high) => set({ high })}
              >
                Yang penting saja
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={f.bugs}
                onSelect={(e) => e.preventDefault()}
                onCheckedChange={(bugs) => set({ bugs })}
              >
                Masalah saja
              </DropdownMenuCheckboxItem>
              {groups.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Kelompok</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={f.group} onValueChange={(group) => set({ group })}>
                    <DropdownMenuRadioItem value="">Semua</DropdownMenuRadioItem>
                    {groups.map((g) => (
                      <DropdownMenuRadioItem key={g.id} value={g.id}>
                        {g.title}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          {filtered && (
            <Button variant="ghost" onClick={() => setF(clean)}>
              <X /> Hapus saringan
            </Button>
          )}
        </div>
      </div>
      {filtered && (
        <p role="status" className={tasks.length ? "sr-only" : "mb-3 text-sm text-muted-foreground"}>
          {tasks.length ? `${tasks.length} tugas cocok` : "Tidak ada tugas yang cocok dengan saringan ini."}
        </p>
      )}
      {view === "tugas" ? (
        <Board tasks={tasks} onView={onView} />
      ) : view === "rencana" ? (
        <PlanView tasks={tasks} />
      ) : (
        <Roadmap tasks={tasks} filtered={filtered} />
      )}
    </Page>
  );
}
