import { activeSprint, nameOf, workOf } from "@/shared";
import { Download } from "lucide-react";
import { addDays, daysBetween, formatDate, timeAgo, today } from "@/lib/dates";
import { downloadTable } from "@/lib/export";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { Burndown, ChartCard, Dot, Key, Round, SprintBars } from "./Charts";
import { Page } from "./Page";
import { groupsOf, statusMeta, statusSlices } from "./tasks/meta";
import { Button } from "./ui/button";

const dayOf = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function ReportPage() {
  const { project, openTask, openResult } = useWorkspace();
  const tasks = workOf(project),
    now = today(),
    done = tasks.filter((t) => t.status === "selesai").length;
  const late = tasks.filter((t) => t.due && t.due < now && t.status !== "selesai"),
    blocked = tasks.filter((t) => t.blocked && t.status !== "selesai"),
    review = tasks.filter((t) => t.status === "review");
  const attention = [...new Set([...review, ...blocked, ...late])];
  const sprint = activeSprint(project);

  const inside = sprint ? tasks.filter((t) => t.sprintId === sprint.id) : [];
  const days = sprint
    ? Array.from({ length: Math.min(60, Math.max(2, daysBetween(sprint.start, sprint.end) + 1)) }, (_, i) =>
        addDays(sprint.start, i),
      )
    : [];
  const left = days.map((d) =>
    d > now
      ? null
      : inside.length - inside.filter((t) => t.status === "selesai" && dayOf(t.doneAt ?? 0) <= d).length,
  );
  const remaining = inside.filter((t) => t.status !== "selesai").length;
  const ideal = sprint
    ? inside.length *
      (1 - Math.max(0, Math.min(1, daysBetween(sprint.start, now) / Math.max(1, days.length - 1))))
    : 0;
  const pace =
    remaining <= Math.ceil(ideal)
      ? "Sesuai rencana"
      : `${remaining - Math.round(ideal)} tugas lebih lambat dari rencana`;

  const sprints = [
    ...project.sprints
      .filter((s) => s.state === "selesai")
      .slice(-5)
      .map((s) => ({ name: s.name, planned: s.committed, done: s.completed })),
    ...(sprint
      ? [{ name: `${sprint.name} (kini)`, planned: inside.length, done: inside.length - remaining }]
      : []),
  ];
  const closed = sprints.slice(0, sprint ? -1 : undefined),
    average = closed.length ? Math.round(closed.reduce((n, s) => n + s.done, 0) / closed.length) : 0;
  const people = [...project.members, ...project.agents]
    .map((a) => ({
      ...a,
      open: tasks.filter((t) => t.owner === a.id && t.status !== "selesai").length,
      done: tasks.filter((t) => t.owner === a.id && t.status === "selesai").length,
    }))
    .filter((a) => a.open + a.done > 0)
    .sort((a, b) => b.open - a.open);
  const most = Math.max(1, ...people.map((p) => p.open));
  const groups = groupsOf(project)
    .map((g) => {
      const t = tasks.filter((x) => x.epicId === g.id);
      return {
        id: g.id,
        name: g.title,
        hue: g.hue,
        total: t.length,
        done: t.filter((x) => x.status === "selesai").length,
      };
    })
    .filter((g) => g.total > 0);
  const isAgent = (id: string) => project.agents.some((a) => a.id === id),
    finished = tasks.filter((t) => t.status === "selesai");
  const makers = [
      {
        id: "orang",
        label: "Anggota tim",
        color: "c-biru",
        value: finished.filter((t) => t.owner && !isAgent(t.owner)).length,
      },
      {
        id: "agent",
        label: "Agent",
        color: "c-pink",
        value: finished.filter((t) => isAgent(t.owner)).length,
      },
    ],
    made = makers[0].value + makers[1].value;
  const slices = statusSlices(tasks);
  const stats: [string, string, string][] = [
    ["Selesai", `${done} dari ${tasks.length}`, ""],
    ["Perlu diperiksa", String(review.length), "draf"],
    ["Tertahan", String(blocked.length), "tugas"],
    ["Lewat tenggat", String(late.length), "tugas"],
  ];

  return (
    <Page
      wide
      title="Laporan"
      note={project.goal || "Perkembangan project sejauh ini."}
      actions={
        <Button variant="outline" onClick={() => downloadTable(project, tasks)}>
          <Download /> Unduh data
        </Button>
      }
    >
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, value, unit]) => (
          <div key={label} className="tile px-4 py-3.5">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-[1.75rem] leading-tight font-semibold tracking-tight">
              {value}{" "}
              <span className="text-sm font-normal tracking-normal text-muted-foreground">{unit}</span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {tasks.length > 0 && (
          <ChartCard
            title="Keadaan tugas"
            note={`${tasks.length} tugas di project ini.`}
            head={["Keadaan", "Tugas"]}
            rows={slices.map((s) => [statusMeta[s.id].label, s.value])}
          >
            <Round hole slices={slices} />
          </ChartCard>
        )}
        {made > 0 && (
          <ChartCard
            title="Siapa yang menyelesaikan"
            note={`Agent menyelesaikan ${makers[1].value} dari ${made} tugas.`}
            head={["Pelaksana", "Tugas selesai"]}
            rows={makers.map((m) => [m.label, m.value])}
          >
            <Round slices={makers} />
          </ChartCard>
        )}
        {sprint && inside.length > 0 && (
          <ChartCard
            title={`Sisa tugas ${sprint.name}`}
            note={`${pace}. Sprint berakhir ${formatDate(sprint.end)}.`}
            head={["Hari", "Tersisa"]}
            rows={days.flatMap((d, i) => (left[i] === null ? [] : [[formatDate(d), left[i]!]]))}
            legend={
              <>
                <span className="inline-flex items-center gap-2">
                  <Dot color="c-biru" />
                  Tersisa
                </span>
                <Key className="w-4 border-t-[1.5px] border-dashed border-muted-foreground">Rencana</Key>
              </>
            }
          >
            <Burndown days={days.map((d) => formatDate(d))} left={left} total={inside.length} />
          </ChartCard>
        )}
        {sprints.length > 0 && (
          <ChartCard
            title="Hasil tiap sprint"
            note={
              closed.length
                ? `Rata-rata ${average} tugas selesai per sprint.`
                : "Perbandingan muncul setelah sprint pertama selesai."
            }
            head={["Sprint", "Direncanakan", "Selesai"]}
            rows={sprints.map((s) => [s.name, s.planned, s.done])}
            legend={
              <>
                <span className="inline-flex items-center gap-2">
                  <Dot color="c-abu" />
                  Direncanakan
                </span>
                <span className="inline-flex items-center gap-2">
                  <Dot color="c-biru" />
                  Selesai
                </span>
              </>
            }
          >
            <SprintBars data={sprints} />
          </ChartCard>
        )}
        {people.length > 0 && (
          <ChartCard
            title="Beban kerja"
            note={
              !people[0].open
                ? "Semua tugas sudah selesai."
                : people[1] && people[1].open === people[0].open
                  ? "Jumlah tugas yang belum selesai per orang."
                  : `${people[0].name} memegang tugas terbanyak yang belum selesai.`
            }
            head={["Nama", "Belum selesai", "Selesai"]}
            rows={people.map((p) => [p.name, p.open, p.done])}
          >
            <ul className="space-y-3">
              {people.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center gap-3 text-sm"
                  title={`${p.name}: ${p.open} belum selesai, ${p.done} selesai`}
                >
                  <ActorAvatar project={project} id={p.id} />
                  <span className="w-20 shrink-0 truncate font-medium">{p.name}</span>
                  <span className="flex flex-1 items-center gap-2">
                    {p.open > 0 && (
                      <span
                        aria-hidden
                        className="bar bar-x solid c-biru h-4"
                        style={{ width: `${(p.open / most) * 85}%` }}
                      />
                    )}
                    <span className="tabular-nums">{p.open}</span>
                  </span>
                </li>
              ))}
            </ul>
          </ChartCard>
        )}
        {groups.length > 0 && (
          <ChartCard
            title="Kemajuan tiap kelompok"
            note="Bagian tugas yang sudah selesai."
            head={["Kelompok", "Selesai", "Semua"]}
            rows={groups.map((g) => [g.name, g.done, g.total])}
          >
            <ul className="space-y-3.5">
              {groups.map((g) => (
                <li key={g.id} className={`hue-${g.hue ?? "abu"} text-sm`}>
                  <p className="mb-1.5 flex justify-between gap-3">
                    <span className="font-medium">{g.name}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {g.done} dari {g.total}
                    </span>
                  </p>
                  <div aria-hidden className="h-3.5 rounded-full bg-muted">
                    {g.done > 0 && (
                      <div
                        className="bar bar-x solid c-hue h-full"
                        style={{ width: `${(g.done / g.total) * 100}%` }}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </ChartCard>
        )}
      </div>

      <div className="mt-8 grid gap-x-6 gap-y-8 lg:grid-cols-2">
        <section aria-labelledby="perhatian">
          <h2 id="perhatian" className="mb-3 font-semibold">
            Perlu perhatian
          </h2>
          {attention.length ? (
            <ul className="tile divide-y overflow-hidden">
              {attention.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => (t.status === "review" ? openResult(t.id) : openTask(t.id))}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                  >
                    <ActorAvatar project={project} id={t.owner} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{t.title}</span>
                      <span
                        className={`block text-sm ${t.status === "review" ? "text-muted-foreground" : "text-destructive"}`}
                      >
                        {t.status === "review"
                          ? "Menunggu keputusan Ketua"
                          : t.blocked || `Lewat tenggat ${formatDate(t.due)}`}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">Tidak ada yang tertahan atau terlambat.</p>
          )}
        </section>
        <section aria-labelledby="kegiatan">
          <h2 id="kegiatan" className="mb-3 font-semibold">
            Kegiatan tim
          </h2>
          <ol className="space-y-3">
            {project.activity.slice(0, 10).map((a) => (
              <li key={a.id} className="flex gap-2.5 text-sm">
                <ActorAvatar project={project} id={a.actor} />
                <p className="min-w-0 flex-1 break-words">
                  <span className="font-medium">{nameOf(project, a.actor)}</span> {a.text}
                </p>
                <span className="shrink-0 text-muted-foreground">{timeAgo(a.at)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </Page>
  );
}
