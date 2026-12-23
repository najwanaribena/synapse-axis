import { codeOf } from "@/shared";
import { FileText, Presentation, Search } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useState } from "react";
import { useWorkspace } from "@/state/workspace";
import { sections } from "./AppSidebar";
import { StatusDot } from "./tasks/meta";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

interface Found { id: string; group: string; label: string; hint?: string; icon: ReactNode; open: () => void }

/** Satu kotak untuk menemukan tugas, dokumen, dan halaman. Dibuka dari tombolnya atau dengan Ctrl K. */
export function Finder({ onView }: { onView: (id: string) => void }) {
  const { project, openTask } = useWorkspace();
  const [open, setOpen] = useState(false), [query, setQuery] = useState(""), [at, setAt] = useState(0);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(true); } };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  const words = query.trim().toLowerCase(), has = (s: string) => s.toLowerCase().includes(words);
  const found: Found[] = !open ? [] : [
    ...sections.filter((s) => has(s.name)).map(({ id, name, Icon }) => ({ id, group: "Halaman", label: name, icon: <Icon aria-hidden className="size-4 text-muted-foreground" />, open: () => onView(id) })),
    ...project.outputs.filter((o) => has(o.name)).map((o) => ({ id: o.id, group: "Dokumen", label: o.name, icon: o.type === "doc" ? <FileText aria-hidden className="size-4 text-muted-foreground" /> : <Presentation aria-hidden className="size-4 text-muted-foreground" />, open: () => onView(o.id) })),
    ...project.tasks.filter((t) => words && has(`${codeOf(project, t)} ${t.title}`)).slice(0, 8).map((t) => ({ id: t.id, group: "Tugas", label: t.title, hint: codeOf(project, t), icon: <StatusDot status={t.status} />, open: () => openTask(t.id) })),
  ];
  const close = () => { setOpen(false); setQuery(""); setAt(0); };
  const pick = (f?: Found) => { if (f) { close(); f.open(); } };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step && found.length) { e.preventDefault(); const next = (at + step + found.length) % found.length; setAt(next); document.getElementById(`found-${next}`)?.scrollIntoView({ block: "nearest" }); }
    if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); pick(found[at]); }
  };
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} aria-label="Cari tugas atau dokumen" className="justify-start text-muted-foreground max-sm:size-9 max-sm:justify-center max-sm:border-transparent max-sm:bg-transparent max-sm:px-0 sm:w-40 @4xl:w-64"><Search /><span className="flex-1 text-left font-normal max-sm:hidden">Cari</span><kbd className="font-sans text-xs max-md:hidden">Ctrl K</kbd></Button>
      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <DialogContent showCloseButton={false} className="top-[12vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogTitle className="sr-only">Cari</DialogTitle><DialogDescription className="sr-only">Pilih dengan panah atas dan bawah, lalu tekan Enter.</DialogDescription>
          <div className="flex items-center gap-3 border-b px-4"><Search aria-hidden className="size-4 text-muted-foreground" />
            <input autoFocus role="combobox" aria-expanded aria-controls="found" aria-activedescendant={found[at] ? `found-${at}` : undefined} aria-label="Cari tugas, dokumen, atau halaman" placeholder="Cari tugas, dokumen, atau halaman" value={query} onChange={(e) => { setQuery(e.target.value); setAt(0); }} onKeyDown={onKeyDown} className="h-13 min-w-0 flex-1 bg-transparent outline-none" /></div>
          <ul id="found" role="listbox" aria-label="Hasil pencarian" className="max-h-[50vh] overflow-y-auto p-2">
            {found.map((f, i) => (
              <li key={`${f.group}${f.id}`} role="presentation">
                {f.group !== found[i - 1]?.group && <p className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">{f.group}</p>}
                <div id={`found-${i}`} role="option" aria-selected={i === at} onPointerMove={() => setAt(i)} onClick={() => pick(f)} className="flex h-10 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm aria-selected:bg-accent">{f.icon}<span className="min-w-0 flex-1 truncate">{f.label}</span>{f.hint && <span className="text-xs text-muted-foreground">{f.hint}</span>}</div>
              </li>
            ))}
            {found.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">Tidak ada yang cocok dengan "{query}".</li>}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
