import { strToU8, zipSync } from "fflate";
import {
  calculate,
  columnName,
  formatOf,
  FormulaError,
  isGroupRow,
  isIndexColumn,
  isKnownFormula,
  isSubtotalRow,
  isTotalRow,
  isWholePercent,
  type Sheet,
} from "@/shared";

const xml = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
  MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
  DOC = "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  PKG = "http://schemas.openxmlformats.org/package/2006";
/** Gaya baris (huruf, warna isi, garis), masing-masing untuk angka biasa, uang, persen, dan nomor urut di tengah. */
const looks = {
    biasa: [0, 0, 1],
    subtotal: [1, 4, 1],
    total: [1, 3, 2],
    kelompok: [3, 5, 1],
    judul: [2, 2, 1],
  },
  kinds = ["biasa", "uang", "persen", "persenPenuh", "nomor", "teks"] as const,
  formats = { biasa: 0, uang: 3, persen: 164, persenPenuh: 165, nomor: 0, teks: 0 };
type Look = keyof typeof looks;
const styleOf = (look: Look, kind: (typeof kinds)[number]) =>
  Object.keys(looks).indexOf(look) * kinds.length + kinds.indexOf(kind);
const font = (bold: boolean, color: string) =>
    `<font>${bold ? "<b/>" : ""}<sz val="11"/><color rgb="FF${color}"/><name val="Calibri"/></font>`,
  fill = (color: string) =>
    `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/></patternFill></fill>`,
  border = (top: string) =>
    `<border><left/><right/>${top}<bottom style="thin"><color rgb="FFE3E5EC"/></bottom><diagonal/></border>`;
const cellStyles = Object.entries(looks).flatMap(([look, [f, c, b]]) =>
  kinds.map((kind) => {
    // Judul kelompok, Subtotal, dan Total ditulis di kolom "No" yang sempit, jadi dibiarkan melewati batas kolomnya.
    const wide = look === "biasa" || look === "judul",
      side =
        kind === "teks"
          ? 'left" indent="1'
          : kind === "nomor"
            ? wide
              ? "center"
              : 'left" indent="1'
            : look === "judul"
              ? "right"
              : "";
    return `<xf numFmtId="${look === "judul" ? 0 : formats[kind]}" fontId="${f}" fillId="${c}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"${side && ` horizontal="${side}"`}${wide ? ' wrapText="1"' : ""}/></xf>`;
  }),
);
const styles = `${HEAD}<styleSheet xmlns="${MAIN}"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.0%"/><numFmt numFmtId="165" formatCode="0.0&quot;%&quot;"/></numFmts><fonts count="4">${font(false, "14151B")}${font(true, "14151B")}${font(true, "FFFFFF")}${font(true, "3F5380")}</fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${["52668F", "ECEEF2", "FFFFFF", "F0F2F6"].map(fill).join("")}</fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border>${border("<top/>")}${border('<top style="medium"><color rgb="FF52668F"/></top>')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${cellStyles.length}">${cellStyles.join("")}</cellXfs></styleSheet>`;

/** Excel membatasi nama lembar 31 huruf, tanpa beberapa tanda, dan tidak boleh kembar. */
function sheetNames(sheets: Sheet[]): string[] {
  const used = new Set<string>();
  return sheets.map(({ name }, i) => {
    const base =
      name
        .replace(/[[\]:*?/\\]/g, " ")
        .replace(/^'+|'+$/g, "")
        .trim()
        .slice(0, 31) || `Lembar ${i + 1}`;
    let next = base;
    for (let n = 2; used.has(next.toLowerCase()); n++) next = `${base.slice(0, 27)} ${n}`;
    used.add(next.toLowerCase());
    return next;
  });
}

/** Berkas Excel sungguhan: rumusnya tetap hidup, judul kolomnya berwarna, dan baris pertamanya tidak ikut bergeser. */
export function xlsxOf(sheets: Sheet[]): Uint8Array<ArrayBuffer> {
  const values = calculate(sheets),
    names = sheetNames(sheets),
    renamed = sheets.some((s, i) => s.name !== names[i]);
  const pages = sheets.map(({ rows }, si) => {
    const width = rows[0]?.length ?? 1,
      header = rows[0] ?? [],
      whole = header.map((_, c) => isWholePercent(rows, values[si], c)),
      numeric = header.map((_, c) => values[si].slice(1).some((r) => typeof r[c] === "number"));
    const lines = rows
      .map((row, r) => {
        const look: Look = !r
          ? "judul"
          : isSubtotalRow(row)
            ? "subtotal"
            : isTotalRow(row)
              ? "total"
              : isGroupRow(row)
                ? "kelompok"
                : "biasa";
        return `<row r="${r + 1}" ${row.some((c) => c.length > 45 && !c.startsWith("=")) ? "" : ` ht="${r ? 21 : 27}" customHeight="1"`}>${row
          .map((raw, c) => {
            const ref = `${columnName(c)}${r + 1}`,
              value = values[si][r][c],
              format = formatOf(header[c], raw),
              kind = format === "persen" && whole[c] ? "persenPenuh" : format,
              s = styleOf(
                look,
                isIndexColumn(header[c])
                  ? "nomor"
                  : (r ? raw && typeof value === "string" : !numeric[c])
                    ? "teks"
                    : kind,
              );
            if (raw === "") return `<c r="${ref}" s="${s}"/>`;
            // Rumus ke lembar yang namanya terpaksa diubah tidak akan ketemu, jadi cukup hasilnya yang ditulis.
            const formula =
              raw.startsWith("=") && isKnownFormula(raw) && !(renamed && raw.includes("!"))
                ? `<f>${xml(raw.slice(1).replace(/;/g, ","))}</f>`
                : "";
            if (value instanceof FormulaError)
              return formula
                ? `<c r="${ref}" s="${s}">${formula}</c>`
                : `<c r="${ref}" s="${s}" t="inlineStr"><is><t>${xml(raw)}</t></is></c>`;
            if (typeof value === "number" && r > 0)
              return `<c r="${ref}" s="${s}">${formula}<v>${value}</v></c>`;
            return formula
              ? `<c r="${ref}" s="${s}" t="str">${formula}<v>${xml(String(value))}</v></c>`
              : `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(raw)}</t></is></c>`;
          })
          .join("")}</row>`;
      })
      .join("");
    const cols = header
      .map((_, c) => {
        const longest = Math.max(
          ...rows
            .slice(0, 200)
            .map((row, r) =>
              r && (isGroupRow(row) || (isTotalRow(row) && isIndexColumn(header[c])))
                ? 0
                : row[c].startsWith("=")
                  ? Math.min(14, String(values[si][r][c]).length + 3)
                  : row[c].length,
            ),
        );
        return `<col min="${c + 1}" max="${c + 1}" width="${Math.min(48, Math.max(isIndexColumn(header[c]) ? 6 : 10, longest + 4))}" customWidth="1"/>`;
      })
      .join("");
    // Kolom persen diberi batang, sama seperti di layar. Baris total tidak ikut.
    const last = rows.findLastIndex((row) => !isTotalRow(row)) + 1;
    const bars = header
      .map((h, c) =>
        numeric[c] && last > 1 && formatOf(h, rows[1][c]) === "persen"
          ? `<conditionalFormatting sqref="${columnName(c)}2:${columnName(c)}${last}"><cfRule type="dataBar" priority="${c + 1}"><dataBar><cfvo type="num" val="0"/><cfvo type="num" val="${whole[c] ? 100 : 1}"/><color rgb="FFD5DDEE"/></dataBar></cfRule></conditionalFormatting>`
          : "",
      )
      .join("");
    return `${HEAD}<worksheet xmlns="${MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"${si ? "" : ' tabSelected="1"'}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols && `<cols>${cols}</cols>`}<sheetData>${lines}</sheetData>${rows.length > 1 ? `<autoFilter ref="A1:${columnName(width - 1)}${rows.length}"/>` : ""}${bars}<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  });
  const files: Record<string, string> = {
    "[Content_Types].xml": `${HEAD}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${pages.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${HEAD}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${DOC}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${DOC}"><sheets>${names.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr fullCalcOnLoad="1"/></workbook>`,
    "xl/_rels/workbook.xml.rels": `${HEAD}<Relationships xmlns="${PKG}/relationships">${pages.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${DOC}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${pages.length + 1}" Type="${DOC}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": styles,
    ...Object.fromEntries(pages.map((page, i) => [`xl/worksheets/sheet${i + 1}.xml`, page])),
  };
  return zipSync(
    Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])),
  ) as Uint8Array<ArrayBuffer>;
}
