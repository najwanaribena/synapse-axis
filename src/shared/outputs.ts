import { z } from "zod";
import { currentContent, uid } from "./apply";
import { parseCsv, type Sheet } from "./sheet";
import { artNames, type Content, docLayouts, type Output, slideLayouts, themes } from "./types";

export interface ChangedUnit {
  unitId: string;
  content: Content;
}

/** Id bagian ikut ditulis di judul ("## Anggaran {#abc}") supaya bagian tetap dikenali walau judulnya diganti. */
export function serializeOutput(o: Output): string {
  if (o.type === "web") return o.units[0] ? currentContent(o.units[0]).body : "";
  if (o.type === "slides")
    return JSON.stringify(
      o.units.map((u) => ({ id: u.id, ...currentContent(u) })),
      null,
      2,
    );
  return (
    o.units
      .map((u) => {
        const c = currentContent(u);
        return `## ${c.heading} {#${u.id}${c.layout ? ` .${c.layout}` : ""}}\n${o.type === "sheet" ? "" : "\n"}${c.body}`;
      })
      .join("\n\n") + "\n"
  );
}

/** Dokumen kosong bawaan project baru. Begitu diisi agent, namanya mengikuti isinya. */
export const isUnnamed = (o: Output) => !o.units.length && (o.name === "Dokumen" || o.name === "Slides");
export const isPicture = (art: string) => /^\/api\/pictures\/[\w-]{1,60}$/.test(art);
const isArt = (art: string) => isPicture(art) || (artNames as readonly string[]).includes(art);
const slideSchema = z
  .array(
    z.object({
      id: z.string().optional(),
      layout: z.enum(slideLayouts).catch("poin"),
      theme: z.enum(themes).optional().catch(undefined),
      art: z.preprocess(
        (v) => (typeof v === "string" ? [v] : v),
        z
          .array(z.string())
          .transform((list) => list.filter(isArt).slice(0, 6))
          .optional()
          .catch(undefined),
      ),
      heading: z.string().trim().min(1).max(200),
      body: z.string().max(3000).default(""),
    }),
  )
  .max(40);

const MAX_WEB = 120_000,
  MAX_SHEET = 80_000;
function parseWeb(text: string): Content[] {
  const body = text.trim().replace(/^```\w*\n|\n```$/g, "");
  if (!body) return [];
  if (body.length > MAX_WEB || !/<(!doctype|html|body)\b/i.test(body))
    throw new Error("Berkas ini bukan halaman HTML.");
  return [{ heading: body.match(/<title>([^<]{1,200})<\/title>/i)?.[1].trim() || "Halaman web", body }];
}

/** "{#id .kop}" di belakang judul: id bagian, bentuknya, atau keduanya. */
const ATTRIBUTES = /\s*\{([^{}]*)\}\s*$/;
function headingOf(text: string) {
  const found = text.match(ATTRIBUTES),
    marks = found?.[1].trim().split(/\s+/) ?? [],
    layout = docLayouts.find((l) => marks.includes(`.${l}`)),
    id = marks.find((m) => /^#[\w-]+$/.test(m))?.slice(1);
  return found && (layout || id)
    ? { heading: text.slice(0, found.index).trim().slice(0, 200), id, ...(layout && { layout }) }
    : { heading: text.trim().slice(0, 200) };
}
/** Lembar-lembar sebuah tabel, dalam bentuk yang bisa dihitung. */
export const sheetsOf = (o: Output): Sheet[] =>
  o.units.map((u) => {
    const c = currentContent(u);
    return { name: c.heading, rows: parseCsv(c.body, ",") };
  });
function parseSheets(text: string): (Content & { id?: string })[] {
  const plain = text.trim().replace(/^```\w*\n|\n```$/g, "");
  // Berkas CSV biasa, tanpa judul lembar, menjadi satu lembar.
  const units = markdownUnits(plain.startsWith("## ") || !plain ? plain : `## Lembar 1\n${plain}`).map(
    ({ layout: _, ...u }) => u,
  );
  for (const u of units) if (u.body.length > MAX_SHEET) throw new Error("Tabelnya terlalu besar.");
  return units;
}

function parse(type: Output["type"], text: string): (Content & { id?: string })[] {
  if (type === "web") return parseWeb(text);
  if (type === "slides")
    return slideSchema.parse(JSON.parse(text.trim().replace(/^```\w*\n|\n```$/g, "") || "[]"));
  return type === "sheet" ? parseSheets(text) : markdownUnits(text);
}
function markdownUnits(text: string) {
  const units: (Content & { id?: string })[] = [];
  let fenced = false;
  for (const row of text.split("\n")) {
    if (row.trimStart().startsWith("```")) fenced = !fenced;
    const heading = fenced ? null : row.match(/^## (.+)$/);
    if (heading) units.push({ ...headingOf(heading[1]), body: "" });
    else if (units.length) units.at(-1)!.body += `${row}\n`;
  }
  return units.map((u) => ({ ...u, body: u.body.trim() }));
}

/** Mencocokkan tiap bagian di berkas dengan bagian yang sudah ada, lewat id lalu judulnya. */
function pair(o: Output, text: string) {
  const used = new Set<string>();
  return parse(o.type, text).map(({ id, ...content }) => {
    const unit =
      o.type === "web"
        ? o.units[0]
        : (o.units.find((u) => !used.has(u.id) && u.id === id) ??
          o.units.find(
            (u) =>
              !used.has(u.id) && currentContent(u).heading.toLowerCase() === content.heading.toLowerCase(),
          ));
    if (unit) used.add(unit.id);
    return { unit, content };
  });
}

/** Membandingkan berkas yang ditulis agent dengan isi sekarang. Bagian yang hilang dan urutannya tidak ikut, lihat `skippedIn`. */
export function diffOutput(o: Output, text: string): ChangedUnit[] {
  return pair(o, text).flatMap(({ unit, content }) => {
    if (!unit) return [{ unitId: uid(), content }];
    const now = currentContent(unit);
    return now.heading === content.heading &&
      now.body.trim() === content.body.trim() &&
      now.layout === content.layout &&
      now.theme === content.theme &&
      String(now.art ?? "") === String(content.art ?? "")
      ? []
      : [{ unitId: unit.id, content }];
  });
}

/** Bagian yang dihapus atau dipindah lewat berkas tidak berlaku. Agent diberi tahu, supaya ia tidak mengaku sudah melakukannya. */
export function skippedIn(o: Output, text: string): { missing: string[]; moved: boolean } {
  const kept = pair(o, text).flatMap(({ unit }) => (unit ? [unit] : [])),
    before = o.units.filter((u) => kept.includes(u));
  return {
    missing: o.units.filter((u) => !kept.includes(u)).map((u) => currentContent(u).heading),
    moved: before.some((u, i) => u !== kept[i]),
  };
}
