import { ArrowLeft, ArrowRight, Copy, FileText, Presentation } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Link, Redirect, useLocation } from "wouter";
import { Logo } from "@/components/Logo";
import { FormSkeleton } from "@/components/Skeletons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

const kinds = [{ id: "penulis", label: "Dokumen", text: "Proposal, laporan, atau rencana", Icon: FileText }, { id: "desainer", label: "Slides", text: "Presentasi untuk rapat atau acara", Icon: Presentation }];

/** Tiga langkah: yang mau dibuat, yang perlu diketahui AI, lalu siapa yang diajak. Draf pertama langsung dikerjakan. */
export function NewProjectPage() {
  const { user, loading } = useSession();
  const [, navigate] = useLocation();
  const [step, setStep] = useState(0);
  const [v, setV] = useState({ name: "", kind: "penulis", want: "", context: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ id: string; link: string } | null>(null);
  if (loading) return <FormSkeleton label="Memuat" fields={2} className="mx-auto max-w-xl px-5 pt-[calc(7vh+7rem)]" />;
  if (!user) return <Redirect to="/login?next=/new" />;
  const set = (patch: Partial<typeof v>) => { setV({ ...v, ...patch }); setErrors(({ ...rest }) => { for (const key of Object.keys(patch)) delete rest[key]; return rest; }); };

  const next = async (e: FormEvent) => {
    e.preventDefault();
    if (step === 0) {
      const found: Record<string, string> = {};
      if (v.name.trim().length < 3) found.name = "Beri nama project, minimal 3 huruf.";
      if (v.want.trim().length < 10) found.want = "Ceritakan sedikit hasil yang kamu mau, minimal 10 huruf.";
      setErrors(found);
      const first = Object.keys(found)[0];
      if (first) document.getElementById(first)?.focus(); else setStep(1);
      return;
    }
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>("/projects", { body: { name: v.name.trim(), goal: v.want.trim().slice(0, 200) } });
      const command = (body: object) => api(`/projects/${id}/commands`, { body });
      if (v.context.trim()) await command({ type: "context.add", name: "Brief", text: v.context.trim() });
      await command({ type: "message.send", thread: "grup", text: `@${v.kind} ${v.want.trim()}` });
      const { invite } = await api<{ invite: string }>(`/projects/${id}`);
      setMade({ id, link: `${location.origin}/join/${invite}` }); setStep(2);
    } catch (error) { toast.error((error as Error).message); } finally { setBusy(false); }
  };
  const copy = () => navigator.clipboard.writeText(made!.link).then(() => toast.success("Link undangan disalin"), () => toast.error("Browser menolak menyalin. Pilih link-nya lalu salin manual."));
  const titles = ["Apa yang mau kalian buat?", "Apa yang perlu diketahui AI?", "Ajak timmu"];
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-5 py-4"><Link href="/projects" aria-label="Kembali ke daftar project" className="rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"><Logo /></Link><ThemeToggle /></header>
      <main className="mx-auto w-full max-w-xl flex-1 px-5 pt-[7vh] pb-16">
        <div role="progressbar" aria-label="Langkah" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step + 1} aria-valuetext={`Langkah ${step + 1} dari 3`} className="mb-8 grid grid-cols-3 gap-2">{titles.map((t, i) => <span key={t} className={`h-1 rounded-full transition-colors ${i <= step ? "bg-foreground" : "bg-border"}`} />)}</div>
        <h1 className="text-4xl font-medium tracking-[-0.022em] text-balance">{titles[step]}</h1>
        {step < 2 ? (
          <form noValidate onSubmit={next} className="mt-8 space-y-6">
            {step === 0 ? <>
              <Field data-invalid={!!errors.name}><FieldLabel htmlFor="name">Nama project</FieldLabel><Input id="name" autoFocus maxLength={60} autoComplete="off" value={v.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-error" : undefined} placeholder="Seminar karier 2027" />{errors.name && <FieldError id="name-error">{errors.name}</FieldError>}</Field>
              <fieldset><legend className="mb-2 text-sm font-medium">Hasil pertama</legend><div className="grid gap-3 sm:grid-cols-2">{kinds.map(({ id, label, text, Icon }) => <label key={id} className="flex cursor-pointer gap-3 rounded-xl border p-4 text-sm transition-colors hover:border-foreground/30 has-checked:border-foreground has-checked:ring-1 has-checked:ring-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"><input type="radio" name="kind" className="sr-only" checked={v.kind === id} onChange={() => set({ kind: id })} /><Icon aria-hidden className="size-5 shrink-0" /><span><span className="block font-medium">{label}</span><span className="text-muted-foreground">{text}</span></span></label>)}</div></fieldset>
              <Field data-invalid={!!errors.want}><FieldLabel htmlFor="want">Ceritakan hasil yang kamu mau</FieldLabel><Textarea id="want" className="min-h-24" maxLength={1000} value={v.want} onChange={(e) => set({ want: e.target.value })} aria-invalid={!!errors.want} aria-describedby={errors.want ? "want-error" : undefined} placeholder="Proposal singkat untuk mengajak perusahaan jadi sponsor" />{errors.want && <FieldError id="want-error">{errors.want}</FieldError>}</Field>
            </> : (
              <Field><FieldLabel htmlFor="context">Brief, keputusan, atau catatan rapat</FieldLabel><Textarea id="context" autoFocus rows={9} maxLength={40000} className="max-h-80 min-h-44" value={v.context} onChange={(e) => set({ context: e.target.value })} placeholder={"Tanggal, jumlah peserta, anggaran, hal yang tidak boleh dilakukan.\nTempel apa adanya, tidak perlu rapi."} /><FieldDescription>Semua agent membaca ini sebelum bekerja. Boleh dikosongkan dan ditambah nanti.</FieldDescription></Field>
            )}
            <div className="flex justify-between gap-2">{step === 1 ? <Button type="button" variant="ghost" onClick={() => setStep(0)}><ArrowLeft /> Kembali</Button> : <Button asChild variant="ghost"><Link href="/projects">Batal</Link></Button>}<Button type="submit" busy={busy}>{busy ? "Membuat project…" : step === 0 ? "Lanjut" : "Buat project"} {!busy && <ArrowRight />}</Button></div>
          </form>
        ) : made && (
          <div className="mt-3">
            <p className="text-muted-foreground">Draf pertama sedang dikerjakan. Sambil menunggu, kirim link ini ke timmu. Yang membukanya bisa bergabung sebagai Anggota.</p>
            <div className="mt-6 flex gap-2"><Input readOnly aria-label="Link undangan" value={made.link} onFocus={(e) => e.target.select()} /><Button variant="outline" onClick={() => void copy()}><Copy /> Salin</Button></div>
            <Button className="mt-8" onClick={() => navigate(`/p/${made.id}`)}>Buka project <ArrowRight /></Button>
          </div>
        )}
      </main>
    </div>
  );
}
