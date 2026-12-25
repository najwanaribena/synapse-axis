import { expect, test } from "bun:test";
import { unzipSync, strFromU8 } from "fflate";
import {
  calculate,
  diffOutput,
  FormulaError,
  isKnownFormula,
  type Output,
  parseCsv,
  serializeOutput,
  sheetsOf,
  showValue,
  toCsvText,
} from "../src/shared";
import { xlsxOf } from "../src/lib/xlsx";

const values = (...sheets: [string, string][]) =>
  calculate(sheets.map(([name, text]) => ({ name, rows: parseCsv(text, ",") })));
const blank = (type: Output["type"]): Output => ({ id: "x", name: "Uji", type, units: [] });
/** Menyimpan yang ditulis agent sebagai isi resmi. */
const saved = (type: Output["type"], text: string): Output => ({
  ...blank(type),
  units: diffOutput(blank(type), text).map((c, i) => ({
    id: `u${i}`,
    official: c.content,
    draft: null,
    history: [],
  })),
});

test("CSV dengan koma, kutip, dan baris baru tetap utuh", () => {
  const rows = [
    ["Nama", "Catatan"],
    ["Budi, S.Kom", 'bilang "ya"'],
    ["Sari", "dua\nbaris"],
  ];
  expect(parseCsv(toCsvText(rows), ",")).toEqual(rows);
});
test("rumus dihitung seperti di Excel", () => {
  const [[, first, second, total]] = values([
    "Anggaran",
    'Pos,Jumlah,Harga,Total\nMakan,200,60000,=B2*C2\nKaos,50,80000,=B3*C3\nTotal,,,"=SUM(D2:D3)"',
  ]);
  expect([first[3], second[3], total[3]]).toEqual([12_000_000, 4_000_000, 16_000_000]);
  const one = (formula: string) =>
    values([
      "A",
      toCsvText([
        ["Nilai", "Jenis", "Hasil"],
        ["10", "a", formula],
        ["20", "b", ""],
        ["30", "a", ""],
      ]),
    ])[0][1][2];
  expect(
    [
      "=2+3*4",
      "=(2+3)*4",
      "=2^3",
      "=50%*10",
      "=AVERAGE(A2:A4)",
      '=SUMIF(B2:B4,"a",A2:A4)',
      '=COUNTIF(A2:A4,">=20")',
      '=IF(A2>5,"besar",1/0)',
      '=IFERROR(1/0,"-")',
      "=ROUND(2.345,2)",
      '="Rp"&A2',
    ].map(one),
  ).toEqual([14, 20, 8, 5, 20, 40, 2, "besar", "-", 2.35, "Rp10"]);
  for (const wrong of ["=1/0", "=SUM(", "=TIDAKADA(1)", "=C2", "=B2*2", "=Lain!A1"])
    expect(one(wrong)).toBeInstanceOf(FormulaError);
  expect(values(["Satu", "x\n5"], ["Lembar dua", "x\n='Satu'!A2*2\n=satu!A2"])[1]).toEqual([
    ["x"],
    [10],
    [5],
  ]);
});
test("angka tampil dengan format Indonesia, dan nol di depan tidak hilang", () => {
  expect([showValue(1_500_000, "uang"), showValue(0.125, "persen"), showValue(2027, "biasa")]).toEqual([
    "1.500.000",
    "12,5%",
    "2027",
  ]);
  expect(values(["A", "Telepon\n08123"])[0][1][0]).toBe("08123");
});
test("tabel, bagian surat, dan slides kembali sama setelah ditulis dan dibaca", () => {
  const sheet = saved("sheet", "## Rincian\nPos,Total\nKaos,100\n\n## Rekap\nTotal\n=SUM(Rincian!B2:B2)");
  expect(sheetsOf(sheet).map((s) => s.name)).toEqual(["Rincian", "Rekap"]);
  const letter = saved(
    "doc",
    "## Himpunan {.kop}\n\nJl. Kampus 1\n\n## Isi {.surat}\n\nDengan hormat,\n\n## Lampiran\n\nTidak ada",
  );
  expect(letter.units.map((u) => u.official!.layout)).toEqual(["kop", "surat", undefined]);
  const slides = saved(
    "slides",
    JSON.stringify([
      { layout: "cover", theme: "malam", art: "roket", heading: "Halo", body: "" },
      { layout: "ngarang", art: ["https://contoh.test/a.png", "piala"], heading: "Dua" },
    ]),
  );
  expect(slides.units.map((u) => [u.official!.layout, u.official!.theme, u.official!.art])).toEqual([
    ["cover", "malam", ["roket"]],
    ["poin", undefined, ["piala"]],
  ]);
  for (const o of [sheet, letter, slides]) expect(diffOutput(o, serializeOutput(o))).toEqual([]);
  expect(saved("sheet", "a,b\n1,2").units[0].official!.heading).toBe("Lembar 1");
});
test("berkas Excel menyimpan rumus yang dikenal saja", () => {
  expect([
    isKnownFormula("=SUM(A1:A3)*2"),
    isKnownFormula('=WEBSERVICE("http://x")'),
    isKnownFormula("=cmd|' /c calc'!A0"),
  ]).toEqual([true, false, false]);
  const files = unzipSync(
    xlsxOf([
      {
        name: "Rincian/2027",
        rows: [
          ["Pos", "Total"],
          ["Kaos & topi", "100"],
          ["Total", "=SUM(B2:B2)"],
          ["Aneh", '=WEBSERVICE("x")'],
        ],
      },
    ]),
  );
  const page = strFromU8(files["xl/worksheets/sheet1.xml"]);
  expect(page).toContain("<f>SUM(B2:B2)</f><v>100</v>");
  expect(page).toContain("Kaos &amp; topi");
  expect(page).not.toContain("<f>WEBSERVICE");
  expect(strFromU8(files["xl/workbook.xml"])).toContain('name="Rincian 2027"');
});
