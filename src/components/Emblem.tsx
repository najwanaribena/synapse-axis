/** Huruf depan dua kata pertama, untuk organisasi yang belum punya logo. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

/** Logo organisasi atau gambar project. Tanpa gambar, emojinya yang tampil, dan tanpa keduanya, huruf depan namanya. `fill` memenuhi kotak pembungkusnya, sisanya sebesar huruf di sebelahnya. Namanya selalu tertulis di dekatnya, jadi ini tidak dibacakan. */
export function Emblem({
  of: { icon, name, picture },
  fill,
}: {
  of: { icon: string; name: string; picture?: string };
  fill?: boolean;
}) {
  if (picture)
    return (
      <img
        src={picture}
        alt=""
        className={
          fill
            ? "size-full rounded-[inherit] object-cover"
            : "inline-block size-[1.25em] shrink-0 rounded-[0.3em] object-cover align-[-0.25em]"
        }
      />
    );
  return icon ? (
    <span aria-hidden>{icon}</span>
  ) : (
    <span aria-hidden className={`font-semibold text-ai-ink ${fill ? "text-[0.65em]" : ""}`}>
      {initials(name)}
    </span>
  );
}

/** Sampul project. Tidak memakan tempat kalau belum diunggah. */
export const ProjectCover = ({
  of: { cover },
  className = "",
}: {
  of: { cover?: string };
  className?: string;
}) => (cover ? <img src={cover} alt="" className={`aspect-[5/1] w-full object-cover ${className}`} /> : null);
