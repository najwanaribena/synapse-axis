import type { AgentRole } from "@/shared";

/** Gambar agent hasil render dari crew3d.ts. Saat didekati, wajahnya berubah senang. */
export const Face = ({
  role,
  happy,
  className = "",
}: {
  role: AgentRole;
  happy?: boolean;
  className?: string;
}) => (
  <span aria-hidden className={`face relative block shrink-0 ${className}`}>
    <img
      src={`/crew/${role}${happy ? "-senang" : ""}.webp`}
      alt=""
      width="360"
      height="360"
      loading="lazy"
      className="face-calm size-full"
    />
    {!happy && (
      <img
        src={`/crew/${role}-senang.webp`}
        alt=""
        width="360"
        height="360"
        loading="lazy"
        className="face-glad absolute inset-0 size-full"
      />
    )}
  </span>
);
