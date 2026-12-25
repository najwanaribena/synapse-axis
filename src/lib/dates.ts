/** Tanggal tugas disimpan sebagai "YYYY-MM-DD" dan dihitung dalam UTC supaya tidak bergeser karena zona waktu. */
const DAY = 86_400_000;
const parse = (iso: string) => Date.parse(`${iso}T00:00Z`);
export const addDays = (iso: string, days: number) =>
  new Date(parse(iso) + days * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((parse(to) - parse(from)) / DAY);
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const formatDate = (
  iso: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) => new Date(parse(iso)).toLocaleDateString("id-ID", { ...options, timeZone: "UTC" });

export function timeAgo(at: number): string {
  const minutes = Math.floor((Date.now() - at) / 60_000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} mnt lalu`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} jam lalu`;
  return `${Math.floor(minutes / 1440)} hari lalu`;
}
