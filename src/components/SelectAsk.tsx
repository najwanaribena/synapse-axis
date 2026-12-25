import { ArrowUp, Sparkle } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { type About, useWorkspace } from "@/state/workspace";
import { Button } from "./ui/button";

const quick = [
  ["Persingkat", "Persingkat teks ini"],
  ["Perjelas", "Perjelas bahasa teks ini"],
  ["Tambah rincian", "Tambah rincian pada teks ini berdasarkan bahan yang ada"],
] as const;
const WIDTH = 380,
  HEIGHT = 112,
  GAP = 8,
  MARK = "teks-dipilih";
interface Picked {
  quote: string;
  unitId?: string;
  top: number;
  left: number;
}

const unitOf = (node: Node) =>
  (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>("[data-unit]")?.dataset.unit;
/** Browser menghapus pilihan teks begitu orang mulai mengetik, jadi pilihannya diwarnai sendiri. Browser lama hanya tidak melihat warnanya. */
const mark = (range?: Range) => {
  if (!("highlights" in CSS)) return;
  if (range) CSS.highlights.set(MARK, new Highlight(range));
  else CSS.highlights.delete(MARK);
};

/** Memblok teks di dokumen atau slide membuka kotak kecil untuk meminta agent mengubah teks itu saja. */
export function SelectAsk({ outputId, children }: { outputId: string; children: ReactNode }) {
  const { agent } = useWorkspace(),
    [picked, setPicked] = useState<Picked | null>(null),
    [text, setText] = useState(""),
    [busy, setBusy] = useState(false);
  const area = useRef<HTMLDivElement>(null),
    form = useRef<HTMLFormElement>(null);
  const close = () => {
    mark();
    setPicked(null);
    setText("");
  };

  useEffect(() => {
    let timer = 0,
      dragging = false;
    const read = () => {
      if (form.current?.contains(document.activeElement)) return;
      const selection = getSelection(),
        quote = selection?.toString().trim() ?? "";
      if (!selection?.rangeCount || quote.length < 2) return close();
      const range = selection.getRangeAt(0),
        from = unitOf(range.startContainer),
        to = unitOf(range.endContainer),
        wrap = area.current!;
      if (!wrap.contains(range.startContainer) || !from) return close();
      const box = wrap.getBoundingClientRect(),
        at = range.getBoundingClientRect(),
        width = Math.min(WIDTH, box.width);
      const below = at.bottom + GAP + HEIGHT < innerHeight || at.top < HEIGHT * 1.5;
      mark(range.cloneRange());
      // Klik tiga kali memilih sampai awal bagian berikutnya, padahal maksudnya satu bagian saja.
      setPicked({
        quote: quote.slice(0, 2000),
        unitId: from === to || range.endOffset === 0 ? from : undefined,
        top: (below ? Math.min(at.bottom + GAP, innerHeight - HEIGHT) : at.top - GAP - HEIGHT) - box.top,
        left: Math.max(0, Math.min(at.left - box.left, box.width - width)),
      });
    };
    const later = () => {
      clearTimeout(timer);
      if (!dragging) timer = window.setTimeout(read, 200);
    };
    const down = (e: PointerEvent) => {
      if (form.current?.contains(e.target as Node)) return;
      dragging = e.pointerType === "mouse";
      close();
    };
    const up = () => {
      dragging = false;
      later();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && form.current) {
        getSelection()?.removeAllRanges();
        close();
      }
    };
    const on = [
      ["selectionchange", later],
      ["pointerdown", down],
      ["pointerup", up],
      ["keydown", key],
    ] as const;
    for (const [name, f] of on) document.addEventListener(name, f as EventListener);
    return () => {
      clearTimeout(timer);
      mark();
      for (const [name, f] of on) document.removeEventListener(name, f as EventListener);
    };
  }, [outputId]);

  const ask = async (prompt: string) => {
    if (!picked || busy || !prompt.trim()) return;
    const about: About = { outputId, unitId: picked.unitId, quote: picked.quote };
    setBusy(true);
    const sent = await agent.ask(prompt.trim(), { about });
    setBusy(false);
    if (sent) {
      getSelection()?.removeAllRanges();
      close();
    }
  };
  return (
    <div ref={area} className="relative">
      <p className="mb-3 flex items-center gap-1.5 text-sm text-muted-foreground">
        <Sparkle aria-hidden className="size-3.5 shrink-0 text-ai-ink" /> Blok teks mana pun untuk minta agent
        mengubahnya.
      </p>
      {children}
      {picked && (
        <form
          ref={form}
          aria-label="Minta agent soal teks yang diblok"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void ask(text);
          }}
          onMouseDown={(e) => {
            if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
          }}
          style={{ top: picked.top, left: picked.left, width: `min(${WIDTH}px, 100%)` }}
          className="absolute z-30 rounded-2xl border border-input bg-popover p-2 shadow-lg"
        >
          <div className="flex items-center gap-1">
            <input
              aria-label="Permintaan untuk teks yang diblok"
              placeholder="Mau diubah jadi apa?"
              value={text}
              maxLength={1000}
              autoComplete="off"
              onChange={(e) => setText(e.target.value)}
              className="h-9 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground"
            />
            <Button type="submit" size="icon" aria-label="Kirim ke agent" busy={busy} disabled={!text.trim()}>
              <ArrowUp />
            </Button>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {quick.map(([label, prompt]) => (
              <Button
                key={label}
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void ask(prompt)}
              >
                {label}
              </Button>
            ))}
          </div>
        </form>
      )}
    </div>
  );
}
