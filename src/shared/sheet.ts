/** Tabel disimpan sebagai CSV, satu bagian untuk satu lembar. Rumusnya dihitung di sini, jadi agent tidak perlu menjumlah sendiri. */
export interface Sheet {
  name: string;
  rows: string[][];
}
export type Value = number | string | boolean;
export class FormulaError extends Error {}

/** Rumus yang kurungnya belum ditutup: koma di dalamnya memisahkan isi rumus, bukan kolom. Agent sering lupa mengapitnya dengan kutip. */
const isOpenFormula = (cell: string) =>
  cell.trimStart().startsWith("=") && cell.split("(").length > cell.split(")").length;

export function parseCsv(text: string, separator?: string): string[][] {
  const head = text.slice(0, text.search(/\r?\n|$/)).replace(/"[^"]*"/g, ""),
    count = (c: string) => head.split(c).length;
  // Excel berbahasa Indonesia memakai titik koma, karena koma dipakai untuk desimal.
  const by = separator ?? [",", ";", "\t"].sort((a, b) => count(b) - count(a))[0],
    rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += c;
        i++;
      } else quoted = false;
    } else if (c === '"' && !cell.trim()) {
      quoted = true;
      cell = "";
    } else if (c === by && !isOpenFormula(cell)) {
      row.push(cell.trim());
      cell = "";
    } else if (c === "\n") {
      rows.push([...row, cell.trim()]);
      row = [];
      cell = "";
    } else if (c !== "\r") cell += c;
  }
  if (cell || row.length) rows.push([...row, cell.trim()]);
  while (rows.length && rows.at(-1)!.every((x) => !x)) rows.pop();
  // Kolom kosong di ujung kanan dibuang.
  const width = Math.max(0, ...rows.map((r) => r.findLastIndex((x) => x) + 1));
  return rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ""));
}
export const toCsvText = (rows: string[][]) =>
  rows.map((r) => r.map((c) => (/[",\n\r]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n");

export const columnName = (i: number): string =>
  i < 26 ? String.fromCharCode(65 + i) : columnName(Math.floor(i / 26) - 1) + columnName(i % 26);
const columnIndex = (name: string) =>
  [...name.toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** "0812…" dan "007" tetap teks, karena nol di depannya berarti. */
export function valueOf(raw: string): Value {
  if (/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(raw)) return Number(raw);
  if (/^-?\d+([.,]\d+)?%$/.test(raw)) return Number(raw.slice(0, -1).replace(",", ".")) / 100;
  if (/^-?Rp\s?\d{1,3}(\.\d{3})*(,\d+)?$/.test(raw))
    return Number(raw.replace(/Rp\s?|\./g, "").replace(",", "."));
  return raw;
}

type Token = { t: "angka" | "teks" | "nama" | "sel" | "op"; v: string; sheet?: string };
function tokens(text: string): Token[] {
  const out: Token[] = [],
    rule =
      /\s*(?:(\d+(?:\.\d+)?)|"((?:[^"]|"")*)"|(?:(?:'([^']+)'|([\p{L}_][\p{L}\d_]*))!)?\$?([A-Za-z]{1,2})\$?(\d{1,5})(?![\p{L}\d(])|([\p{L}][\p{L}\d.]*)|(<=|>=|<>|[-+*/^&=<>(),;:%]))/uy;
  let at = 0;
  while (at < text.trimEnd().length) {
    rule.lastIndex = at;
    const m = rule.exec(text);
    if (!m) throw new FormulaError("Rumusnya tidak terbaca");
    at = rule.lastIndex;
    if (m[1] !== undefined) out.push({ t: "angka", v: m[1] });
    else if (m[2] !== undefined) out.push({ t: "teks", v: m[2].replace(/""/g, '"') });
    else if (m[5]) out.push({ t: "sel", v: m[5].toUpperCase() + m[6], sheet: m[3] ?? m[4] });
    else if (m[7]) out.push({ t: "nama", v: m[7].toUpperCase() });
    else out.push({ t: "op", v: m[8] === ";" ? "," : m[8] });
  }
  return out;
}

const number = (v: Value): number => {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === "") return 0;
  const n = valueOf(v);
  if (typeof n === "number") return n;
  throw new FormulaError(`"${v}" bukan angka`);
};
const truth = (v: Value) => (typeof v === "string" ? v !== "" && v.toUpperCase() !== "FALSE" : !!v);
const compare = (a: Value, b: Value) =>
  typeof a === "number" && typeof b === "number"
    ? a - b
    : String(a).toLowerCase().localeCompare(String(b).toLowerCase());
const matches = (v: Value, rule: Value) => {
  const m = String(rule).match(/^(<=|>=|<>|<|>|=)?(.*)$/)!,
    want = valueOf(m[2]),
    c = compare(v, want);
  return (
    ({ "<": c < 0, ">": c > 0, "<=": c <= 0, ">=": c >= 0, "<>": c !== 0 } as Record<string, boolean>)[
      m[1]
    ] ?? c === 0
  );
};
const round = (n: number, d: number, f = Math.round) => {
  const k = 10 ** d;
  return (Math.sign(n) * f(Number((Math.abs(n) * k).toPrecision(15)))) / k;
};
type Arg = Value | Value[][];
const flat = (args: Arg[]) => args.flatMap((a): Value[] => (Array.isArray(a) ? a.flat() : [a]));
/** Seperti di Excel, teks di dalam rentang dilewati. */
const numbers = (args: Arg[]) =>
  args.flatMap((a) =>
    Array.isArray(a) ? (a.flat().filter((v) => typeof v === "number") as number[]) : [number(a)],
  );
const single = (a: Arg | undefined): Value => (Array.isArray(a) ? (a[0]?.[0] ?? "") : (a ?? ""));
const mean = (list: number[]) => {
  if (!list.length) throw new FormulaError("Tidak ada angka untuk dirata-rata");
  return list.reduce((a, b) => a + b, 0) / list.length;
};
const picked = (args: Arg[]) => {
  const where = flat([args[0]]),
    from = args[2] === undefined ? where : flat([args[2]]);
  return where.flatMap((v, i) =>
    matches(v, single(args[1])) && typeof from[i] === "number" ? [from[i] as number] : [],
  );
};
const functions: Record<string, (args: Arg[]) => Value> = {
  SUM: (a) => numbers(a).reduce((x, y) => x + y, 0),
  AVERAGE: (a) => mean(numbers(a)),
  MIN: (a) => {
    const n = numbers(a);
    return n.length ? Math.min(...n) : 0;
  },
  MAX: (a) => {
    const n = numbers(a);
    return n.length ? Math.max(...n) : 0;
  },
  COUNT: (a) => flat(a).filter((v) => typeof v === "number").length,
  COUNTA: (a) => flat(a).filter((v) => v !== "").length,
  COUNTIF: (a) => flat([a[0]]).filter((v) => matches(v, single(a[1]))).length,
  SUMIF: (a) => picked(a).reduce((x, y) => x + y, 0),
  AVERAGEIF: (a) => mean(picked(a)),
  ROUND: (a) => round(number(single(a[0])), number(single(a[1]))),
  ROUNDUP: (a) => round(number(single(a[0])), number(single(a[1])), Math.ceil),
  ROUNDDOWN: (a) => round(number(single(a[0])), number(single(a[1])), Math.floor),
  ABS: (a) => Math.abs(number(single(a[0]))),
  AND: (a) => flat(a).every(truth),
  OR: (a) => flat(a).some(truth),
  NOT: (a) => !truth(single(a[0])),
  CONCATENATE: (a) => flat(a).join(""),
  CONCAT: (a) => flat(a).join(""),
  SUMPRODUCT: (a) => {
    const lists = a.map((x) => flat([x]));
    return lists[0].reduce<number>(
      (sum, _, i) => sum + lists.reduce((p, l) => p * (typeof l[i] === "number" ? (l[i] as number) : 0), 1),
      0,
    );
  },
};
/** IF dan IFERROR dihitung terpisah, supaya cabang yang tidak dipakai tidak ikut menggagalkan. */
export const formulaNames = [...Object.keys(functions), "IF", "IFERROR"];
/** Rumus yang aman ditulis ke berkas Excel: hanya memakai fungsi yang dikenal di sini. */
export const isKnownFormula = (raw: string) => {
  try {
    const list = tokens(raw.slice(1));
    return list.every(
      (x, i) =>
        x.t !== "nama" ||
        ["TRUE", "FALSE"].includes(x.v) ||
        (formulaNames.includes(x.v) && list[i + 1]?.v === "("),
    );
  } catch {
    return false;
  }
};

const MAX_RANGE = 20_000;
/** Menghitung semua sel. Sel yang rumusnya salah berisi FormulaError dengan penjelasannya. */
export function calculate(sheets: Sheet[]): (Value | FormulaError)[][][] {
  const done = sheets.map((s) => s.rows.map((r) => r.map((): Value | FormulaError | undefined => undefined))),
    busy = new Set<string>();
  const cell = (s: number, r: number, c: number): Value => {
    const raw = sheets[s].rows[r]?.[c];
    if (raw === undefined) return "";
    let value = done[s][r][c];
    if (value === undefined) {
      const key = `${s}:${r}:${c}`;
      if (busy.has(key)) throw new FormulaError("Rumusnya memakai hasilnya sendiri");
      busy.add(key);
      try {
        value = raw.startsWith("=") ? evaluate(raw.slice(1), s) : valueOf(raw);
      } catch (error) {
        value = error instanceof FormulaError ? error : new FormulaError("Rumusnya tidak terbaca");
      }
      busy.delete(key);
      done[s][r][c] = value;
    }
    if (value instanceof FormulaError) throw value;
    return value;
  };
  function evaluate(text: string, home: number): Value {
    const list = tokens(text);
    let i = 0;
    const is = (v: string) => list[i]?.t === "op" && list[i].v === v,
      need = (v: string) => {
        if (!is(v)) throw new FormulaError("Rumusnya belum lengkap");
        i++;
      };
    const place = (x: Token) => {
      const m = x.v.match(/^([A-Z]+)(\d+)$/)!,
        s =
          x.sheet === undefined
            ? home
            : sheets.findIndex((q) => q.name.toLowerCase() === x.sheet!.toLowerCase());
      if (s < 0) throw new FormulaError(`Lembar "${x.sheet}" tidak ada`);
      return { s, r: Number(m[2]) - 1, c: columnIndex(m[1]) };
    };
    /** Melewati satu argumen tanpa menghitungnya. */
    const skip = () => {
      for (let deep = 0; i < list.length; i++) {
        if (is("(")) deep++;
        else if (is(")")) {
          if (!deep) return;
          deep--;
        } else if (is(",") && !deep) return;
      }
    };
    const levels: string[][] = [["=", "<>", "<", ">", "<=", ">="], ["&"], ["+", "-"], ["*", "/"]];
    const binary = (level: number): Arg => {
      if (level === levels.length) return power();
      let left = binary(level + 1);
      while (list[i]?.t === "op" && levels[level].includes(list[i].v)) {
        const op = list[i++].v,
          a = single(left),
          b = single(binary(level + 1));
        if (op === "/" && number(b) === 0) throw new FormulaError("Dibagi nol");
        left =
          op === "+"
            ? number(a) + number(b)
            : op === "-"
              ? number(a) - number(b)
              : op === "*"
                ? number(a) * number(b)
                : op === "/"
                  ? number(a) / number(b)
                  : op === "&"
                    ? `${a}${b}`
                    : {
                        "=": compare(a, b) === 0,
                        "<>": compare(a, b) !== 0,
                        "<": compare(a, b) < 0,
                        ">": compare(a, b) > 0,
                        "<=": compare(a, b) <= 0,
                        ">=": compare(a, b) >= 0,
                      }[op]!;
      }
      return left;
    };
    const power = (): Arg => {
      let left = unary();
      while (is("^")) {
        i++;
        left = number(single(left)) ** number(single(unary()));
      }
      return left;
    };
    const unary = (): Arg => {
      if (is("-")) {
        i++;
        return -number(single(unary()));
      }
      if (is("+")) {
        i++;
        return unary();
      }
      let v = primary();
      while (is("%")) {
        i++;
        v = number(single(v)) / 100;
      }
      return v;
    };
    const primary = (): Arg => {
      const x = list[i++];
      if (!x) throw new FormulaError("Rumusnya belum lengkap");
      if (x.t === "angka") return Number(x.v);
      if (x.t === "teks") return x.v;
      if (x.t === "op" && x.v === "(") {
        const v = binary(0);
        need(")");
        return v;
      }
      if (x.t === "sel") {
        const a = place(x);
        if (!is(":")) return cell(a.s, a.r, a.c);
        i++;
        const end = list[i++];
        if (end?.t !== "sel") throw new FormulaError("Rentang selnya belum lengkap");
        const b = place({ ...end, sheet: end.sheet ?? x.sheet }),
          [r1, r2] = [a.r, Math.min(Math.max(a.r, b.r), sheets[a.s].rows.length - 1)],
          [c1, c2] = [Math.min(a.c, b.c), Math.max(a.c, b.c)];
        if ((r2 - r1 + 1) * (c2 - c1 + 1) > MAX_RANGE) throw new FormulaError("Rentangnya terlalu besar");
        return Array.from({ length: Math.max(0, r2 - r1 + 1) }, (_, r) =>
          Array.from({ length: c2 - c1 + 1 }, (_, c) => cell(a.s, r1 + r, c1 + c)),
        );
      }
      if (x.t === "nama") {
        if (x.v === "TRUE" || x.v === "FALSE") return x.v === "TRUE";
        need("(");
        if (x.v === "IF") {
          const ok = truth(single(binary(0)));
          let value: Arg = ok;
          if (is(",")) {
            i++;
            if (ok) value = binary(0);
            else skip();
          }
          if (is(",")) {
            i++;
            if (ok) skip();
            else value = binary(0);
          }
          need(")");
          return value;
        }
        if (x.v === "IFERROR") {
          const from = i;
          let value: Arg = "",
            failed = false;
          try {
            value = binary(0);
          } catch (error) {
            if (!(error instanceof FormulaError)) throw error;
            failed = true;
            i = from;
            skip();
          }
          need(",");
          if (failed) value = binary(0);
          else skip();
          need(")");
          return value;
        }
        const run = functions[x.v];
        if (!run) throw new FormulaError(`Fungsi ${x.v} belum dikenal`);
        const args: Arg[] = [];
        if (!is(")"))
          do {
            args.push(binary(0));
          } while (is(",") && ++i);
        need(")");
        if (!args.length) throw new FormulaError(`${x.v} belum diisi`);
        return run(args);
      }
      throw new FormulaError("Rumusnya tidak terbaca");
    };
    const value = single(binary(0));
    if (i < list.length) throw new FormulaError("Rumusnya tidak terbaca");
    if (typeof value === "number" && !Number.isFinite(value)) throw new FormulaError("Hasilnya bukan angka");
    return value;
  }
  return sheets.map((s, si) =>
    s.rows.map((r, ri) =>
      r.map((_, ci) => {
        try {
          return cell(si, ri, ci);
        } catch (error) {
          return error as FormulaError;
        }
      }),
    ),
  );
}

/** Kolom uang diberi titik ribuan. Nomor induk atau tahun tidak, karena bukan jumlah. */
export type Format = "uang" | "persen" | "biasa";
export const formatOf = (header: string, raw = ""): Format =>
  /^-?Rp/.test(raw) ||
  (/\brp\b|harga|biaya|total|jumlah|anggaran|dana|nominal|pemasukan|pengeluaran|pendapatan|saldo|selisih|modal|laba|omzet|tarif|gaji/i.test(
    header,
  ) &&
    !/%|persen/i.test(header))
    ? "uang"
    : /%$/.test(raw) || /%|persen/i.test(header)
      ? "persen"
      : "biasa";
const id = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }),
  percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 }),
  plain = new Intl.NumberFormat("id-ID", { useGrouping: false, maximumFractionDigits: 4 });
const date = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const isDate = (v: string) => /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v));
/** Kolom persen yang angkanya sudah dikali 100, misalnya 45, bukan 0.45. Dilihat per kolom supaya 0.8 di antaranya tetap 0,8%. */
export const isWholePercent = (rows: string[][], values: Value[][] | (Value | FormulaError)[][], c: number) =>
  rows.some((row, r) => {
    const v = values[r][c];
    return r > 0 && typeof v === "number" && Math.abs(v) > 1.000001 && !row[c].endsWith("%");
  });
export const showValue = (v: Value, format: Format, whole = false): string =>
  typeof v === "boolean"
    ? v
      ? "Ya"
      : "Tidak"
    : typeof v === "string"
      ? isDate(v)
        ? date.format(new Date(v))
        : v
      : format === "uang"
        ? id.format(v)
        : format === "persen"
          ? percent.format(whole ? v / 100 : v)
          : plain.format(v);
export const isTotalRow = (row: string[]) =>
  /^(grand |sub)?\s?(total|jumlah)\b/i.test(row.find((c) => c) ?? "");
export const isSubtotalRow = (row: string[]) => /^sub/i.test(row.find((c) => c) ?? "");
/** Judul kelompok di tengah tabel, misalnya "A. Acara": hanya satu sel di awal baris yang terisi. */
export const isGroupRow = (row: string[]) =>
  row.length > 2 &&
  row.filter((c) => c).length === 1 &&
  !!(row[0] || row[1]) &&
  !isTotalRow(row) &&
  /^[^=]*\p{L}/u.test(row[0] || row[1]);
/** Kolom nomor urut. */
export const isIndexColumn = (header: string) => /^(no|nomor|#)\.?$/i.test(header);
