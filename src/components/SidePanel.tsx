import { type ReactNode, useState } from "react";

const KEY = "synapse-panel-lebar",
  NORMAL = 352,
  MIN = 300;
/** Menu dan isi halaman tetap kebagian tempat. */
const widest = () => Math.max(MIN, Math.min(760, innerWidth - 240 - 460));
const fit = (width: number) => Math.round(Math.max(MIN, Math.min(widest(), width)));
const saved = () => {
  try {
    return Number(localStorage.getItem(KEY)) || NORMAL;
  } catch {
    return NORMAL;
  }
};

/** Panel di kanan halaman. Tepi kirinya bisa ditarik, digeser dengan tombol panah, atau diklik dua kali untuk kembali ke lebar awal. */
export function SidePanel({ label, children }: { label: string; children: ReactNode }) {
  const [width, setWidth] = useState(saved),
    [dragging, setDragging] = useState(false),
    shown = fit(width);
  const keep = (next: number) => {
    setWidth(fit(next));
    try {
      localStorage.setItem(KEY, String(fit(next)));
    } catch {
      /* lebarnya tidak diingat */
    }
  };
  return (
    <div
      className="relative shrink-0"
      style={{ width: shown, maxWidth: `max(${MIN}px, calc(100vw - 700px))` }}
    >
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={`Lebar ${label.toLowerCase()}`}
        aria-valuenow={shown}
        aria-valuemin={MIN}
        aria-valuemax={widest()}
        title="Tarik untuk mengubah lebar"
        className="group absolute inset-y-0 -left-2.5 z-10 flex w-4 cursor-col-resize touch-none items-center justify-center outline-none"
        onPointerDown={(e) => {
          if (e.button) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
        }}
        onPointerMove={(e) => {
          if (dragging)
            setWidth(fit(e.currentTarget.parentElement!.getBoundingClientRect().right - e.clientX));
        }}
        onLostPointerCapture={() => {
          setDragging(false);
          keep(shown);
        }}
        onDoubleClick={() => keep(NORMAL)}
        onKeyDown={(e) => {
          const step = { ArrowLeft: 24, ArrowRight: -24 }[e.key];
          if (step) {
            e.preventDefault();
            keep(shown + step);
          }
        }}
      >
        <span
          aria-hidden
          className={`h-12 w-1 rounded-full transition-colors ${dragging ? "bg-primary" : "bg-foreground/20 group-hover:bg-primary group-focus-visible:bg-primary"}`}
        />
      </div>
      <aside
        aria-label={label}
        className={`arrive size-full overflow-hidden rounded-[1.25rem] border bg-background shadow-[0_3px_0_var(--lip)] ${dragging ? "pointer-events-none select-none" : ""}`}
      >
        {children}
      </aside>
    </div>
  );
}
