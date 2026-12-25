import { strToU8, zipSync } from "fflate";
import {
  calculate,
  columnName,
  formatOf,
  FormulaError,
  isKnownFormula,
  isTotalRow,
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
/** Urutan gaya di `styles`: biasa, uang, persen, lalu ketiganya tebal untuk baris total, dan judul kolom. */
const style = { biasa: 0, uang: 1, persen: 2 },
  BOLD = 3,
  HEADER = 6;
const styles = `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3DF0"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF1FF"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFE0E2EA"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">${[0, 1].flatMap((bold) => [0, 3, 10].map((format) => `<xf numFmtId="${format}" fontId="${bold}" fillId="${bold ? 3 : 0}" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>`)).join("")}<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs></styleSheet>`;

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
      header = rows[0] ?? [];
    const lines = rows
      .map(
        (row, r) =>
          `<row r="${r + 1}"${r ? "" : ' ht="24" customHeight="1"'}>${row
            .map((raw, c) => {
              const ref = `${columnName(c)}${r + 1}`,
                value = values[si][r][c],
                kind = formatOf(header[c], raw),
                s = r === 0 ? HEADER : style[kind] + (isTotalRow(row) ? BOLD : 0);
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
                return `<c r="${ref}" s="${s}">${formula}<v>${kind === "persen" && Math.abs(value) > 1 && !formula ? value / 100 : value}</v></c>`;
              return formula
                ? `<c r="${ref}" s="${s}" t="str">${formula}<v>${xml(String(value))}</v></c>`
                : `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(raw)}</t></is></c>`;
            })
            .join("")}</row>`,
      )
      .join("");
    const cols = header
      .map((_, c) => {
        const longest = Math.max(
          ...rows
            .slice(0, 200)
            .map((row, r) => (row[c].startsWith("=") ? String(values[si][r][c]).length + 3 : row[c].length)),
        );
        return `<col min="${c + 1}" max="${c + 1}" width="${Math.min(48, Math.max(10, longest + 3))}" customWidth="1"/>`;
      })
      .join("");
    return `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"${si ? "" : ' tabSelected="1"'}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols && `<cols>${cols}</cols>`}<sheetData>${lines}</sheetData>${rows.length > 1 ? `<autoFilter ref="A1:${columnName(width - 1)}${rows.length}"/>` : ""}</worksheet>`;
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
