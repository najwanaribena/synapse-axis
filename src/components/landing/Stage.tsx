import { useEffect, useRef, useState } from "react";

/** Animasi pembukaan selesai dulu, baru 3D-nya disiapkan. */
const WAIT = 600;

/** Laptop dan HP 3D yang memutar cara kerja Synapse. Gambarnya tampil lebih dulu, lalu karakternya jatuh begitu 3D siap. Kalau 3D tidak didukung, gambarnya memuat karakternya sekalian. */
export function Stage() {
  const area = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<"desk" | "still" | "live">("desk");
  useEffect(() => {
    let gone = false,
      stop: (() => void) | undefined;
    const start = async () => {
      try {
        const { startCrew } = await ready;
        if (gone) return;
        const end = await startCrew(area.current!, { falling: true });
        if (gone) return end();
        stop = end;
        setView("live");
      } catch {
        if (!gone) setView("still");
      }
    };
    const ready = import("./crew3d").then((m) => {
      void m.loadStudio().catch(() => {});
      return m;
    });
    ready.catch(() => {});
    const timer = setTimeout(start, WAIT);
    return () => {
      gone = true;
      clearTimeout(timer);
      stop?.();
    };
  }, []);
  return (
    <div
      ref={area}
      role="img"
      aria-label="Synapse di laptop dan HP: agent menulis proposal, lalu tim menyetujuinya lewat obrolan"
      className="relative mx-auto aspect-[5/4] w-full max-w-[42rem] touch-pan-y"
    >
      <img
        src={view === "still" ? "/crew/hero.webp" : "/crew/meja.webp"}
        alt=""
        width="1344"
        height="1075"
        fetchPriority="high"
        className={`absolute inset-0 size-full ${view === "live" ? "opacity-0" : ""}`}
      />
    </div>
  );
}
