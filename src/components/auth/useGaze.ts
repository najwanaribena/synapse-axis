import { useEffect, useRef } from "react";

/** Mengarahkan pandangan setiap elemen [data-gaze] ke kursor atau ke kolom yang sedang diisi, lewat --ex dan --ey (-1 sampai 1). */
export function useGaze<T extends HTMLElement>() {
  const root = useRef<T>(null);
  useEffect(() => {
    let frame = 0;
    const look = (x: number, y: number) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        for (const el of root.current?.querySelectorAll<HTMLElement>("[data-gaze]") ?? []) {
          const r = el.getBoundingClientRect(),
            dx = x - (r.left + r.width / 2),
            dy = y - (r.top + r.height / 2),
            far = Math.hypot(dx, dy) || 1,
            pull = Math.min(1, far / 160);
          el.style.setProperty("--ex", `${(dx / far) * pull}`);
          el.style.setProperty("--ey", `${(dy / far) * pull}`);
        }
      });
    };
    const pointer = (e: PointerEvent) => look(e.clientX, e.clientY);
    const field = (e: Event) => {
      if (!(e.target instanceof HTMLInputElement)) return;
      const r = e.target.getBoundingClientRect();
      look(Math.min(r.right, r.left + 24 + e.target.value.length * 9), r.top + r.height / 2);
    };
    addEventListener("pointermove", pointer, { passive: true });
    addEventListener("focusin", field);
    addEventListener("input", field);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", pointer);
      removeEventListener("focusin", field);
      removeEventListener("input", field);
    };
  }, []);
  return root;
}
