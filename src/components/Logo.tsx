/** Sel saraf yang mengirim sinyal lewat celah sinapsis. Gambarnya dibuat oleh landing/charms3d.ts. */
export const Logo = ({ className = "" }: { className?: string }) => (
  <span className={`brand inline-flex items-center gap-1.5 text-[1.1875rem] ${className}`}>
    <img src="/logo.png" alt="" width="256" height="256" className="size-8" />
    Synapse
  </span>
);
