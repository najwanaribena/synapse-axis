import { Copy, Crown, Ellipsis, Globe, LockKeyhole, Plus, UserMinus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";
import { type InviteMethod, useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "./ActorAvatar";
import { FormDialog } from "./FormDialog";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { FieldError } from "./ui/field";
import { Input } from "./ui/input";

/** Menambah orang lewat namanya. `add` mengembalikan pesan kalau gagal. */
export function NameForm({ label, add, done }: { label: string; add: (name: string) => string | undefined; done: (name: string) => string }) {
  const [name, setName] = useState(""), [error, setError] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = name.trim(), problem = value.length < 2 ? "Tulis namanya, minimal 2 huruf." : add(value);
    setError(problem ?? "");
    if (problem) return document.getElementById("nama-anggota")?.focus();
    setName(""); toast.success(done(value));
  };
  return (
    <form noValidate onSubmit={submit}>
      <div className="flex gap-2"><Input id="nama-anggota" aria-label={label} placeholder="Nama temanmu" maxLength={40} autoComplete="off" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} aria-invalid={!!error} aria-describedby={error ? "nama-anggota-error" : undefined} /><Button type="submit">Undang</Button></div>
      {error && <FieldError id="nama-anggota-error" className="mt-2">{error}</FieldError>}
    </form>
  );
}

function InviteForm({ invite }: { invite: InviteMethod }) {
  if ("link" in invite) {
    const copy = () => navigator.clipboard.writeText(invite.link).then(() => toast.success("Link undangan disalin"), () => toast.error("Browser menolak menyalin. Pilih link-nya lalu salin manual."));
    return <div className="flex gap-2"><Input readOnly aria-label="Link undangan" value={invite.link} onFocus={(e) => e.target.select()} /><Button onClick={() => void copy()}><Copy /> Salin link</Button></div>;
  }
  const add = (id: string, name: string) => { const problem = invite.add(id); if (problem) toast.error(problem); else toast.success(`${name} masuk ke tim`); };
  return (
    <section aria-label="Undang anggota">
      {!invite.open && invite.suggest.length > 0 && <><h3 className="mb-2 text-sm font-medium">Undang dari {invite.org}</h3><div className="flex flex-wrap gap-1.5">{invite.suggest.map(({ id, name }) => <Button key={id} variant="outline" size="sm" aria-label={`Undang ${name}`} onClick={() => add(id, name)}><Plus /> {name}</Button>)}</div></>}
      {!invite.open && invite.suggest.length === 0 && <p className="text-sm">Semua orang di {invite.org} sudah ikut project ini.</p>}
      <p className="mt-2 text-sm text-muted-foreground">Orangnya belum ada di sini? {invite.orgPeople ? <Link href={invite.orgPeople} className="font-medium text-ai-ink underline underline-offset-2">Undang dulu ke {invite.org}</Link> : `Minta Admin mengundangnya ke ${invite.org} dulu.`}</p>
    </section>
  );
}

/** Dua pilihan akses project. Dipakai juga saat membuat project. */
export function AccessChoice({ org, open, onChange, locked }: { org: string; open: boolean; onChange: (open: boolean) => void; locked?: boolean }) {
  const choices = [{ value: false, label: "Yang diundang saja", text: "Kamu memilih siapa yang ikut", Icon: LockKeyhole }, { value: true, label: "Semua orang", text: `Seluruh ${org} otomatis ikut`, Icon: Globe }];
  return <fieldset disabled={locked}><legend className="mb-2 text-sm font-medium">Siapa yang bisa membuka?</legend><div className="grid gap-2 sm:grid-cols-2">{choices.map(({ value, label, text, Icon }) => <label key={label} className="flex cursor-pointer gap-3 rounded-2xl border bg-card p-3.5 text-sm hover:bg-muted has-checked:border-primary has-checked:bg-accent has-checked:ring-1 has-checked:ring-primary has-disabled:cursor-default has-focus-visible:ring-3 has-focus-visible:ring-ring/50"><input type="radio" name="akses" className="sr-only" checked={open === value} onChange={() => onChange(value)} /><Icon aria-hidden className="mt-0.5 size-4.5 shrink-0" /><span><span className="block font-medium">{label}</span><span className="text-muted-foreground">{text}</span></span></label>)}</div></fieldset>;
}
const Access = ({ invite, locked }: { invite: Extract<InviteMethod, { open: boolean }>; locked: boolean }) => <div className="mb-4"><AccessChoice org={invite.org} open={invite.open} locked={locked} onChange={(open) => { invite.setOpen(open); toast.success(open ? `Semua orang di ${invite.org} sekarang ikut` : "Orang baru sekarang perlu diundang"); }} /></div>;

/** Undangan dan daftar anggota. Ketua juga bisa menyerahkan perannya atau mengeluarkan orang dari sini. */
export function Team() {
  const { project, me, online, invite, send } = useWorkspace();
  const [asking, setAsking] = useState<{ id: string; lead: boolean } | null>(null);
  const open = "open" in invite && invite.open;
  const active = new Set(online.map((o) => o.id)), target = project.members.find((m) => m.id === asking?.id);
  return (
    <>
      {"open" in invite && <Access invite={invite} locked={me.role !== "Ketua"} />}
      <InviteForm invite={invite} />
      <ul aria-label="Anggota tim" className="-mx-1 mt-3 max-h-[45vh] overflow-y-auto">
        {project.members.map((m) => (
          <li key={m.id} className="flex min-h-12 items-center gap-3 px-1"><ActorAvatar project={project} id={m.id} size="default" /><span className="min-w-0 flex-1 truncate font-medium">{m.name}{m.id === me.id && <span className="font-normal text-muted-foreground"> (kamu)</span>}</span><span className="text-sm text-muted-foreground">{active.has(m.id) ? `${m.role}, online` : m.role}</span>
            {me.role === "Ketua" && m.id !== me.id && (
              <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Atur ${m.name}`}><Ellipsis /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52"><DropdownMenuItem onSelect={() => setAsking({ id: m.id, lead: true })}><Crown /> Jadikan Ketua</DropdownMenuItem>{!open && <DropdownMenuItem variant="destructive" onSelect={() => setAsking({ id: m.id, lead: false })}><UserMinus /> Keluarkan</DropdownMenuItem>}</DropdownMenuContent>
              </DropdownMenu>
            )}
          </li>
        ))}
      </ul>
      <FormDialog open={!!target} onOpenChange={(open) => { if (!open) setAsking(null); }} fields={[]} title={asking?.lead ? `Jadikan ${target?.name} Ketua?` : `Keluarkan ${target?.name}?`} submitLabel={asking?.lead ? "Jadikan Ketua" : "Keluarkan"}
        description={asking?.lead ? "Kamu akan menjadi Anggota, dan hanya Ketua baru yang bisa menyetujui draf." : "Orang ini tidak bisa membuka project lagi. Tugas dan pesannya tetap ada."}
        onSubmit={() => send({ type: asking!.lead ? "member.lead" : "member.remove", memberId: asking!.id })} />
    </>
  );
}

export function TeamDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { project, invite } = useWorkspace();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Tim {project.name}</DialogTitle><DialogDescription>{"link" in invite ? "Siapa pun yang membuka link ini bisa bergabung sebagai Anggota." : "Yang ikut project ini bisa melihat dokumen, tugas, dan obrolannya."}</DialogDescription></DialogHeader>
        <div><Team /></div>
      </DialogContent>
    </Dialog>
  );
}
