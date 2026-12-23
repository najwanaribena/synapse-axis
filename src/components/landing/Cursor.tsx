/** Kursor bernama, seperti saat beberapa orang membuka halaman yang sama. Posisinya dalam persen dari wadahnya. */
export function Cursor({ name, color, x, y, className = "" }: { name: string; color: string; x: number; y: number; className?: string }) {
  return (
    <span aria-hidden className={`pointer-events-none absolute z-10 flex transition-[left,top] duration-1000 ease-[cubic-bezier(0.3,0.9,0.3,1)] ${className}`} style={{ left: `${x}%`, top: `${y}%`, color }}>
      <svg viewBox="0 0 16 16" className="size-4 drop-shadow-sm" fill="currentColor" stroke="var(--background)" strokeWidth="1.2" strokeLinejoin="round"><path d="M1.5 1.5 14 6.3 8.2 8.2 6.3 14Z" /></svg>
      <span className="mt-3 -ml-0.5 h-fit rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-white" style={{ background: color }}>{name}</span>
    </span>
  );
}
export const people = { rina: { name: "Rina", color: "#2b6a99" }, budi: { name: "Budi", color: "#a5532a" }, sari: { name: "Sari", color: "#7c4a94" }, agent: { name: "Penulis", color: "#1f3df0" } };
