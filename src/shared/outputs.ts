import { z } from "zod";
import { currentContent, uid } from "./apply";
import { type Content, layouts, MAX_WEB, type Output } from "./types";

export interface ChangedUnit { unitId: string; content: Content }

/** Id bagian ikut ditulis di judul ("## Anggaran {#abc}") supaya bagian tetap dikenali walau judulnya diganti. */
export function serializeOutput(o: Output): string {
  if (o.type === "web") return o.units[0] ? currentContent(o.units[0]).body : "";
  if (o.type === "slides") return JSON.stringify(o.units.map((u) => ({ id: u.id, ...currentContent(u) })), null, 2);
  return o.units.map((u) => { const c = currentContent(u); return `## ${c.heading} {#${u.id}}\n\n${c.body}`; }).join("\n\n") + "\n";
}

/** Dokumen kosong bawaan project baru. Begitu diisi agent, namanya mengikuti isinya. */
export const isUnnamed = (o: Output) => !o.units.length && (o.name === "Dokumen" || o.name === "Slides");
const slideSchema = z.array(z.object({ id: z.string().optional(), layout: z.enum(layouts).catch("poin"), heading: z.string().trim().min(1).max(200), body: z.string().max(3000).default("") })).max(40);

/** Isi yang ditulis orang, dirapikan supaya berkasnya tetap terbaca agent. Di dokumen, "## " hanya untuk judul bagian. */
export function tidyContent(type: Output["type"], c: Content): Content {
  if (type === "web") { const [page] = parseWeb(c.body); if (!page) throw new Error("Halamannya tidak boleh kosong."); return page; }
  const max = type === "slides" ? 3000 : 40_000;
  if (c.body.length > max) throw new Error(`Isinya terlalu panjang. Batasnya ${max.toLocaleString("id-ID")} huruf.`);
  if (type === "slides") return { heading: c.heading, body: c.body, layout: c.layout ?? "poin" };
  let fenced = false;
  const body = c.body.split("\n").map((row) => { if (row.trimStart().startsWith("```")) fenced = !fenced; return fenced ? row : row.replace(/^##? /, "### "); }).join("\n");
  return { heading: c.heading.replace(/\s*\{#[\w-]+\}$/, "") || c.heading, body };
}

function parseWeb(text: string): Content[] {
  const body = text.trim().replace(/^```\w*\n|\n```$/g, "");
  if (!body) return [];
  if (body.length > MAX_WEB || !/<(!doctype|html|body)\b/i.test(body)) throw new Error("Berkas ini bukan halaman HTML.");
  return [{ heading: body.match(/<title>([^<]{1,200})<\/title>/i)?.[1].trim() || "Halaman web", body }];
}

function parse(type: Output["type"], text: string): (Content & { id?: string })[] {
  if (type === "web") return parseWeb(text);
  if (type === "slides") return slideSchema.parse(JSON.parse(text.trim().replace(/^```\w*\n|\n```$/g, "") || "[]"));
  const units: (Content & { id?: string })[] = [];
  let fenced = false;
  for (const row of text.split("\n")) {
    if (row.trimStart().startsWith("```")) fenced = !fenced;
    const heading = fenced ? null : row.match(/^## (.+?)(?:\s*\{#([\w-]+)\})?\s*$/);
    if (heading) units.push({ heading: heading[1].trim().slice(0, 200), id: heading[2], body: "" });
    else if (units.length) units.at(-1)!.body += `${row}\n`;
  }
  return units.map((u) => ({ ...u, body: u.body.trim() }));
}

/** Mencocokkan tiap bagian di berkas dengan bagian yang sudah ada, lewat id lalu judulnya. */
function pair(o: Output, text: string) {
  const used = new Set<string>();
  return parse(o.type, text).map(({ id, ...content }) => {
    const unit = o.type === "web" ? o.units[0] : o.units.find((u) => !used.has(u.id) && u.id === id) ?? o.units.find((u) => !used.has(u.id) && currentContent(u).heading.toLowerCase() === content.heading.toLowerCase());
    if (unit) used.add(unit.id);
    return { unit, content };
  });
}

/** Membandingkan berkas yang ditulis agent dengan isi sekarang. Bagian yang hilang dan urutannya tidak ikut, lihat `skippedIn`. */
export function diffOutput(o: Output, text: string): ChangedUnit[] {
  return pair(o, text).flatMap(({ unit, content }) => {
    if (!unit) return [{ unitId: uid(), content }];
    const now = currentContent(unit);
    return now.heading === content.heading && now.body.trim() === content.body.trim() && now.layout === content.layout ? [] : [{ unitId: unit.id, content }];
  });
}

/** Bagian yang dihapus atau dipindah lewat berkas tidak berlaku. Agent diberi tahu, supaya ia tidak mengaku sudah melakukannya. */
export function skippedIn(o: Output, text: string): { missing: string[]; moved: boolean } {
  const kept = pair(o, text).flatMap(({ unit }) => (unit ? [unit] : [])), before = o.units.filter((u) => kept.includes(u));
  return { missing: o.units.filter((u) => !kept.includes(u)).map((u) => currentContent(u).heading), moved: before.some((u, i) => u !== kept[i]) };
}
