import { type Project, workOf } from "@/shared";

/** Contoh permintaan yang cocok dengan isi project saat ini. */
export function ideasFor(p: Project): string[] {
  const open = workOf(p).filter((t) => t.status !== "selesai");
  return [open.some((t) => t.blocked) ? "Apa saja yang tertahan?" : open.some((t) => t.due) ? "Tenggat minggu ini apa saja?" : "", open.length > 2 ? "Siapa yang tugasnya paling banyak?" : "Bagi persiapan jadi tugas", "Buatkan pengumuman untuk tim"].filter(Boolean);
}
