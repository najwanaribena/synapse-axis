import { type Content, contentKey, currentContent, draftKey, isActive, nameOf, type Output, type Unit } from "@/shared";
import { diffWords } from "diff";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Ellipsis, Pencil, Plus, Sparkle, Trash2, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { ideasFor } from "@/state/ideas";
import { useWorkspace } from "@/state/workspace";
import { useWriting, type Writing } from "@/state/writing";
import { ActorAvatar } from "./ActorAvatar";
import { FormDialog } from "./FormDialog";
import { Face } from "./landing/Face";
import { Empty, Page } from "./Page";
import { PdfButton, PrintSheet } from "./PrintSheet";
import { DocBones, SlideBones } from "./Skeletons";
import { UnitEditor, useSaveUnit } from "./UnitEditor";
import { linked } from "./Prose";
import { WebView } from "./WebView";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Input } from "./ui/input";

/** Objek baru tiap kali dibuka, supaya bagian yang sama bisa dituju lagi. */
export interface Focus { unitId: string }

const Text = ({ children }: { children: string }) => <Markdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]} components={linked}>{children}</Markdown>;
const quickActions = [
  { id: "singkat", label: "Persingkat", prompt: (name: string) => `Persingkat bagian ${name} tanpa menghilangkan fakta penting` },
  { id: "rinci", label: "Tambah rincian", prompt: (name: string) => `Tambah rincian bagian ${name} berdasarkan bahan yang ada` },
  { id: "jelas", label: "Perjelas bahasanya", prompt: (name: string) => `Perjelas bahasa bagian ${name} supaya mudah dipahami pembaca baru` },
] as const;

export function DraftBar({ unit, outputId, comparing, onToggle }: { unit: Unit; outputId: string; comparing: boolean; onToggle: () => void }) {
  const { project, me, send } = useWorkspace();
  const draft = unit.draft!;
  const review = async (type: "draft.approve" | "draft.reject") => { if (await send({ type, outputId, unitId: unit.id, draftId: draftKey(draft) })) toast.success(`${draft.content.heading} ${type === "draft.approve" ? "disetujui" : "ditolak"}`); };
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ai-ink">
      <p className="mr-auto"><span className="font-semibold">Draf {nameOf(project, draft.agentId)}</span>{draft.requestedBy !== draft.agentId && ` · diminta ${nameOf(project, draft.requestedBy)}`}{draft.editedBy && draft.editedBy !== draft.agentId && ` · diedit ${nameOf(project, draft.editedBy)}`}{draft.sources.length > 0 && ` · dari ${draft.sources.join(", ")}`}</p>
      <div className="flex flex-wrap items-center gap-1.5 text-foreground">
        {unit.official && <Button variant="outline" size="sm" aria-pressed={comparing} onClick={onToggle}>{comparing ? "Tutup perbandingan" : "Bandingkan"}</Button>}
        {me.role === "Ketua" ? (
          <><Button variant="outline" size="sm" onClick={() => void review("draft.reject")}>Tolak</Button><Button size="sm" onClick={() => void review("draft.approve")}>Setujui</Button></>
        ) : <span className="font-medium">Menunggu Ketua</span>}
      </div>
    </div>
  );
}

const startWriting = (unit: Unit): Writing => ({ base: contentKey(unit), content: currentContent(unit) });
const newWriting = (type: Output["type"]): Writing => ({ base: "", content: { heading: "", body: "", ...(type === "slides" && { layout: "poin" as const }) } });

/** Meminta agent tetap jalan utamanya. Pensil di sebelahnya untuk yang ingin mengetik sendiri. */
function UnitTools({ unit, output, onEdit }: { unit: Unit; output: Output; onEdit: () => void }) {
  const { me, send, agent } = useWorkspace(), [removing, setRemoving] = useState(false);
  const { heading } = currentContent(unit), at = { outputId: output.id, unitId: unit.id }, noun = output.type === "slides" ? "slide" : "bagian";
  const leader = me.role === "Ketua", canRestore = leader && !unit.draft && unit.history.length > 0, canDelete = leader || (!unit.official && unit.draft?.requestedBy === me.id);
  const index = output.units.indexOf(unit), slides = output.type === "slides";
  return (
    <div className="flex shrink-0 items-center">
      <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Edit sendiri ${heading}`} title="Edit sendiri" onClick={onEdit}><Pencil /></Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="sm" className="text-ai-ink" aria-label={`Ubah ${heading}`}><Sparkle /> Ubah</Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60" onCloseAutoFocus={(e) => e.preventDefault()}>
          <DropdownMenuLabel>Minta agent</DropdownMenuLabel>
          {quickActions.map((a) => <DropdownMenuItem key={a.id} onSelect={() => void agent.ask(a.prompt(heading), { about: at })}>{a.label}</DropdownMenuItem>)}
          <DropdownMenuItem onSelect={() => agent.open("", { about: at })}>Permintaan lain…</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onEdit}><Pencil /> Edit sendiri</DropdownMenuItem>
          {leader && index > 0 && <DropdownMenuItem onSelect={() => void send({ type: "unit.move", ...at, by: -1 })}><ArrowUp /> {slides ? "Majukan" : "Pindah ke atas"}</DropdownMenuItem>}
          {leader && index < output.units.length - 1 && <DropdownMenuItem onSelect={() => void send({ type: "unit.move", ...at, by: 1 })}><ArrowDown /> {slides ? "Mundurkan" : "Pindah ke bawah"}</DropdownMenuItem>}
          {canRestore && <DropdownMenuItem onSelect={() => void send({ type: "unit.restore", ...at })}><Undo2 /> Kembalikan versi sebelumnya</DropdownMenuItem>}
          {canDelete && <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(true)}><Trash2 /> Hapus {noun}</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      <FormDialog open={removing} onOpenChange={setRemoving} title={`Hapus ${heading}?`} description={`Isi dan versi lama ${noun} ini hilang untuk seluruh tim. Ini tidak bisa dibatalkan.`} red submitLabel="Hapus" fields={[]} onSubmit={() => send({ type: "unit.delete", ...at })} />
    </div>
  );
}

/** Menandai kata yang ditambah dan dihapus. Tabel ditampilkan berdampingan karena beda per kata sulit dibaca. */
function Comparison({ before, after }: { before: Content; after: Content }) {
  const plain = (c: Content) => c.body.replace(/\*\*/g, "");
  if (/^\|/m.test(before.body + "\n" + after.body)) return (
    <div className="grid gap-4 sm:grid-cols-2">{[["Versi resmi", before], ["Draf", after]].map(([label, c]) => <div key={label as string} className="min-w-0"><p className="mb-1 text-sm font-medium text-muted-foreground">{label as string}</p><div className="prose text-sm"><Text>{(c as Content).body}</Text></div></div>)}</div>
  );
  return (
    <p className="whitespace-pre-line">
      {diffWords(plain(before), plain(after)).map((part, i) => part.added ? <ins key={i} className="rounded-xs bg-tag-green text-tag-green-ink no-underline">{part.value}</ins> : part.removed ? <del key={i} className="rounded-xs bg-tag-red text-tag-red-ink">{part.value}</del> : <span key={i}>{part.value}</span>)}
    </p>
  );
}

function DocUnit({ unit, output }: { unit: Unit; output: Output }) {
  const outputId = output.id, [writing, setWriting] = useWriting(`${outputId}:${unit.id}`), { save, busy } = useSaveUnit(output, writing, () => setWriting(null));
  const [compare, setCompare] = useState(false);
  const comparing = compare && !!unit.draft && !!unit.official;
  const content = currentContent(unit);
  const { project } = useWorkspace();
  const run = project.runs.find((r) => r.outputId === outputId && r.unitId === unit.id && isActive(r));
  return (
    <section id={`unit-${unit.id}`} aria-label={content.heading} className={`-mx-4 scroll-mt-4 rounded-xl border px-4 py-3 transition-colors duration-500 ${unit.draft ? "border-ai-ink/30" : "border-transparent"}`}>
      {unit.draft && !writing && <div className="-mx-4 -mt-3 rounded-t-[11px] border-b border-ai-ink/15 bg-ai px-4 py-2.5"><DraftBar unit={unit} outputId={outputId} comparing={comparing} onToggle={() => setCompare(!compare)} /></div>}
      {writing ? <div className="my-1"><UnitEditor type="doc" writing={writing} onWriting={setWriting} busy={busy} draft={!!unit.draft} onSave={() => void save(unit)} /></div> : <>
      <div className={`mb-1 flex items-center justify-between gap-2 ${unit.draft ? "mt-3" : ""}`}>
        <h2 className="text-xl font-semibold tracking-[-0.018em]">{content.heading}</h2>
        {run ? <p role="status" className="shimmer text-[0.8125rem] leading-8 font-medium">{nameOf(project, run.agentId)} sedang mengubah</p> : <UnitTools unit={unit} output={output} onEdit={() => setWriting(startWriting(unit))} />}
      </div>
      {comparing ? <Comparison before={unit.official!} after={content} /> : <div className={`prose transition-opacity duration-500 ${run ? "opacity-50" : ""}`}><Text>{content.body}</Text></div>}
      </>}
    </section>
  );
}

/** Menambah bagian dengan tangan. Tetap tenang di bawah dokumen, karena jalan utamanya lewat agent. */
function DocUnits({ output }: { output: Output }) {
  const [writing, setWriting] = useWriting(`${output.id}:baru`), { save, busy } = useSaveUnit(output, writing, () => setWriting(null));
  return (
    <div className="space-y-3">
      {output.units.map((u) => <DocUnit key={u.id} unit={u} output={output} />)}
      {writing ? <UnitEditor type="doc" writing={writing} onWriting={setWriting} busy={busy} draft={false} onSave={() => void save(null)} />
        : <Button variant="ghost" size="sm" className="-ml-3 text-muted-foreground" onClick={() => setWriting(newWriting("doc"))}><Plus /> Tambah bagian</Button>}
    </div>
  );
}

export const Slide = ({ content }: { content: Content }) => (
  <div className="slide"><div className={`slide-in slide-${content.layout ?? "poin"}`}><h3>{content.heading}</h3><div className="body"><Text>{content.body}</Text></div></div></div>
);

function Slides({ output, focus }: { output: Output; focus: Focus | null }) {
  const [selected, setIndex] = useState(0);
  const [compare, setCompare] = useState(false);
  useEffect(() => { const i = output.units.findIndex((u) => u.id === focus?.unitId); if (i >= 0) setIndex(i); }, [focus]);
  const index = Math.min(selected, output.units.length - 1);
  useEffect(() => setCompare(false), [index]);
  const unit: Unit | undefined = output.units[index];
  const [fresh, setFresh] = useWriting(`${output.id}:baru`), [edited, setEdited] = useWriting(`${output.id}:${unit?.id}`);
  const writing = fresh ?? edited, setWriting = fresh ? setFresh : setEdited, { save, busy } = useSaveUnit(output, writing, () => setWriting(null));
  if (writing) return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div aria-hidden className="overflow-hidden rounded-md border"><Slide content={{ ...writing.content, heading: writing.content.heading || "Judul slide" }} /></div>
      <UnitEditor key={fresh ? "baru" : unit?.id} type="slides" writing={writing} onWriting={setWriting} busy={busy} draft={!fresh && !!unit?.draft}
        onSave={() => void save(fresh ? null : unit!, unit?.id).then((ok) => { if (ok && fresh && unit) setIndex(index + 1); })} />
    </div>
  );
  if (!unit) return null;
  const comparing = compare && !!unit.draft && !!unit.official;
  return (
    <div className={comparing ? "" : "mx-auto max-w-[max(18rem,calc((100dvh-25rem)*16/9))]"}>
      <div className={unit.draft ? "-mx-3 rounded-xl border border-ai-ink/30 bg-ai p-3" : ""}>
        {unit.draft && <div className="mb-3"><DraftBar unit={unit} outputId={output.id} comparing={comparing} onToggle={() => setCompare(!compare)} /></div>}
        <div className={comparing ? "grid gap-3 sm:grid-cols-2" : ""}>
          {comparing && <figure><div className="overflow-hidden rounded-md border"><Slide content={unit.official!} /></div><figcaption className="mt-1 text-sm">Versi resmi</figcaption></figure>}
          <figure><div className="overflow-hidden rounded-md border"><Slide content={currentContent(unit)} /></div>{comparing && <figcaption className="mt-1 text-sm">Draf</figcaption>}</figure>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Button variant="outline" size="icon" aria-label="Slide sebelumnya" disabled={index === 0} onClick={() => setIndex(index - 1)}><ChevronLeft /></Button>
          <Button variant="outline" size="icon" aria-label="Slide berikutnya" disabled={index === output.units.length - 1} onClick={() => setIndex(index + 1)}><ChevronRight /></Button>
          {index + 1} dari {output.units.length}
        </div>
        <div className="flex items-center">
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="Tambah slide sesudah ini" title="Tambah slide" onClick={() => setFresh(newWriting("slides"))}><Plus /></Button>
          <UnitTools unit={unit} output={output} onEdit={() => setEdited(startWriting(unit))} />
        </div>
      </div>
      <ol aria-label="Daftar slide" className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-5">
        {output.units.map((u, i) => (
          <li key={u.id}>
            <button type="button" aria-current={i === index} aria-label={`Slide ${i + 1}: ${currentContent(u).heading}${u.draft ? ", ada draf" : ""}`} onClick={() => setIndex(i)}
              className={`block w-full overflow-hidden rounded-md border text-left ring-offset-2 ring-offset-background outline-none focus-visible:ring-3 focus-visible:ring-ring ${i === index ? "ring-2 ring-foreground" : u.draft ? "ring-2 ring-ai-ink/50" : ""}`}>
              <span aria-hidden className="pointer-events-none block"><Slide content={currentContent(u)} /></span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function EmptyOutput({ output, onWrite }: { output: Output; onWrite: () => void }) {
  const { project, agent } = useWorkspace(), about = { outputId: output.id };
  const run = project.runs.find((r) => r.outputId === output.id && isActive(r));
  if (run) return (
    <div>
      <div role="status" className="mb-10 flex items-center gap-3 rounded-xl bg-ai p-4 text-sm"><ActorAvatar project={project} id={run.agentId} /><div className="min-w-0"><p className="font-medium">{nameOf(project, run.agentId)} sedang menyusun draf pertama</p><p className="shimmer w-fit max-w-full truncate">{run.steps.at(-1) ?? (output.type === "web" ? "Biasanya selesai dalam satu sampai tiga menit" : "Biasanya selesai dalam setengah menit")}</p></div></div>
      <div aria-hidden>{output.type === "doc" ? <DocBones /> : <SlideBones />}</div>
    </div>
  );
  return (
    <Empty face={<Face role="penulis" className="mb-2 size-24" />} title="Masih kosong" text="Ceritakan isinya ke agent. Draf pertamanya ditulis dari Catatan tim.">
      <div className="flex flex-wrap justify-center gap-2"><Button onClick={() => agent.open("", { about })}>Minta agent menulis</Button>{ideasFor(project, output).map((idea) => <Button key={idea} variant="outline" onClick={() => void agent.ask(idea, { about })}>{idea}</Button>)}</div>
      {output.type !== "web" && <Button variant="link" size="sm" className="mt-2 text-muted-foreground" onClick={onWrite}>Tulis sendiri</Button>}
    </Empty>
  );
}

function OutputMenu({ output, onGone }: { output: Output; onGone: () => void }) {
  const { me, send } = useWorkspace(), [dialog, setDialog] = useState("");
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label={`Atur ${output.name}`}><Ellipsis /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48"><DropdownMenuItem onSelect={() => setDialog("nama")}><Pencil /> Ganti nama</DropdownMenuItem>{me.role === "Ketua" && <DropdownMenuItem variant="destructive" onSelect={() => setDialog("hapus")}><Trash2 /> Hapus dokumen</DropdownMenuItem>}</DropdownMenuContent>
      </DropdownMenu>
      <FormDialog open={dialog === "nama"} onOpenChange={(open) => { if (!open) setDialog(""); }} title="Ganti nama dokumen" description="Nama baru langsung terlihat oleh seluruh tim." submitLabel="Simpan" onSubmit={(v) => send({ type: "output.update", outputId: output.id, name: v.name })}
        fields={[{ name: "name", label: "Nama", validate: (v) => (v ? undefined : "Beri nama dokumen ini."), render: (p) => <Input {...p} defaultValue={output.name} maxLength={60} autoComplete="off" /> }]} />
      <FormDialog open={dialog === "hapus"} onOpenChange={(open) => { if (!open) setDialog(""); }} title={`Hapus ${output.name}?`} description="Isi, draf, dan versi lamanya hilang untuk seluruh tim. Ini tidak bisa dibatalkan." red submitLabel="Hapus" fields={[]}
        onSubmit={async () => { const ok = await send({ type: "output.delete", outputId: output.id }); if (ok) onGone(); return ok; }} />
    </>
  );
}

export function OutputView({ output, focus, onView }: { output: Output; focus: Focus | null; onView: (id: string) => void }) {
  const { project, me, send } = useWorkspace();
  const drafts = output.units.filter((u) => u.draft);
  const leader = project.members.find((m) => m.role === "Ketua")!;
  const show = (id: string) => document.getElementById(`unit-${id}`)?.scrollIntoView({ block: "start" });
  useEffect(() => { if (focus) show(focus.unitId); }, [focus]);
  const [first, setFirst] = useWriting(`${output.id}:baru`), empty = !output.units.length && (output.type === "web" || !first);
  const isDoc = output.type === "doc", printable = output.type !== "web" && output.units.length > 0;
  const approveAll = async () => { for (const u of drafts) if (!(await send({ type: "draft.approve", outputId: output.id, unitId: u.id, draftId: draftKey(u.draft!) }))) return; toast.success(`${drafts.length} draf disetujui`); };
  return (
    <Page title={output.name} actions={<div className="flex gap-2">{me.role === "Ketua" && drafts.length > 1 && <Button onClick={() => void approveAll()}>Setujui semua draf</Button>}{printable && <PdfButton />}<OutputMenu output={output} onGone={() => onView("dokumen")} /></div>} wide={!isDoc} properties={[
      ["Status", output.units.length === 0 ? "Belum ada isi" : drafts.length
        ? <><span className="font-medium text-ai-ink">{drafts.length} draf perlu diperiksa</span>{isDoc && <Button variant="link" size="sm" onClick={() => show(drafts[0].id)}>Lihat draf</Button>}</>
        : "Semua disetujui"],
      ["Penyetuju", <><ActorAvatar project={project} id={leader.id} /> {leader.name}</>],
      ["Bahan", project.context.length ? project.context.map((c) => c.name).join(", ") : "Belum ada catatan tim"],
    ]}>
      {printable && <PrintSheet output={output} />}
      {empty ? <EmptyOutput output={output} onWrite={() => setFirst(newWriting(output.type))} /> : output.type === "web" ? <WebView output={output} /> : isDoc ? <DocUnits output={output} /> : <Slides output={output} focus={focus} />}
    </Page>
  );
}
