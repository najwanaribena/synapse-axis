import { usePictures } from "@/state/pictures";

/** Foto profil seseorang, atau huruf depan namanya di lingkaran berwarna. Namanya selalu tertulis di dekatnya, jadi ini tidak dibacakan. */
export function Letter({ of: { id, name, color }, className = "size-8 text-sm" }: { of: { id: string; name: string; color: string }; className?: string }) {
  const { icon: photo } = usePictures("user", id);
  if (photo) return <img src={photo} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />;
  return <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-medium text-white ${className}`} style={{ background: color }}>{name[0]?.toUpperCase()}</span>;
}
