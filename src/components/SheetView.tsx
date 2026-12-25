import {
  calculate,
  columnName,
  currentContent,
  FormulaError,
  formatOf,
  isActive,
  isGroupRow,
  isIndexColumn,
  isSubtotalRow,
  isTotalRow,
  isWholePercent,
  nameOf,
  type Output,
  parseCsv,
  type Sheet,
  sheetsOf,
  showValue,
} from "@/shared";
import { ChevronDown, Download } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { downloadSheetCsv, downloadXlsx } from "@/lib/export";
import { useWorkspace } from "@/state/workspace";
import { DraftBar, type Focus, UnitMenu } from "./OutputView";
import { ViewTabs } from "./Page";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";

/** Baris yang digambar di layar. Sisanya tetap ikut dihitung dan diunduh. */
const MAX_ROWS = 500;

const hues = ["blue", "green", "amber", "pink", "violet", "gray"];
const meanings: [RegExp, string][] = [
  [/^belum (lunas|bayar|dibayar)/i, "red"],
  [/^(belum|tidak)/i, "gray"],
  [/^(telat|terlambat|batal|ditolak|gagal|alpa|habis|kurang|tinggi)/i, "red"],
  [/^(sudah|lunas|selesai|disetujui|hadir|aman|cukup|siap|ya$)/i, "green"],
  [/^(proses|diproses|menunggu|sebagian|dp|izin|sakit|tunda|tertarik|perlu)/i, "amber"],
  [/^(sedang|berjalan|dikerjakan|terkirim|dihubungi)/i, "blue"],
];
/** Kolom seperti Status atau Divisi yang isinya berulang diberi warna, supaya cepat dibaca. Hasilnya: isi sel ke warna. */
function labelsOf(header: string, cells: string[]): Map<string, string> | null {
  if (!/^(status|kategori|jenis|divisi|bidang|prioritas|kelompok|tipe|kehadiran)\b/i.test(header))
    return null;
  const kinds = [...new Set(cells.filter((c) => c))];
  if (!kinds.length || kinds.length > 8 || kinds.some((k) => k.length > 28)) return null;
  const plain = !/^(status|prioritas|kehadiran)/i.test(header);
  return new Map(
    kinds.map((k, i) => [
      k,
      (!plain && meanings.find(([rule]) => rule.test(k))?.[1]) || hues[i % hues.length],
    ]),
  );
}

/** Satu lembar yang sudah dihitung. `before` menandai sel yang berubah dari versi resmi. */
export function Grid({
  sheets,
  index,
  before,
  plain,
  limit = MAX_ROWS,
}: {
  sheets: Sheet[];
  index: number;
  before?: string[][];
  /** Tanpa huruf kolom dan nomor baris, untuk cetak dan pratinjau. */ plain?: boolean;
  limit?: number;
}) {
  const values = useMemo(() => calculate(sheets)[index], [sheets, index]),
    { rows } = sheets[index],
    header = rows[0] ?? [];
  if (!rows.length) return <p className="p-4 text-sm text-muted-foreground">Lembar ini masih kosong.</p>;
  const numeric = header.map(
    (_, c) =>
      rows.slice(1).some((r) => r[c]) &&
      values.slice(1).every((r) => r[c] === "" || typeof r[c] === "number" || r[c] instanceof FormulaError),
  );
  const whole = header.map((_, c) => isWholePercent(rows, values, c)),
    labels = header.map((h, c) =>
      numeric[c]
        ? null
        : labelsOf(
            h,
            values.slice(1).map((r, i) => (isTotalRow(rows[i + 1]) ? "" : String(r[c]))),
          ),
    ),
    isLong = (c: number) => rows.some((r, i) => i && !isGroupRow(r) && r[c].length > 20),
    name = header.findIndex((h, c) => !numeric[c] && !labels[c] && !isIndexColumn(h)),
    looks = header.map((h, c) =>
      isIndexColumn(h)
        ? "index"
        : numeric[c]
          ? "number"
          : `${c === name ? "name" : ""} ${isLong(c) ? "long" : ""}`,
    );
  return (
    <table className="grid-table">
      <thead>
        {!plain && (
          <tr className="letters">
            <th aria-hidden />
            {header.map((_, c) => (
              <th key={c} aria-hidden>
                {columnName(c)}
              </th>
            ))}
          </tr>
        )}
        <tr>
          {!plain && (
            <td aria-hidden className="no">
              1
            </td>
          )}
          {header.map((h, c) => (
            <th key={c} scope="col" className={looks[c]}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.slice(1, limit).map((row, i) => (
          <tr
            key={i}
            className={
              isSubtotalRow(row) ? "subtotal" : isTotalRow(row) ? "total" : isGroupRow(row) ? "group" : ""
            }
          >
            {!plain && (
              <td aria-hidden className="no">
                {i + 2}
              </td>
            )}
            {isGroupRow(row) && !before ? (
              <td colSpan={row.length}>{row.find((c) => c)}</td>
            ) : (
              row.map((raw, c) => {
                const value = values[i + 1][c],
                  failed = value instanceof FormulaError,
                  changed = before && (before[i + 1]?.[c] ?? "") !== raw,
                  format = formatOf(header[c], raw),
                  label = !failed && !isTotalRow(row) && labels[c]?.get(String(value)),
                  text = failed ? "Salah rumus" : showValue(value, format, whole[c]);
                return (
                  <td
                    key={c}
                    title={failed ? value.message : raw.startsWith("=") ? raw : undefined}
                    className={`${looks[c]} ${failed ? "failed" : ""} ${changed ? "changed" : ""}`}
                  >
                    {label && !changed ? (
                      <span className={`label ${label}`}>{text}</span>
                    ) : format === "persen" && typeof value === "number" && !changed && !isTotalRow(row) ? (
                      <span className="share">
                        <span
                          aria-hidden
                          style={{ width: `${Math.min(100, Math.max(0, value * (whole[c] ? 1 : 100)))}%` }}
                        />
                        {text}
                      </span>
                    ) : (
                      text
                    )}
                    {changed && before[i + 1]?.[c] ? <del>{before[i + 1][c]}</del> : null}
                  </td>
                );
              })
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function SheetView({ output, focus }: { output: Output; focus: Focus | null }) {
  const { project } = useWorkspace(),
    [selected, setSelected] = useState(""),
    [compare, setCompare] = useState(false);
  useEffect(() => {
    if (focus && output.units.some((u) => u.id === focus.unitId)) setSelected(focus.unitId);
  }, [focus]);
  const index = Math.max(
      0,
      output.units.findIndex((u) => u.id === selected),
    ),
    unit = output.units[index],
    sheets = useMemo(() => sheetsOf(output), [output]);
  useEffect(() => setCompare(false), [index]);
  const comparing = compare && !!unit.draft && !!unit.official,
    more = sheets[index].rows.length - MAX_ROWS,
    run = project.runs.find(
      (r) => r.outputId === output.id && isActive(r) && (!r.unitId || r.unitId === unit.id),
    );
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {output.units.length > 1 ? (
          <ViewTabs
            label="Lembar"
            items={output.units.map((u) => [u.id, currentContent(u).heading])}
            value={unit.id}
            onView={setSelected}
          />
        ) : (
          <h2 className="text-lg font-semibold">{currentContent(unit).heading}</h2>
        )}
        {run ? (
          <p role="status" className="shimmer text-[0.8125rem] leading-8 font-medium">
            {nameOf(project, run.agentId)} sedang mengubah
          </p>
        ) : (
          <UnitMenu unit={unit} outputId={output.id} />
        )}
      </div>
      <div className={unit.draft ? "rounded-xl border border-ai-ink/30 bg-ai p-3" : ""}>
        {unit.draft && (
          <div className="mb-3">
            <DraftBar
              unit={unit}
              outputId={output.id}
              comparing={comparing}
              onToggle={() => setCompare(!compare)}
            />
          </div>
        )}
        <div
          data-unit={comparing ? undefined : unit.id}
          tabIndex={0}
          role="region"
          aria-label={`Isi ${currentContent(unit).heading}`}
          className="max-h-[70dvh] overflow-auto rounded-lg border bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Grid
            sheets={sheets}
            index={index}
            before={comparing ? parseCsv(unit.official!.body, ",") : undefined}
          />
        </div>
      </div>
      {comparing && (
        <p className="mt-2 text-sm text-muted-foreground">
          Sel hijau berubah. Isi lamanya dicoret di bawahnya.
        </p>
      )}
      {more > 0 && (
        <p className="mt-2 text-sm text-muted-foreground">{more} baris lagi ada di berkas Excel-nya.</p>
      )}
    </div>
  );
}

export function SheetDownload({ output }: { output: Output }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Download /> Unduh <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => void downloadXlsx(output)}>Excel (.xlsx)</DropdownMenuItem>
        {output.units.map((u, i) => (
          <DropdownMenuItem key={u.id} onSelect={() => downloadSheetCsv(output, i)}>
            CSV{output.units.length > 1 ? `, ${currentContent(u).heading}` : ""}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem onSelect={() => window.print()}>PDF</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
