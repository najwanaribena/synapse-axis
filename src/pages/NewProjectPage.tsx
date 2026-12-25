import { canCreate, type Command } from "@/shared";
import { change, savePicture, useHome } from "@/state/home";
import { Emblem } from "@/components/Emblem";
import { IconPicker } from "@/components/settings/IconPicker";
import { ArrowLeft, ArrowRight, FileText, Presentation } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { Logo } from "@/components/Logo";
import { FormSkeleton } from "@/components/Skeletons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/lib/session";
import { useAppLook } from "@/lib/theme";
import { useTitle } from "@/lib/useTitle";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AccessChoice } from "@/components/TeamDialog";
import { Letter } from "@/components/Letter";

const kinds = [
  { id: "penulis", label: "Dokumen", text: "Proposal, laporan, atau rencana", Icon: FileText },
  { id: "desainer", label: "Slides", text: "Presentasi untuk rapat atau acara", Icon: Presentation },
];

/** Tiga langkah: yang mau dibuat, yang perlu diketahui AI, lalu siapa yang diajak. Draf pertama langsung dikerjakan. */
export function NewProjectPage() {
  useAppLook();
  useTitle("Project baru");
  const { user, loading } = useSession();
  const [, navigate] = useLocation();
  const [step, setStep] = useState(0);
  const [v, setV] = useState({
    name: "",
    kind: "penulis",
    want: "",
    context: "",
    open: null as boolean | null,
    icon: "📄",
    picture: "",
    people: [] as string[],
  });
  const [org, setOrg] = useState(() => new URLSearchParams(location.search).get("org") ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const { home, error } = useHome(user?.id);
  if (loading || (user && !home && !error))
    return <FormSkeleton label="Memuat" fields={2} className="mx-auto max-w-xl px-5 pt-[calc(7vh+7rem)]" />;
  if (!user) return <Redirect to="/login?next=/new" />;
  const orgs = (home?.orgs ?? []).filter((o) => canCreate(o, user.id)),
    orgId = orgs.some((o) => o.id === org) ? org : (orgs[0]?.id ?? ""),
    chosen = orgs.find((o) => o.id === orgId),
    others = chosen?.people.filter((p) => p.id !== user.id) ?? [],
    open = v.open ?? !!chosen?.openFirst;
  if (!chosen) return <Redirect to="/app" />;
  const back = `/app/${orgId}`;
  const set = (patch: Partial<typeof v>) => {
    setV({ ...v, ...patch });
    setErrors(({ ...rest }) => {
      for (const key of Object.keys(patch)) delete rest[key];
      return rest;
    });
  };

  const next = async (e: FormEvent) => {
    e.preventDefault();
    if (step === 0) {
      const found: Record<string, string> = {};
      if (v.name.trim().length < 3) found.name = "Beri nama project, minimal 3 huruf.";
      if (v.want.trim().length < 10) found.want = "Ceritakan sedikit hasil yang kamu mau, minimal 10 huruf.";
      setErrors(found);
      const first = Object.keys(found)[0];
      if (first) document.getElementById(first)?.focus();
      else setStep(1);
      return;
    }
    if (step === 1) return setStep(2);
    setBusy(true);
    const made = await change<{ id: string }>("/projects", {
      body: {
        orgId,
        name: v.name.trim(),
        goal: v.want.trim().slice(0, 200),
        icon: v.icon,
        open,
        people: v.people,
      },
    });
    if (!made) return setBusy(false);
    // Project-nya sudah jadi. Kalau langkah berikut ini gagal, pesannya tampil dan isinya bisa ditambahkan dari dalam.
    const command = (body: Command) => change(`/projects/${made.id}/commands`, { body });
    await savePicture("projects", made.id, "picture", v.picture);
    if (v.context.trim()) await command({ type: "context.add", name: "Brief", text: v.context.trim() });
    const thread = crypto.randomUUID(),
      asked = await command({
        type: "thread.send",
        thread,
        fresh: true,
        text: `@${v.kind} ${v.want.trim()}`,
      });
    navigate(asked ? `/p/${made.id}/agent?thread=${thread}` : `/p/${made.id}`);
  };
  const titles = ["Apa yang mau kalian buat?", "Apa yang perlu diketahui agent?", "Siapa saja yang ikut?"];
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-5 py-4">
        <Link
          href={back}
          aria-label="Kembali ke daftar project"
          className="rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Logo />
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 px-5 pt-[7vh] pb-16">
        <div
          role="progressbar"
          aria-label="Langkah"
          aria-valuemin={1}
          aria-valuemax={titles.length}
          aria-valuenow={step + 1}
          aria-valuetext={`Langkah ${step + 1} dari ${titles.length}`}
          className="mb-8 grid auto-cols-fr grid-flow-col gap-2"
        >
          {titles.map((t, i) => (
            <span
              key={t}
              className={`h-1.5 rounded-full transition-colors ${i <= step ? "bg-primary" : "bg-border"}`}
            />
          ))}
        </div>
        <h1 className="text-3xl text-balance">{titles[step]}</h1>
        <form noValidate onSubmit={next} className="mt-8 space-y-6">
          {step === 0 ? (
            <>
              <Field data-invalid={!!errors.name}>
                <FieldLabel htmlFor="name">Nama project</FieldLabel>
                <Input
                  id="name"
                  autoFocus
                  maxLength={60}
                  autoComplete="off"
                  value={v.name}
                  onChange={(e) => set({ name: e.target.value })}
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "name-error" : undefined}
                  placeholder="Seminar karier 2027"
                />
                {errors.name && <FieldError id="name-error">{errors.name}</FieldError>}
              </Field>
              <div>
                <p className="mb-2 text-sm font-medium">Ikon</p>
                <IconPicker kind="project" value={{ icon: v.icon, picture: v.picture }} onChange={set} />
              </div>
              {orgs.length > 1 && (
                <Field>
                  <FieldLabel htmlFor="org">Organisasi</FieldLabel>
                  <Select
                    value={orgId}
                    onValueChange={(id) => {
                      setOrg(id);
                      set({ people: [], open: null });
                    }}
                  >
                    <SelectTrigger id="org" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {orgs.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          <Emblem of={o} /> {o.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Hasil pertama</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {kinds.map(({ id, label, text, Icon }) => (
                    <label
                      key={id}
                      className="flex cursor-pointer gap-3 tile p-4 text-sm has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                    >
                      <input
                        type="radio"
                        name="kind"
                        className="sr-only"
                        checked={v.kind === id}
                        onChange={() => set({ kind: id })}
                      />
                      <Icon aria-hidden className="size-5 shrink-0" />
                      <span>
                        <span className="block font-medium">{label}</span>
                        <span className="text-muted-foreground">{text}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field data-invalid={!!errors.want}>
                <FieldLabel htmlFor="want">Ceritakan hasil yang kamu mau</FieldLabel>
                <Textarea
                  id="want"
                  className="min-h-24"
                  maxLength={1000}
                  value={v.want}
                  onChange={(e) => set({ want: e.target.value })}
                  aria-invalid={!!errors.want}
                  aria-describedby={errors.want ? "want-error" : undefined}
                  placeholder="Proposal singkat untuk mengajak perusahaan jadi sponsor"
                />
                {errors.want && <FieldError id="want-error">{errors.want}</FieldError>}
              </Field>
            </>
          ) : step === 2 ? (
            <>
              <AccessChoice org={chosen.name} open={open} onChange={(open) => set({ open })} />
              {!open &&
                (others.length ? (
                  <fieldset>
                    <legend className="mb-2 text-sm font-medium">Undang dari {chosen.name}</legend>
                    <ul className="tile divide-y px-4">
                      {others.map((p) => (
                        <li key={p.id}>
                          <label className="flex min-h-13 cursor-pointer items-center gap-3">
                            <Letter of={p} />
                            <span className="flex-1 font-medium">{p.name}</span>
                            <input
                              type="checkbox"
                              className="size-5 accent-primary"
                              checked={v.people.includes(p.id)}
                              onChange={(e) =>
                                set({
                                  people: e.target.checked
                                    ? [...v.people, p.id]
                                    : v.people.filter((id) => id !== p.id),
                                })
                              }
                            />
                          </label>
                        </li>
                      ))}
                    </ul>
                  </fieldset>
                ) : (
                  <p className="text-muted-foreground">
                    Belum ada orang lain di {chosen.name}. Kamu bisa mengundang mereka setelah project dibuat.
                  </p>
                ))}
            </>
          ) : (
            <Field>
              <FieldLabel htmlFor="context">Brief, keputusan, atau catatan rapat</FieldLabel>
              <Textarea
                id="context"
                autoFocus
                rows={9}
                maxLength={40000}
                className="max-h-80 min-h-44"
                value={v.context}
                onChange={(e) => set({ context: e.target.value })}
                placeholder={
                  "Tanggal, jumlah peserta, anggaran, hal yang tidak boleh dilakukan.\nTempel apa adanya, tidak perlu rapi."
                }
              />
              <FieldDescription>
                Semua agent membaca ini sebelum bekerja. Boleh dikosongkan dan ditambah nanti.
              </FieldDescription>
            </Field>
          )}
          <div className="flex justify-between gap-2">
            {step > 0 ? (
              <Button type="button" variant="ghost" onClick={() => setStep(step - 1)}>
                <ArrowLeft /> Kembali
              </Button>
            ) : (
              <Button asChild variant="ghost">
                <Link href={back}>Batal</Link>
              </Button>
            )}
            <Button type="submit" busy={busy}>
              {busy ? "Membuat project…" : step < 2 ? "Lanjut" : "Buat project"} {!busy && <ArrowRight />}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
