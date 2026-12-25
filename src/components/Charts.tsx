import { type ReactNode, useId, useState } from "react";
import { Button } from "./ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

/** Bingkai grafik: judul, satu kalimat kesimpulan, dan tabel angkanya. */
export function ChartCard({
  title,
  note,
  legend,
  head,
  rows,
  children,
}: {
  title: string;
  note: string;
  legend?: ReactNode;
  head: string[];
  rows: (string | number)[][];
  children: ReactNode;
}) {
  const [table, setTable] = useState(false);
  return (
    <section aria-label={title} className="tile flex min-w-0 flex-col p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-pretty text-muted-foreground">{note}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="-mt-1 -mr-2 text-muted-foreground"
          aria-pressed={table}
          onClick={() => setTable(!table)}
        >
          {table ? "Lihat grafik" : "Lihat angka"}
        </Button>
      </div>
      {!table && legend && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">{legend}</div>
      )}
      <div className="mt-4 flex-1">
        {table ? (
          <Table>
            <TableHeader>
              <TableRow>
                {head.map((h, i) => (
                  <TableHead key={h} className={i ? "text-right" : ""}>
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r[0]}>
                  {r.map((c, i) => (
                    <TableCell key={i} className={i ? "text-right tabular-nums" : "font-medium"}>
                      {c}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
export const Key = ({ className, children }: { className: string; children: ReactNode }) => (
  <span className="inline-flex items-center gap-2">
    <span aria-hidden className={className} />
    {children}
  </span>
);

function Tip({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl border bg-popover px-3 py-2 text-xs whitespace-nowrap shadow-lg"
      style={{ left: `clamp(4.5rem, ${x}%, calc(100% - 4.5rem))`, top: `calc(${y}% - 10px)` }}
    >
      {children}
    </div>
  );
}
/** Skala dengan angka bulat, paling banyak lima garis. */
const ticks = (max: number) => {
  const step = Math.max(1, Math.ceil(max / 4));
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
};
const Grid = ({ marks, top }: { marks: number[]; top: number }) => (
  <>
    {marks.map((m) => (
      <div
        key={m}
        aria-hidden
        className="absolute inset-x-0 border-t"
        style={{ bottom: `${(m / top) * 100}%` }}
      >
        <span className="absolute -top-2.5 -left-6 w-5 text-right text-xs text-muted-foreground tabular-nums">
          {m}
        </span>
      </div>
    ))}
  </>
);

/** Satu garis tebal. `area` menambah titik-titik halftone di bawahnya, sama seperti latar landing. */
function Line({
  points,
  color,
  area,
}: {
  points: (readonly [number, number])[];
  color: string;
  area?: boolean;
}) {
  if (points.length < 2) return null;
  return (
    <div aria-hidden className={`solid ${color} pointer-events-none absolute inset-0`}>
      {area && (
        <div
          className="chart-dots absolute inset-0"
          style={{
            clipPath: `polygon(${points.map(([x, y]) => `${x}% ${y}%`).join(",")},${points.at(-1)![0]}% 100%,${points[0][0]}% 100%)`,
          }}
        />
      )}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="chart-line absolute inset-0 size-full overflow-visible fill-none"
      >
        <path
          d={points.map(([a, b], i) => `${i ? "L" : "M"}${a} ${b}`).join("")}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

/** Sisa tugas per hari, dibandingkan dengan garis bantu yang turun rata. */
export function Burndown({ days, left, total }: { days: string[]; left: (number | null)[]; total: number }) {
  const [at, setAt] = useState<number | null>(null);
  const marks = ticks(total),
    top = marks.at(-1)!,
    x = (i: number) => (i / Math.max(1, days.length - 1)) * 100,
    y = (v: number) => 100 - (v / top) * 100;
  const points = left.flatMap((v, i) => (v === null ? [] : [[x(i), y(v)] as const])),
    end = points.at(-1),
    ideal = (i: number) => total - (total * i) / Math.max(1, days.length - 1);
  return (
    <div className="pb-6 pl-7">
      <div
        className="relative h-48"
        tabIndex={0}
        role="img"
        aria-label={`Sisa tugas per hari, sekarang ${left.filter((v) => v !== null).at(-1) ?? total} dari ${total}. Tekan panah untuk membaca tiap hari.`}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setAt(
            Math.max(
              0,
              Math.min(days.length - 1, Math.round(((e.clientX - r.left) / r.width) * (days.length - 1))),
            ),
          );
        }}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const s = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (s) {
            e.preventDefault();
            setAt(Math.max(0, Math.min(days.length - 1, (at ?? (s > 0 ? -1 : days.length)) + s)));
          }
        }}
      >
        <Grid marks={marks} top={top} />
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible fill-none"
        >
          <path
            d={`M0 ${y(total)}L100 100`}
            strokeWidth="1.5"
            strokeDasharray="6 4"
            vectorEffect="non-scaling-stroke"
            className="stroke-muted-foreground"
          />
          {at !== null && (
            <path
              d={`M${x(at)} 0V100`}
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
              className="stroke-muted-foreground"
            />
          )}
        </svg>
        <Line points={points} color="c-biru" area />
        {end && (
          <span
            aria-hidden
            className="chart-ball solid c-biru absolute size-4 -translate-1/2"
            style={{ left: `${end[0]}%`, top: `${end[1]}%` }}
          />
        )}
        {at !== null && (
          <Tip x={x(at)} y={Math.min(left[at] === null ? 100 : y(left[at]!), y(ideal(at)))}>
            <p className="font-semibold">{days[at]}</p>
            <p className="text-muted-foreground">
              {left[at] === null ? "Belum terjadi" : `${left[at]} tugas tersisa`}
            </p>
            <p className="text-muted-foreground">Rencana: {Math.round(ideal(at))}</p>
          </Tip>
        )}
        {[0, Math.floor((days.length - 1) / 2), days.length - 1].map((i, n) => (
          <span
            key={n}
            aria-hidden
            className={`absolute top-full mt-1.5 text-xs whitespace-nowrap text-muted-foreground ${n === 1 ? "-translate-x-1/2" : n === 2 ? "-translate-x-full" : ""}`}
            style={{ left: `${x(i)}%` }}
          >
            {days[i]}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Pasangan batang: direncanakan (abu) dan selesai (biru). */
export function SprintBars({ data }: { data: { name: string; planned: number; done: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const marks = ticks(Math.max(1, ...data.flatMap((d) => [d.planned, d.done]))),
    top = marks.at(-1)!;
  const bar = "bar solid w-7 max-w-[40%]";
  return (
    <div className="pb-6 pl-7">
      <div className="relative h-48">
        <Grid marks={marks} top={top} />
        <ul className="absolute inset-0 flex">
          {data.map((d, i) => (
            <li
              key={d.name}
              tabIndex={0}
              aria-label={`${d.name}: ${d.done} selesai dari ${d.planned} yang direncanakan`}
              onPointerEnter={() => setAt(i)}
              onPointerLeave={() => setAt(null)}
              onFocus={() => setAt(i)}
              onBlur={() => setAt(null)}
              className="relative flex flex-1 items-end justify-center gap-1 rounded-lg outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className={`${bar} c-abu`} style={{ height: `${(d.planned / top) * 100}%` }} />
              <span
                className={`${bar} c-biru ${d.done ? "" : "bg-none shadow-none before:hidden"}`}
                style={{ height: `${(d.done / top) * 100}%` }}
              >
                <span
                  aria-hidden
                  className="absolute inset-x-0 -top-5 text-center text-xs font-semibold tabular-nums"
                >
                  {d.done}
                </span>
              </span>
              <span
                aria-hidden
                className="absolute top-full mt-1.5 text-xs whitespace-nowrap text-muted-foreground"
              >
                {d.name}
              </span>
            </li>
          ))}
        </ul>
        {at !== null && (
          <Tip
            x={((at + 0.5) / data.length) * 100}
            y={100 - (Math.max(data[at].planned, data[at].done) / top) * 100}
          >
            <p className="font-semibold">{data[at].name}</p>
            <p className="text-muted-foreground">
              {data[at].done} selesai dari {data[at].planned}
            </p>
          </Tip>
        )}
      </div>
    </div>
  );
}

/** Satu batang per minggu. Angkanya tertulis di atas batang. */
export function WeekBars({ data }: { data: { name: string; range: string; value: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const marks = ticks(Math.max(1, ...data.map((d) => d.value))),
    top = marks.at(-1)!;
  return (
    <div className="pt-4 pb-6 pl-7">
      <div className="relative h-36 xl:h-60">
        <Grid marks={marks} top={top} />
        <ul className="absolute inset-0 flex">
          {data.map((d, i) => (
            <li
              key={d.name}
              tabIndex={0}
              aria-label={`${d.range}: ${d.value} tugas selesai`}
              onPointerEnter={() => setAt(i)}
              onPointerLeave={() => setAt(null)}
              onFocus={() => setAt(i)}
              onBlur={() => setAt(null)}
              className="relative flex flex-1 items-end justify-center rounded-lg outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span
                className={`bar solid c-biru w-8 max-w-[62%] ${d.value ? "" : "bg-none shadow-none before:hidden"}`}
                style={{ height: `${(d.value / top) * 100}%` }}
              >
                <span
                  aria-hidden
                  className="absolute inset-x-0 -top-5 text-center text-xs font-semibold tabular-nums"
                >
                  {d.value}
                </span>
              </span>
              <span
                aria-hidden
                className={`absolute top-full mt-1.5 text-xs whitespace-nowrap text-muted-foreground ${i % 2 ? "max-sm:hidden" : ""}`}
              >
                {d.name}
              </span>
            </li>
          ))}
        </ul>
        {at !== null && (
          <Tip x={((at + 0.5) / data.length) * 100} y={100 - (data[at].value / top) * 100 - 12}>
            <p className="font-semibold">{data[at].range}</p>
            <p className="text-muted-foreground">{data[at].value} tugas selesai</p>
          </Tip>
        )}
      </div>
    </div>
  );
}

export interface Slice {
  id: string;
  label: string;
  value: number;
  color: string;
}
/** Cincin (`hole`) atau pie yang permukaannya membulat. Jumlahnya selalu tertulis di samping, jadi warna bukan satu-satunya petunjuk. */
export function Round({ slices, hole }: { slices: Slice[]; hole?: boolean }) {
  const [at, setAt] = useState<string | null>(null),
    gloss = useId();
  const total = slices.reduce((n, s) => n + s.value, 0),
    filled = slices.filter((s) => s.value > 0),
    gap = filled.length > 1 ? (hole ? 1.3 : 0.7) : 0;
  const r = hole ? 35 : 23,
    width = hole ? 20 : 46;
  let start = 0;
  const arcs = filled.map((s) => {
    const share = (s.value / total) * 100,
      from = start;
    start += share;
    const angle = ((from + share / 2) / 100) * 2 * Math.PI - Math.PI / 2;
    return {
      ...s,
      share,
      dash: { strokeDasharray: `${Math.max(0.8, share - gap)} 200`, strokeDashoffset: -from - gap / 2 },
      x: Math.cos(angle),
      y: Math.sin(angle),
    };
  });
  // Potongan terakhir mengambil sisanya, supaya jumlah persennya selalu 100.
  const percent = arcs.map((s) => Math.round(s.share));
  if (percent.length) percent[percent.length - 1] = 100 - percent.slice(0, -1).reduce((n, p) => n + p, 0);
  const shown = slices.find((s) => s.id === at) ?? slices[0],
    shape = {
      cx: 50,
      cy: 50,
      r,
      pathLength: 100,
      fill: "none",
      strokeWidth: width,
      transform: "rotate(-90 50 50)",
    };
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
      <div className="relative mx-auto w-44 shrink-0">
        <svg
          viewBox="0 0 100 100"
          aria-hidden
          className="block w-full overflow-visible drop-shadow-[0_2px_4px_#14151826]"
        >
          <defs>
            {/* Tepi yang menggelap membuat permukaannya tampak membulat, sedangkan bentuknya tetap lingkaran penuh. */}
            <radialGradient
              id={`${gloss}-tepi`}
              gradientUnits="userSpaceOnUse"
              cx="50"
              cy="50"
              r={r + width / 2}
            >
              {(hole
                ? [
                    [0.55, 0.16],
                    [0.64, 0],
                    [0.9, 0],
                    [1, 0.18],
                  ]
                : [
                    [0, 0],
                    [0.86, 0],
                    [1, 0.2],
                  ]
              ).map(([at, dark]) => (
                <stop key={at} offset={at} stopColor="#0b1140" stopOpacity={dark} />
              ))}
            </radialGradient>
            <linearGradient
              id={gloss}
              gradientUnits="userSpaceOnUse"
              x1="38"
              y1="2"
              x2="58"
              y2="72"
              gradientTransform="rotate(90 50 50)"
            >
              <stop offset="0" stopColor="#fff" stopOpacity="0.48" />
              <stop offset="0.55" stopColor="#fff" stopOpacity="0.06" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {arcs.map((s) => (
            <circle
              key={s.id}
              {...shape}
              {...s.dash}
              stroke="var(--c)"
              onPointerEnter={() => setAt(s.id)}
              onPointerLeave={() => setAt(null)}
              className={`${s.color} transition-opacity ${at && at !== s.id ? "opacity-55" : ""}`}
            />
          ))}
          {arcs.map((s) => (
            <g key={s.id} className="pointer-events-none">
              <circle {...shape} {...s.dash} stroke={`url(#${gloss}-tepi)`} />
              <circle {...shape} {...s.dash} stroke={`url(#${gloss})`} className="dark:opacity-60" />
            </g>
          ))}
          {!hole &&
            arcs.map(
              (s, i) =>
                s.share >= 9 && (
                  <text
                    key={s.id}
                    x={50 + s.x * (filled.length > 1 ? 31 : 0)}
                    y={50 + s.y * (filled.length > 1 ? 31 : 0)}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="pointer-events-none fill-white text-[9px] font-bold"
                  >
                    {percent[i]}%
                  </text>
                ),
            )}
        </svg>
        {hole && (
          <p
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 flex aspect-square flex-col items-center justify-center"
          >
            <span className="text-2xl font-semibold tracking-tight tabular-nums">
              {Math.round((shown.value / total) * 100)}%
            </span>
            <span className="max-w-20 text-center text-xs leading-tight text-muted-foreground">
              {shown.label}
            </span>
          </p>
        )}
      </div>
      <ul className="min-w-40 flex-1">
        {slices.map((s) => (
          <li
            key={s.id}
            onPointerEnter={() => setAt(s.value ? s.id : null)}
            onPointerLeave={() => setAt(null)}
            className="flex min-h-9 items-center gap-2.5 rounded-lg px-2 text-[0.9375rem] hover:bg-muted"
          >
            <Dot color={s.color} />
            <span className="flex-1">{s.label}</span>
            <span className="font-semibold tabular-nums">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
export const Dot = ({ color }: { color: string }) => (
  <span aria-hidden className={`chart-ball solid ${color} size-3.5 shrink-0`} />
);

/** Beberapa garis persen dari waktu ke waktu. Ujungnya memakai ikon supaya garisnya dikenali tanpa melihat warna. */
export function Lines({
  labels,
  series,
}: {
  labels: string[];
  series: { id: string; name: string; icon: ReactNode; color: string; values: number[] }[];
}) {
  const [at, setAt] = useState<number | null>(null),
    last = labels.length - 1,
    x = (i: number) => (i / Math.max(1, last)) * 100;
  // Ikon yang berdekatan digeser sedikit supaya tidak bertumpuk.
  const ends = series.map((s) => ({ ...s, y: 100 - s.values[last] })).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => {
    if (i) e.y = Math.max(e.y, ends[i - 1].y + 15);
  });
  return (
    <div className="pt-3 pr-9 pb-6 pl-8">
      <div
        className="relative h-48 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        tabIndex={0}
        role="img"
        aria-label={`${series.map((s) => `${s.name} ${s.values[last]}%`).join(", ")}. Tekan panah untuk membaca tiap minggu.`}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setAt(Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) / r.width) * last))));
        }}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const s = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (s) {
            e.preventDefault();
            setAt(Math.max(0, Math.min(last, (at ?? (s > 0 ? -1 : last + 1)) + s)));
          }
        }}
      >
        <Grid marks={[0, 25, 50, 75, 100]} top={100} />
        {at !== null && (
          <span
            aria-hidden
            className="absolute inset-y-0 border-l border-muted-foreground"
            style={{ left: `${x(at)}%` }}
          />
        )}
        {series.map((s) => (
          <Line
            key={s.id}
            color={s.color}
            area={series.length === 1}
            points={s.values.map((v, i) => [x(i), 100 - v] as const)}
          />
        ))}
        {series.map((s) => (
          <span
            key={s.id}
            aria-hidden
            className={`chart-ball solid ${s.color} absolute size-4 -translate-1/2`}
            style={{ left: `${x(at ?? last)}%`, top: `${100 - s.values[at ?? last]}%` }}
          />
        ))}
        {ends.map((s) => (
          <span
            key={s.id}
            aria-hidden
            className="absolute left-full ml-3 -translate-y-1/2 text-lg"
            style={{ top: `${s.y}%` }}
          >
            {s.icon}
          </span>
        ))}
        {at !== null && (
          <Tip x={x(at)} y={Math.min(...series.map((s) => 100 - s.values[at])) - 4}>
            <p className="font-semibold">{labels[at]}</p>
            {series.map((s) => (
              <p key={s.id} className="text-muted-foreground">
                {s.name}: {s.values[at]}%
              </p>
            ))}
          </Tip>
        )}
        {labels.map((l, i) => (
          <span
            key={l}
            aria-hidden
            className={`absolute top-full mt-1.5 -translate-x-1/2 text-xs whitespace-nowrap text-muted-foreground ${i % 2 !== last % 2 ? "max-sm:hidden" : ""}`}
            style={{ left: `${x(i)}%` }}
          >
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}
