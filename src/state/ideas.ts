import { type Output, type Project, workOf } from "@/shared";

/** Contoh permintaan yang cocok dengan isi project saat ini. */
export function ideasFor(p: Project, output?: Output): string[] {
  if (output)
    return output.units.length
      ? {
          doc: ["Tulis bagian risiko", "Periksa bahasanya"],
          slides: ["Tambah slide tentang risiko", "Persingkat tiap slide"],
          sheet: ["Tambah kolom keterangan", "Periksa hitungannya"],
          web: ["Buat warnanya lebih hangat", "Tambah bagian tanya jawab"],
        }[output.type]
      : {
          doc: ["Isi dari catatan tim"],
          slides: ["Buat 6 slide dari catatan tim"],
          sheet: ["Buat anggaran dari catatan tim", "Buat daftar tugas per orang"],
          web: ["Buat halaman pengumuman dari catatan tim"],
        }[output.type];
  const open = workOf(p).filter((t) => t.status !== "selesai");
  return [
    open.some((t) => t.blocked)
      ? "Apa saja yang tertahan?"
      : open.some((t) => t.due)
        ? "Tenggat minggu ini apa saja?"
        : "",
    open.length > 2 ? "Siapa yang tugasnya paling banyak?" : "Bagi persiapan jadi tugas",
    "Buatkan pengumuman untuk tim",
  ].filter(Boolean);
}
