import { Emblem } from "../Emblem";
import { type Project, taskStatuses, type TaskStatus, workOf } from "@/shared";
import { addDays, formatDate, today } from "@/lib/dates";
import { ChartCard, Dot, Lines, Round, WeekBars } from "../Charts";
import { statusMeta, statusSlices } from "../tasks/meta";

const order = [...taskStatuses].reverse(),
  WEEKS = 6,
  lineColors = ["c-biru", "c-kuning", "c-pink"];

/** Ringkasan semua project aktif di organisasi yang diikuti pengguna. */
export function OrgCharts({ projects }: { projects: Project[] }) {
  const work = projects.flatMap(workOf);
  if (!work.length) return null;
  const counts = Object.fromEntries(
    taskStatuses.map((s) => [s, work.filter((t) => t.status === s).length]),
  ) as Record<TaskStatus, number>;
  const stuck = work.filter((t) => t.blocked && t.status !== "selesai").length,
    now = today();
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const end = addDays(now, -7 * (WEEKS - 1 - i));
    return {
      name: formatDate(addDays(end, -6)),
      until: formatDate(end),
      range: `${formatDate(addDays(end, -6))} sampai ${formatDate(end)}`,
      from: new Date(`${addDays(end, -6)}T00:00`).getTime(),
      to: new Date(`${addDays(end, 1)}T00:00`).getTime(),
    };
  }).map((w) => ({
    ...w,
    value: work.filter((t) => t.status === "selesai" && t.doneAt && t.doneAt >= w.from && t.doneAt < w.to)
      .length,
  }));
  const [before, latest] = weeks.slice(-2).map((w) => w.value),
    change = latest - before;
  const lines = [...projects]
    .filter((p) => workOf(p).length)
    .sort((a, b) => (b.activity[0]?.at ?? 0) - (a.activity[0]?.at ?? 0))
    .slice(0, lineColors.length)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p, i) => {
      const all = workOf(p);
      return {
        id: p.id,
        name: p.name,
        icon: <Emblem of={p} />,
        color: lineColors[i],
        values: weeks.map((w) =>
          Math.round(
            (all.filter((t) => t.status === "selesai" && (t.doneAt ?? 0) < w.to).length / all.length) * 100,
          ),
        ),
      };
    });
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <ChartCard
        title="Keadaan tugas"
        note={`${work.length} tugas di ${projects.length} project${stuck ? `, ${stuck} tertahan` : ""}.`}
        head={["Keadaan", "Tugas"]}
        rows={order.map((s) => [statusMeta[s].label, counts[s]])}
      >
        <Round hole slices={statusSlices(work)} />
      </ChartCard>
      <ChartCard
        title="Selesai tiap minggu"
        note={`${latest} tugas dalam 7 hari terakhir, ${change ? `${Math.abs(change)} ${change > 0 ? "lebih banyak" : "lebih sedikit"} dari` : "sama dengan"} minggu sebelumnya.`}
        head={["Minggu", "Selesai"]}
        rows={weeks.map((w) => [w.range, w.value])}
      >
        <WeekBars data={weeks} />
      </ChartCard>
      {lines.length > 0 && (
        <div className="grid xl:col-span-2">
          <ChartCard
            title="Kemajuan project"
            note={`Bagian tugas yang sudah selesai, dalam persen${projects.length > lines.length ? ". Menampilkan tiga project yang terakhir dikerjakan" : ""}.`}
            head={["Sampai", ...lines.map((l) => l.name)]}
            rows={weeks.map((w, i) => [w.until, ...lines.map((l) => `${l.values[i]}%`)])}
            legend={lines.map((l) => (
              <span key={l.id} className="inline-flex items-center gap-2">
                <Dot color={l.color} />
                {l.icon} {l.name}
              </span>
            ))}
          >
            <Lines labels={weeks.map((w) => w.until)} series={lines} />
          </ChartCard>
        </div>
      )}
    </div>
  );
}
