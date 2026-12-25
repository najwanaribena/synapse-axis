import { codeOf, currentContent, nameOf } from "@/shared";
import { Bot, FileText, MessagesSquare, Search, StickyNote } from "lucide-react";
import { OutputIcon } from "./OutputIcon";
import { type KeyboardEvent, type ReactNode, useEffect, useState } from "react";
import { roomName } from "@/state/chat";
import { useWorkspace } from "@/state/workspace";
import { sections } from "./AppSidebar";
import { StatusDot } from "./tasks/meta";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";

interface Found {
  id: string;
  group: string;
  label: string;
  hint?: string;
  /** Potongan isi di sekitar kata yang dicari. */ snippet?: string;
  icon: ReactNode;
  open: () => void;
}

/** Tanda Markdown dibuang, lalu diambil beberapa kata di sekitar hasilnya. */
function around(text: string, words: string) {
  const flat = text
      .replace(/\*\*|^[-#]\s|^\|?[\s:|-]+$|\|/gm, " ")
      .replace(/\s+/g, " ")
      .trim(),
    i = flat.toLowerCase().indexOf(words);
  if (i < 0) return undefined;
  const from = i < 32 ? 0 : flat.indexOf(" ", i - 32) + 1;
  return `${from ? "… " : ""}${flat.slice(from, from + 110)}${flat.length > from + 110 ? " …" : ""}`;
}
const Marked = ({ text, words }: { text: string; words: string }) => {
  const i = text.toLowerCase().indexOf(words);
  return i < 0 ? (
    text
  ) : (
    <>
      {text.slice(0, i)}
      <mark className="rounded-xs bg-ai-strong text-foreground">{text.slice(i, i + words.length)}</mark>
      {text.slice(i + words.length)}
    </>
  );
};

/** Satu kotak untuk menemukan tugas, dokumen, catatan, obrolan, dan halaman. Dibuka dari tombolnya atau dengan Ctrl K. */
export function Finder({
  onView,
  onUnit,
  onChat,
}: {
  onView: (id: string) => void;
  onUnit: (outputId: string, unitId: string) => void;
  onChat: (thread: string, root?: string) => void;
}) {
  const { project, openTask } = useWorkspace();
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState(""),
    [at, setAt] = useState(0);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  const words = query.trim().toLowerCase(),
    has = (s: string) => s.toLowerCase().includes(words);
  const found: Found[] = !open
    ? []
    : [
        ...sections
          .filter((s) => has(s.name))
          .map(({ id, name, Icon }) => ({
            id,
            group: "Halaman",
            label: name,
            icon: <Icon aria-hidden className="size-4 text-muted-foreground" />,
            open: () => onView(id),
          })),
        ...project.outputs
          .filter((o) => has(o.name))
          .map((o) => ({
            id: o.id,
            group: "Dokumen",
            label: o.name,
            icon: <OutputIcon type={o.type} className="size-4 text-muted-foreground" />,
            open: () => onView(o.id),
          })),
        ...project.tasks
          .filter((t) => words && has(`${codeOf(project, t)} ${t.title} ${t.description} ${t.blocked}`))
          .sort((a, b) => Number(has(b.title)) - Number(has(a.title)))
          .slice(0, 6)
          .map((t) => ({
            id: t.id,
            group: "Tugas",
            label: t.title,
            snippet:
              words && !has(`${codeOf(project, t)} ${t.title}`)
                ? around(has(t.description) ? t.description : t.blocked, words)
                : undefined,
            hint: codeOf(project, t),
            icon: <StatusDot status={t.status} />,
            open: () => openTask(t.id),
          })),
        ...project.threads
          .filter((t) => words && has(t.title))
          .slice(-4)
          .reverse()
          .map((t) => ({
            id: t.id,
            group: "Thread",
            label: t.title,
            icon: <Bot aria-hidden className="size-4 text-muted-foreground" />,
            open: () => onChat(t.id),
          })),
        // Isi baru dicari mulai dua huruf, supaya hasilnya tidak penuh oleh kecocokan kebetulan.
        ...(words.length < 2
          ? []
          : [
              ...project.outputs
                .flatMap((o) => o.units.map((u) => ({ o, u, c: currentContent(u) })))
                .filter(({ c }) => has(`${c.heading} ${c.body}`))
                .slice(0, 5)
                .map(({ o, u, c }) => ({
                  id: `${o.id}-${u.id}`,
                  group: "Isi dokumen",
                  label: c.heading,
                  hint: o.name,
                  snippet: around(c.body, words),
                  icon: <FileText aria-hidden className="size-4 text-muted-foreground" />,
                  open: () => onUnit(o.id, u.id),
                })),
              ...project.context
                .filter((c) => has(`${c.name} ${c.text}`))
                .slice(0, 4)
                .map((c) => ({
                  id: c.id,
                  group: "Catatan",
                  label: c.name,
                  snippet: around(c.text, words),
                  icon: <StickyNote aria-hidden className="size-4 text-muted-foreground" />,
                  open: () => onView("catatan"),
                })),
              ...project.messages
                .filter((m) => m.text && !m.event && has(m.text))
                .slice(-4)
                .reverse()
                .map((m) => ({
                  id: m.id,
                  group: "Obrolan",
                  label: nameOf(project, m.from),
                  hint: roomName(project, m.thread),
                  snippet: around(m.text, words),
                  icon: <MessagesSquare aria-hidden className="size-4 text-muted-foreground" />,
                  open: () => onChat(m.thread, m.replyTo),
                })),
            ]),
      ];
  const close = () => {
    setOpen(false);
    setQuery("");
    setAt(0);
  };
  const pick = (f?: Found) => {
    if (f) {
      close();
      f.open();
    }
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step && found.length) {
      e.preventDefault();
      const next = (at + step + found.length) % found.length;
      setAt(next);
      document.getElementById(`found-${next}`)?.scrollIntoView({ block: "nearest" });
    }
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      pick(found[at]);
    }
  };
  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        aria-label="Cari di project"
        className="justify-start text-muted-foreground max-sm:size-9 max-sm:justify-center max-sm:border-transparent max-sm:bg-transparent max-sm:px-0 sm:w-40 @4xl:w-64"
      >
        <Search />
        <span className="flex-1 text-left font-normal max-sm:hidden">Cari</span>
        <kbd className="font-sans text-xs max-md:hidden">Ctrl K</kbd>
      </Button>
      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <DialogContent
          showCloseButton={false}
          className="top-[12vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-lg"
        >
          <DialogTitle className="sr-only">Cari</DialogTitle>
          <DialogDescription className="sr-only">
            Pilih dengan panah atas dan bawah, lalu tekan Enter.
          </DialogDescription>
          <div className="flex items-center gap-3 border-b px-4">
            <Search aria-hidden className="size-4 text-muted-foreground" />
            <input
              autoFocus
              role="combobox"
              aria-expanded
              aria-controls="found"
              aria-activedescendant={found[at] ? `found-${at}` : undefined}
              aria-label="Cari tugas, isi dokumen, catatan, atau obrolan"
              placeholder="Cari tugas, isi dokumen, atau obrolan"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setAt(0);
              }}
              onKeyDown={onKeyDown}
              className="h-13 min-w-0 flex-1 bg-transparent outline-none"
            />
          </div>
          <ul
            id="found"
            role="listbox"
            aria-label="Hasil pencarian"
            className="max-h-[60vh] overflow-y-auto p-2"
          >
            {found.map((f, i) => (
              <li key={`${f.group}${f.id}`} role="presentation">
                {f.group !== found[i - 1]?.group && (
                  <p className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">{f.group}</p>
                )}
                <div
                  id={`found-${i}`}
                  role="option"
                  aria-selected={i === at}
                  onPointerMove={() => setAt(i)}
                  onClick={() => pick(f)}
                  className="flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5 text-sm aria-selected:bg-accent"
                >
                  {f.icon}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{f.label}</span>
                    {f.snippet && (
                      <span className="block truncate text-xs text-muted-foreground">
                        <Marked text={f.snippet} words={words} />
                      </span>
                    )}
                  </span>
                  {f.hint && <span className="text-xs text-muted-foreground">{f.hint}</span>}
                </div>
              </li>
            ))}
            {found.length === 0 && (
              <li className="px-3 py-6 text-center text-sm text-muted-foreground">
                Tidak ada yang cocok dengan "{query}".
              </li>
            )}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
