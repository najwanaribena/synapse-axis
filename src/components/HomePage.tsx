import { ProjectCover } from "./Emblem";
import { activeSprint, isActive, nameOf } from "@/shared";
import { ArrowRight, Check } from "lucide-react";
import { daysBetween, formatDate, timeAgo, today } from "@/lib/dates";
import { ideasFor } from "@/state/ideas";
import { waitingFor } from "@/state/waiting";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { AgentComposer } from "./agent/AgentComposer";
import { Face } from "./landing/Face";
import { Button } from "./ui/button";
import { Progress } from "./ui/progress";

const greeting = () => {
  const h = new Date().getHours();
  return h < 4 || h >= 18
    ? "Selamat malam"
    : h < 11
      ? "Selamat pagi"
      : h < 15
        ? "Selamat siang"
        : "Selamat sore";
};

/** Project yang masih kosong mendapat tiga langkah, dihitung dari isinya yang sebenarnya. */
function FirstSteps({ onView }: { onView: (id: string) => void }) {
  const { project } = useWorkspace();
  const steps = [
      {
        title: "Tulis catatan tim",
        text: "Brief atau hasil rapat, supaya agent tidak menebak.",
        done: project.context.length > 0,
        view: "catatan",
      },
      {
        title: "Buat dokumen pertama",
        text: "Ceritakan isinya, lalu agent menulis drafnya.",
        done: project.outputs.some((o) => o.units.length > 0),
        view: "dokumen",
      },
      {
        title: "Bagi tugas",
        text: "Tentukan siapa mengerjakan apa.",
        done: project.tasks.some((t) => !t.outputId),
        view: "tugas",
      },
    ],
    next = steps.findIndex((s) => !s.done);
  if (next < 0) return null;
  return (
    <section aria-labelledby="mulai" className="mt-8">
      <h2 id="mulai" className="mb-3 font-semibold">
        Mulai dari sini
      </h2>
      <ol className="grid gap-3 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              onClick={() => onView(s.view)}
              aria-current={i === next ? "step" : undefined}
              className="tile tile-open flex size-full flex-col p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span
                className={`mb-3 grid size-7 place-items-center rounded-full text-sm font-semibold ${s.done ? "bg-tag-green text-tag-green-ink" : i === next ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
              >
                {s.done ? <Check aria-label="Selesai" className="size-4" /> : i + 1}
              </span>
              <span className="font-medium">{s.title}</span>
              <span className="mt-0.5 text-sm text-muted-foreground">{s.text}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function HomePage({ onView }: { onView: (id: string) => void }) {
  const { project, me, openResult, openTask, agent } = useWorkspace();
  const now = today(),
    sprint = activeSprint(project),
    waiting = waitingFor(project, me.id);
  const stuck = project.tasks.filter((t) => t.blocked && t.status !== "selesai" && t.owner !== me.id);
  const inside = sprint ? project.tasks.filter((t) => t.sprintId === sprint.id) : [],
    done = inside.filter((t) => t.status === "selesai").length;
  const left = sprint ? daysBetween(now, sprint.end) : 0;
  const busy = project.runs.filter(isActive).length;
  // Tanpa sprint, kabar tim mengisi kolom kanan supaya tidak ada ruang kosong.
  const news = (
    <section aria-labelledby="kabar">
      <h2 id="kabar" className="mb-3 font-semibold">
        Kabar tim
      </h2>
      <ol className={sprint ? "tile grid gap-x-8 gap-y-4 p-4 sm:grid-cols-2 sm:p-5" : "space-y-3"}>
        {project.activity.slice(0, 6).map((a) => (
          <li key={a.id} className="flex gap-2.5 text-sm">
            <ActorAvatar project={project} id={a.actor} />
            <p className="min-w-0 flex-1 break-words">
              <span className="font-medium">{nameOf(project, a.actor)}</span> {a.text}{" "}
              <span className="whitespace-nowrap text-muted-foreground">{timeAgo(a.at)}</span>
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6 pb-16 sm:px-8 md:pt-8">
      <ProjectCover of={project} className="mb-4 rounded-[1.5rem] border" />
      <section
        aria-label="Minta bantuan agent"
        className="tint-blue relative isolate rounded-[1.5rem] border border-[color-mix(in_oklab,var(--tint),var(--dot)_18%)] px-4 pt-6 pb-4 shadow-[0_4px_0_color-mix(in_oklab,var(--tint),var(--dot)_24%)] sm:px-6 sm:pb-6"
      >
        <span
          aria-hidden
          className="tint-blue absolute inset-0 -z-1 overflow-hidden rounded-[1.5rem] before:absolute before:inset-0 before:bg-[var(--dot)] before:opacity-20 before:[mask:url(/dither/card.webp)_100%_0/720px_510px_no-repeat]"
        />
        <div className="flex items-end justify-between gap-4">
          <div className="pb-5">
            <h1 className="text-[1.75rem] leading-tight text-balance">
              {greeting()}, {me.name.split(" ")[0]}
            </h1>
            <p className="mt-1 text-pretty text-foreground/75">
              {waiting.length
                ? `Ada ${waiting.length} hal yang menunggu kamu.`
                : "Tidak ada yang menunggu kamu sekarang."}{" "}
              Tulis yang kamu butuhkan, agent yang mengerjakan.
            </p>
          </div>
          <Face
            role="umum"
            happy={busy > 0 || waiting.length === 0}
            className="-mt-3 -mb-3 size-24 max-sm:hidden sm:size-32"
          />
        </div>
        <AgentComposer large />
        <ul aria-label="Contoh permintaan" className="mt-3 flex flex-wrap gap-2">
          {ideasFor(project).map((idea) => (
            <li key={idea}>
              <Button variant="outline" size="sm" onClick={() => void agent.ask(idea)}>
                {idea}
              </Button>
            </li>
          ))}
        </ul>
      </section>
      <FirstSteps onView={onView} />

      <div className="mt-8 grid items-start gap-x-6 gap-y-8 lg:grid-cols-[3fr_2fr]">
        <section aria-labelledby="giliran">
          <h2 id="giliran" className="mb-3 font-semibold">
            Menunggu kamu
          </h2>
          {waiting.length ? (
            <ul className="tile divide-y overflow-hidden">
              {waiting.slice(0, 5).map((t) => {
                const late = t.due && t.due < now;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => (t.status === "review" ? openResult(t.id) : openTask(t.id))}
                      className="group flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                    >
                      <ActorAvatar project={project} id={t.owner} size="default" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{t.title}</span>
                        <span
                          className={`text-sm ${late ? "font-medium text-destructive" : "text-muted-foreground"}`}
                        >
                          {t.status === "review"
                            ? `${nameOf(project, t.owner)} meminta keputusanmu`
                            : late
                              ? `Lewat tenggat ${formatDate(t.due)}`
                              : t.due === now
                                ? "Tenggat hari ini"
                                : t.due
                                  ? `Tenggat ${formatDate(t.due)}`
                                  : "Tanpa tenggat"}
                        </span>
                      </span>
                      <ArrowRight
                        aria-hidden
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed px-4 py-6 text-center text-muted-foreground">
              Semua giliranmu sudah beres.
            </p>
          )}
          {waiting.length > 5 && (
            <Button variant="link" className="mt-2 px-1" onClick={() => onView("tugas")}>
              Lihat semua di Tugas
            </Button>
          )}
        </section>

        {sprint ? (
          <section aria-labelledby="sprint">
            <h2 id="sprint" className="mb-3 font-semibold">
              {sprint.name}
            </h2>
            <button
              type="button"
              onClick={() => onView("tugas")}
              className="tile tile-open block w-full p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-2xl font-semibold tracking-tight tabular-nums">
                  {done} dari {inside.length}
                </span>
                <span className="text-sm text-muted-foreground">
                  {left > 0 ? `${left} hari lagi` : left === 0 ? "Berakhir hari ini" : "Sudah lewat"}
                </span>
              </span>
              <span className="block text-sm text-muted-foreground">tugas selesai</span>
              <Progress
                value={(done / Math.max(1, inside.length)) * 100}
                aria-label={`${done} dari ${inside.length} tugas selesai`}
                className="mt-3 h-2.5"
              />
              {stuck.length > 0 && (
                <span className="mt-3 block border-t pt-3 text-sm text-destructive">
                  {stuck.length} tugas tertahan: {stuck[0].title}
                </span>
              )}
            </button>
          </section>
        ) : (
          news
        )}
      </div>
      {sprint && <div className="mt-8">{news}</div>}
    </div>
  );
}
