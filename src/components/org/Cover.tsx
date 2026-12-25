import { Letter } from "../Letter";
import { Face } from "../landing/Face";
import { lookOf, type Org } from "@/shared";

/** Sampul yang diunggah, atau warna, pola, dan karakter pilihan organisasinya. Hanya hiasan, jadi tidak dibacakan. */
export function Cover({
  org,
  className = "",
  face = "size-28",
}: {
  org: Org;
  className?: string;
  face?: string;
}) {
  const look = lookOf(org),
    { cover } = org;
  if (cover)
    return (
      <div aria-hidden className={`overflow-hidden ${className}`}>
        <img src={cover} alt="" className="size-full object-cover" />
      </div>
    );
  return (
    <div aria-hidden className={`cover hue-${look.hue} cover-${look.pattern} ${className}`}>
      {look.mascot && (
        <div className="absolute right-[6%] -bottom-[0.6rem]">
          <Face role={look.mascot} className={face} />
        </div>
      )}
    </div>
  );
}

export function People({ org, max = 5 }: { org: Org; max?: number }) {
  return (
    <span className="flex items-center -space-x-1.5">
      {org.people.slice(0, max).map((p) => (
        <span key={p.id} title={p.name} className="rounded-full ring-2 ring-card">
          <Letter of={p} />
        </span>
      ))}
      {org.people.length > max && (
        <span className="pl-3 text-sm text-muted-foreground">+{org.people.length - max}</span>
      )}
    </span>
  );
}
