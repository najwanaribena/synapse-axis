import {
  calculate,
  codeOf,
  currentContent,
  FormulaError,
  nameOf,
  type Output,
  type Project,
  sheetsOf,
  type Task,
  toCsvText,
} from "@/shared";
import { priorityMeta, statusMeta } from "@/components/tasks/meta";
import { addDays } from "./dates";

function download(name: string, type: string, text: string | Uint8Array<ArrayBuffer>) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fileName = (p: Project) =>
  p.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "project";

/** Sel yang diawali =, +, -, atau @ dibaca sebagai rumus oleh Excel, jadi diberi tanda kutip di depan. */
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
export function toCsv(p: Project, tasks: Task[]) {
  const rows = tasks.map((t) => [
    codeOf(p, t),
    t.title,
    statusMeta[t.status].label,
    nameOf(p, t.owner),
    p.tasks.find((g) => g.id === t.epicId)?.title ?? "",
    p.sprints.find((s) => s.id === t.sprintId)?.name ?? "",
    priorityMeta[t.priority].label,
    t.start,
    t.due,
  ]);
  return (
    "\ufeff" +
    [
      ["Kode", "Tugas", "Status", "Penanggung jawab", "Kelompok", "Sprint", "Prioritas", "Mulai", "Tenggat"],
      ...rows,
    ]
      .map((r) => r.map(cell).join(","))
      .join("\r\n")
  );
}
const escape = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
/** Baris ICS dibatasi 75 byte; lanjutannya diawali spasi. */
const fold = (line: string) => {
  const out: string[] = [];
  let part = "",
    size = 0;
  for (const c of line) {
    const n = new TextEncoder().encode(c).length;
    if (size + n > 73) {
      out.push(part);
      part = "";
      size = 0;
    }
    part += c;
    size += n;
  }
  return [...out, part].join("\r\n ");
};
export function toIcs(p: Project, tasks: Task[]) {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ""),
    date = (d: string) => d.replace(/-/g, "");
  const events = tasks
    .filter((t) => t.due)
    .flatMap((t) => [
      "BEGIN:VEVENT",
      `UID:${p.id}-${t.id}@synapse`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${date(t.due)}`,
      `DTEND;VALUE=DATE:${date(addDays(t.due, 1))}`,
      `SUMMARY:${escape(`Tenggat: ${t.title}`)}`,
      `DESCRIPTION:${escape(`${codeOf(p, t)}, ${nameOf(p, t.owner)}`)}`,
      "END:VEVENT",
    ]);
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Synapse//ID",
      `X-WR-CALNAME:${escape(p.name)}`,
      ...events,
      "END:VCALENDAR",
    ]
      .map(fold)
      .join("\r\n") + "\r\n"
  );
}
export const downloadTable = (p: Project, tasks: Task[]) =>
  download(`tugas-${fileName(p)}.csv`, "text/csv;charset=utf-8", toCsv(p, tasks));
export const downloadCalendar = (p: Project, tasks: Task[]) =>
  download(`tenggat-${fileName(p)}.ics`, "text/calendar;charset=utf-8", toIcs(p, tasks));
export const downloadWeb = (name: string, html: string) =>
  download(`${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`, "text/html;charset=utf-8", html);

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "tabel";
/** Pembuat berkas Excel baru dimuat waktu dipakai. */
export const downloadXlsx = async (o: Output) => {
  const { xlsxOf } = await import("./xlsx");
  download(
    `${slug(o.name)}.xlsx`,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    xlsxOf(sheetsOf(o)),
  );
};
/** CSV berisi hasil hitungannya, karena CSV tidak mengenal rumus. */
export function downloadSheetCsv(o: Output, index: number) {
  const sheets = sheetsOf(o),
    values = calculate(sheets)[index],
    rows = sheets[index].rows.map((r, i) =>
      r.map((raw, c) => {
        const v = values[i][c];
        return raw.startsWith("=") ? (v instanceof FormulaError ? "" : String(v)) : raw;
      }),
    );
  download(
    `${slug(`${o.name} ${o.units.length > 1 ? currentContent(o.units[index]).heading : ""}`)}.csv`,
    "text/csv;charset=utf-8",
    `\ufeff${toCsvText(rows)}`,
  );
}
