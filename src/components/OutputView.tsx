import { type Content, currentContent, draftKey, isActive, nameOf, type Output, type Unit } from "@/shared";
import { diffWords } from "diff";
import { ChevronLeft, ChevronRight, Ellipsis, Pencil, Sparkle, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { ideasFor } from "@/state/ideas";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { FormDialog } from "./FormDialog";
import { Face } from "./landing/Face";
import { Empty, Page } from "./Page";
import { PdfButton, PrintSheet } from "./PrintSheet";
import { Slide, themeOf } from "./Slide";
import { DocBody, partNames } from "./DocBody";
import { DocBones, SlideBones } from "./Skeletons";
import { linked } from "./Prose";
import { SelectAsk } from "./SelectAsk";
import { SheetDownload, SheetView } from "./SheetView";
import { WebView } from "./WebView";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Input } from "./ui/input";

/** Objek baru tiap kali dibuka, supaya bagian yang sama bisa dituju lagi. */
export interface Focus {
  unitId: string;
}

const Text = ({ children }: { children: string }) => (
  <Markdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]} components={linked}>
    {children}
  </Markdown>
);
const quickActions = [
  {
    id: "singkat",
    label: "Persingkat",
    prompt: (name: string) => `Persingkat bagian ${name} tanpa menghilangkan fakta penting`,
  },
  {
    id: "rinci",
    label: "Tambah rincian",
    prompt: (name: string) => `Tambah rincian bagian ${name} berdasarkan bahan yang ada`,
  },
  {
    id: "jelas",
    label: "Perjelas bahasanya",
    prompt: (name: string) => `Perjelas bahasa bagian ${name} supaya mudah dipahami pembaca baru`,
  },
] as const;

export function DraftBar({
  unit,
  outputId,
  comparing,
  onToggle,
}: {
  unit: Unit;
  outputId: string;
  comparing: boolean;
  onToggle: () => void;
}) {
  const { project, me, send } = useWorkspace();
  const draft = unit.draft!;
  const review = async (type: "draft.approve" | "draft.reject") => {
    if (await send({ type, outputId, unitId: unit.id, draftId: draftKey(draft) }))
      toast.success(`${draft.content.heading} ${type === "draft.approve" ? "disetujui" : "ditolak"}`);
  };
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ai-ink">
      <p className="mr-auto">
        <span className="font-semibold">Draf {nameOf(project, draft.agentId)}</span> · diminta{" "}
        {nameOf(project, draft.requestedBy)}
        {draft.sources.length > 0 && ` · dari ${draft.sources.join(", ")}`}
      </p>
      <div className="flex flex-wrap items-center gap-1.5 text-foreground">
        {unit.official && (
          <Button variant="outline" size="sm" aria-pressed={comparing} onClick={onToggle}>
            {comparing ? "Tutup perbandingan" : "Bandingkan"}
          </Button>
        )}
        {me.role === "Ketua" ? (
          <>
            <Button variant="outline" size="sm" onClick={() => void review("draft.reject")}>
              Tolak
            </Button>
            <Button size="sm" onClick={() => void review("draft.approve")}>
              Setujui
            </Button>
          </>
        ) : (
          <span className="font-medium">Menunggu Ketua</span>
        )}
      </div>
    </div>
  );
}

export function UnitMenu({ unit, outputId }: { unit: Unit; outputId: string }) {
  const { me, send, agent } = useWorkspace();
  const { heading } = currentContent(unit),
    about = { outputId, unitId: unit.id };
  const canRestore = !unit.draft && unit.history.length > 0 && me.role === "Ketua";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 text-muted-foreground"
          aria-label={`Ubah ${heading}`}
        >
          <Sparkle /> Ubah
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60" onCloseAutoFocus={(e) => e.preventDefault()}>
        <DropdownMenuLabel>Minta agent</DropdownMenuLabel>
        {quickActions.map((a) => (
          <DropdownMenuItem key={a.id} onSelect={() => void agent.ask(a.prompt(heading), { about })}>
            {a.label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem onSelect={() => agent.open("", { about })}>Permintaan lain…</DropdownMenuItem>
        {canRestore && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void send({ type: "unit.restore", outputId, unitId: unit.id })}>
              Kembalikan versi sebelumnya
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Menandai kata yang ditambah dan dihapus. Tabel ditampilkan berdampingan karena beda per kata sulit dibaca. */
function Comparison({ before, after }: { before: Content; after: Content }) {
  const plain = (c: Content) => c.body.replace(/\*\*/g, "");
  if (/^\|/m.test(before.body + "\n" + after.body))
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          ["Versi resmi", before],
          ["Draf", after],
        ].map(([label, c]) => (
          <div key={label as string} className="min-w-0">
            <p className="mb-1 text-sm font-medium text-muted-foreground">{label as string}</p>
            <div className="prose text-sm">
              <Text>{(c as Content).body}</Text>
            </div>
          </div>
        ))}
      </div>
    );
  return (
    <p className="whitespace-pre-line">
      {diffWords(plain(before), plain(after)).map((part, i) =>
        part.added ? (
          <ins key={i} className="rounded-xs bg-tag-green text-tag-green-ink no-underline">
            {part.value}
          </ins>
        ) : part.removed ? (
          <del key={i} className="rounded-xs bg-tag-red text-tag-red-ink">
            {part.value}
          </del>
        ) : (
          <span key={i}>{part.value}</span>
        ),
      )}
    </p>
  );
}

export function DocUnit({ unit, outputId, tools = true }: { unit: Unit; outputId: string; tools?: boolean }) {
  const [compare, setCompare] = useState(false);
  const comparing = compare && !!unit.draft && !!unit.official;
  const content = currentContent(unit);
  const { project } = useWorkspace();
  const run = project.runs.find((r) => r.outputId === outputId && r.unitId === unit.id && isActive(r));
  return (
    <section
      id={`unit-${unit.id}`}
      data-unit={tools && !comparing ? unit.id : undefined}
      aria-label={content.heading}
      className={`-mx-4 scroll-mt-4 rounded-xl border px-4 py-3 transition-colors duration-500 ${unit.draft ? "border-ai-ink/30" : "border-transparent"}`}
    >
      {unit.draft && (
        <div className="-mx-4 -mt-3 rounded-t-[11px] border-b border-ai-ink/15 bg-ai px-4 py-2.5">
          <DraftBar
            unit={unit}
            outputId={outputId}
            comparing={comparing}
            onToggle={() => setCompare(!compare)}
          />
        </div>
      )}
      <div className={`mb-1 flex items-center justify-between gap-2 ${unit.draft ? "mt-3" : ""}`}>
        {partNames[content.layout!] ? (
          <h2 className="text-sm font-medium text-muted-foreground">{partNames[content.layout!]}</h2>
        ) : (
          <h2 className="text-xl font-semibold tracking-[-0.018em]">{content.heading}</h2>
        )}
        {tools &&
          (run ? (
            <p role="status" className="shimmer text-[0.8125rem] leading-8 font-medium">
              {nameOf(project, run.agentId)} sedang mengubah
            </p>
          ) : (
            <UnitMenu unit={unit} outputId={outputId} />
          ))}
      </div>
      {comparing ? (
        <Comparison before={unit.official!} after={content} />
      ) : (
        <div className={`transition-opacity duration-500 ${run && tools ? "opacity-50" : ""}`}>
          <DocBody content={content} />
        </div>
      )}
    </section>
  );
}

function Slides({ output, focus }: { output: Output; focus: Focus | null }) {
  const [selected, setIndex] = useState(0);
  const [compare, setCompare] = useState(false);
  useEffect(() => {
    const i = output.units.findIndex((u) => u.id === focus?.unitId);
    if (i >= 0) setIndex(i);
  }, [focus]);
  const index = Math.min(selected, output.units.length - 1);
  useEffect(() => setCompare(false), [index]);
  const unit = output.units[index],
    theme = themeOf(output);
  const comparing = compare && !!unit.draft && !!unit.official;
  return (
    <div className={comparing ? "" : "mx-auto max-w-[max(18rem,calc((100dvh-25rem)*16/9))]"}>
      <div className={unit.draft ? "-mx-3 rounded-xl border border-ai-ink/30 bg-ai p-3" : ""}>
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
        <div className={comparing ? "grid gap-3 sm:grid-cols-2" : ""}>
          {comparing && (
            <figure>
              <div className="overflow-hidden rounded-md border">
                <Slide content={unit.official!} theme={theme} no={index + 1} />
              </div>
              <figcaption className="mt-1 text-sm">Versi resmi</figcaption>
            </figure>
          )}
          <figure data-unit={comparing ? undefined : unit.id}>
            <div className="overflow-hidden rounded-md border">
              <Slide content={currentContent(unit)} theme={theme} no={index + 1} />
            </div>
            {comparing && <figcaption className="mt-1 text-sm">Draf</figcaption>}
          </figure>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Button
            variant="outline"
            size="icon"
            aria-label="Slide sebelumnya"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Slide berikutnya"
            disabled={index === output.units.length - 1}
            onClick={() => setIndex(index + 1)}
          >
            <ChevronRight />
          </Button>
          {index + 1} dari {output.units.length}
        </div>
        <UnitMenu unit={unit} outputId={output.id} />
      </div>
      <ol aria-label="Daftar slide" className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-5">
        {output.units.map((u, i) => (
          <li key={u.id}>
            <button
              type="button"
              aria-current={i === index}
              aria-label={`Slide ${i + 1}: ${currentContent(u).heading}${u.draft ? ", ada draf" : ""}`}
              onClick={() => setIndex(i)}
              className={`block w-full overflow-hidden rounded-md border text-left ring-offset-2 ring-offset-background outline-none focus-visible:ring-3 focus-visible:ring-ring ${i === index ? "ring-2 ring-foreground" : u.draft ? "ring-2 ring-ai-ink/50" : ""}`}
            >
              <span aria-hidden className="pointer-events-none block">
                <Slide content={currentContent(u)} theme={theme} no={i + 1} />
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function EmptyOutput({ output }: { output: Output }) {
  const { project, agent } = useWorkspace(),
    about = { outputId: output.id };
  const run = project.runs.find((r) => r.outputId === output.id && isActive(r));
  if (run)
    return (
      <div>
        <div role="status" className="mb-10 flex items-center gap-3 rounded-xl bg-ai p-4 text-sm">
          <ActorAvatar project={project} id={run.agentId} />
          <div className="min-w-0">
            <p className="font-medium">{nameOf(project, run.agentId)} sedang menyusun draf pertama</p>
            <p className="shimmer w-fit max-w-full truncate">
              {run.steps.at(-1) ??
                (output.type === "web"
                  ? "Biasanya selesai dalam satu sampai tiga menit"
                  : "Biasanya selesai dalam setengah menit")}
            </p>
          </div>
        </div>
        <div aria-hidden>{output.type === "doc" ? <DocBones /> : <SlideBones />}</div>
      </div>
    );
  return (
    <Empty
      face={<Face role="penulis" className="mb-2 size-24" />}
      title="Masih kosong"
      text="Ceritakan isinya ke agent. Draf pertamanya ditulis dari Catatan tim."
    >
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => agent.open("", { about })}>Minta agent menulis</Button>
        {ideasFor(project, output).map((idea) => (
          <Button key={idea} variant="outline" onClick={() => void agent.ask(idea, { about })}>
            {idea}
          </Button>
        ))}
      </div>
    </Empty>
  );
}

function OutputMenu({ output, onGone }: { output: Output; onGone: () => void }) {
  const { me, send } = useWorkspace(),
    [dialog, setDialog] = useState("");
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label={`Atur ${output.name}`}>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onSelect={() => setDialog("nama")}>
            <Pencil /> Ganti nama
          </DropdownMenuItem>
          {me.role === "Ketua" && (
            <DropdownMenuItem variant="destructive" onSelect={() => setDialog("hapus")}>
              <Trash2 /> Hapus dokumen
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <FormDialog
        open={dialog === "nama"}
        onOpenChange={(open) => {
          if (!open) setDialog("");
        }}
        title="Ganti nama dokumen"
        description="Nama baru langsung terlihat oleh seluruh tim."
        submitLabel="Simpan"
        onSubmit={(v) => send({ type: "output.update", outputId: output.id, name: v.name })}
        fields={[
          {
            name: "name",
            label: "Nama",
            validate: (v) => (v ? undefined : "Beri nama dokumen ini."),
            render: (p) => <Input {...p} defaultValue={output.name} maxLength={60} autoComplete="off" />,
          },
        ]}
      />
      <FormDialog
        open={dialog === "hapus"}
        onOpenChange={(open) => {
          if (!open) setDialog("");
        }}
        title={`Hapus ${output.name}?`}
        description="Isi, draf, dan versi lamanya hilang untuk seluruh tim. Ini tidak bisa dibatalkan."
        red
        submitLabel="Hapus"
        fields={[]}
        onSubmit={async () => {
          const ok = await send({ type: "output.delete", outputId: output.id });
          if (ok) onGone();
          return ok;
        }}
      />
    </>
  );
}

export function OutputView({
  output,
  focus,
  onView,
}: {
  output: Output;
  focus: Focus | null;
  onView: (id: string) => void;
}) {
  const { project, me, send } = useWorkspace();
  const drafts = output.units.filter((u) => u.draft);
  const leader = project.members.find((m) => m.role === "Ketua")!;
  const show = (id: string) => document.getElementById(`unit-${id}`)?.scrollIntoView({ block: "start" });
  useEffect(() => {
    if (focus) show(focus.unitId);
  }, [focus]);
  const names = [...new Set(project.context.map((c) => c.name))],
    isDoc = output.type === "doc",
    printable = output.type !== "web" && output.units.length > 0;
  const approveAll = async () => {
    for (const u of drafts)
      if (
        !(await send({
          type: "draft.approve",
          outputId: output.id,
          unitId: u.id,
          draftId: draftKey(u.draft!),
        }))
      )
        return;
    toast.success(`${drafts.length} draf disetujui`);
  };
  return (
    <Page
      title={output.name}
      actions={
        <div className="flex gap-2">
          {me.role === "Ketua" && drafts.length > 1 && (
            <Button onClick={() => void approveAll()}>Setujui semua draf</Button>
          )}
          {output.type === "sheet" && printable ? (
            <SheetDownload output={output} />
          ) : (
            printable && <PdfButton />
          )}
          <OutputMenu output={output} onGone={() => onView("dokumen")} />
        </div>
      }
      wide={!isDoc}
      properties={[
        [
          "Status",
          output.units.length === 0 ? (
            "Belum ada isi"
          ) : drafts.length ? (
            <>
              <span className="font-medium text-ai-ink">{drafts.length} draf perlu diperiksa</span>
              {isDoc && (
                <Button variant="link" size="sm" onClick={() => show(drafts[0].id)}>
                  Lihat draf
                </Button>
              )}
            </>
          ) : (
            "Semua disetujui"
          ),
        ],
        [
          "Penyetuju",
          <>
            <ActorAvatar project={project} id={leader.id} /> {leader.name}
          </>,
        ],
        [
          "Bahan",
          names.slice(0, 4).join(", ") + (names.length > 4 ? `, dan ${names.length - 4} lainnya` : "") ||
            "Belum ada catatan tim",
        ],
      ]}
    >
      {printable && <PrintSheet output={output} />}
      {output.units.length === 0 ? (
        <EmptyOutput output={output} />
      ) : output.type === "web" ? (
        <WebView output={output} />
      ) : (
        <SelectAsk outputId={output.id}>
          {output.type === "sheet" ? (
            <SheetView output={output} focus={focus} />
          ) : isDoc ? (
            <div className="space-y-3">
              {output.units.map((u) => (
                <DocUnit key={u.id} unit={u} outputId={output.id} />
              ))}
            </div>
          ) : (
            <Slides output={output} focus={focus} />
          )}
        </SelectAsk>
      )}
    </Page>
  );
}
