import { Crown, Ellipsis, Globe, LockKeyhole, Plus, UserMinus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";
import { type InviteMethod, useWorkspace } from "@/state/workspace";
import { usePresence } from "@/state/presence";
import { PresenceAvatar } from "./PresenceAvatar";
import { FormDialog } from "./FormDialog";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";

function InviteForm({ invite }: { invite: InviteMethod }) {
  const [adding, setAdding] = useState("");
  const add = async (id: string, name: string) => {
    setAdding(id);
    if (await invite.add(id)) toast.success(`${name} masuk ke tim`);
    setAdding("");
  };
  return (
    <section aria-label="Undang anggota">
      {!invite.open && invite.suggest.length > 0 && (
        <>
          <h3 className="mb-2 text-sm font-medium">Undang dari {invite.org}</h3>
          <div className="flex flex-wrap gap-1.5">
            {invite.suggest.map(({ id, name }) => (
              <Button
                key={id}
                variant="outline"
                size="sm"
                aria-label={`Undang ${name}`}
                busy={adding === id}
                onClick={() => void add(id, name)}
              >
                <Plus /> {name}
              </Button>
            ))}
          </div>
        </>
      )}
      {!invite.open && invite.suggest.length === 0 && (
        <p className="text-sm">Semua orang di {invite.org} sudah ikut project ini.</p>
      )}
      <p className="mt-2 text-sm text-muted-foreground">
        Orangnya belum ada di sini?{" "}
        {invite.orgPeople ? (
          <Link href={invite.orgPeople} className="font-medium text-ai-ink underline underline-offset-2">
            Undang dulu ke {invite.org}
          </Link>
        ) : (
          `Minta Admin mengundangnya ke ${invite.org} dulu.`
        )}
      </p>
    </section>
  );
}

/** Dua pilihan akses project. Dipakai juga saat membuat project. */
export function AccessChoice({
  org,
  open,
  onChange,
  locked,
}: {
  org: string;
  open: boolean;
  onChange: (open: boolean) => void;
  locked?: boolean;
}) {
  const choices = [
    { value: false, label: "Yang diundang saja", text: "Kamu memilih siapa yang ikut", Icon: LockKeyhole },
    { value: true, label: "Semua orang", text: `Seluruh ${org} otomatis ikut`, Icon: Globe },
  ];
  return (
    <fieldset disabled={locked}>
      <legend className="mb-2 text-sm font-medium">Siapa yang bisa membuka?</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {choices.map(({ value, label, text, Icon }) => (
          <label
            key={label}
            className="flex cursor-pointer gap-3 rounded-2xl border bg-card p-3.5 text-sm hover:bg-muted has-checked:border-primary has-checked:bg-accent has-checked:ring-1 has-checked:ring-primary has-disabled:cursor-default has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name="akses"
              className="sr-only"
              checked={open === value}
              onChange={() => onChange(value)}
            />
            <Icon aria-hidden className="mt-0.5 size-4.5 shrink-0" />
            <span>
              <span className="block font-medium">{label}</span>
              <span className="text-muted-foreground">{text}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
const Access = ({ invite, locked }: { invite: InviteMethod; locked: boolean }) => (
  <div className="mb-4">
    <AccessChoice
      org={invite.org}
      open={invite.open}
      locked={locked}
      onChange={(open) =>
        void invite
          .setOpen(open)
          .then(
            (ok) =>
              ok &&
              toast.success(
                open ? `Semua orang di ${invite.org} sekarang ikut` : "Orang baru sekarang perlu diundang",
              ),
          )
      }
    />
  </div>
);

/** Undangan dan daftar anggota. Ketua juga bisa menyerahkan perannya atau mengeluarkan orang dari sini. */
export function Team() {
  const { project, me, invite, send } = useWorkspace(),
    of = usePresence();
  const [asking, setAsking] = useState<{ id: string; lead: boolean } | null>(null);
  const { open } = invite;
  const target = project.members.find((m) => m.id === asking?.id);
  return (
    <>
      <Access invite={invite} locked={me.role !== "Ketua"} />
      <InviteForm invite={invite} />
      <ul aria-label="Anggota tim" className="-mx-1 mt-3 max-h-[45vh] overflow-y-auto">
        {project.members.map((m) => (
          <li key={m.id} className="flex min-h-12 items-center gap-3 px-1">
            <PresenceAvatar id={m.id} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate font-medium">
                {m.name}
                {m.id === me.id && <span className="font-normal text-muted-foreground"> (kamu)</span>}
              </span>
              <span className="block truncate text-sm text-muted-foreground">
                {of(m.id).status ? `${of(m.id).status!.emoji} ${of(m.id).status!.text} · ` : ""}
                {of(m.id).text}
              </span>
            </span>
            <span className="shrink-0 text-sm text-muted-foreground">{m.role}</span>
            {me.role === "Ketua" && m.id !== me.id && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label={`Atur ${m.name}`}>
                    <Ellipsis />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onSelect={() => setAsking({ id: m.id, lead: true })}>
                    <Crown /> Jadikan Ketua
                  </DropdownMenuItem>
                  {!open && (
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => setAsking({ id: m.id, lead: false })}
                    >
                      <UserMinus /> Keluarkan
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </li>
        ))}
      </ul>
      <FormDialog
        open={!!target}
        onOpenChange={(open) => {
          if (!open) setAsking(null);
        }}
        fields={[]}
        title={asking?.lead ? `Jadikan ${target?.name} Ketua?` : `Keluarkan ${target?.name}?`}
        submitLabel={asking?.lead ? "Jadikan Ketua" : "Keluarkan"}
        description={
          asking?.lead
            ? "Kamu akan menjadi Anggota, dan hanya Ketua baru yang bisa menyetujui draf."
            : "Orang ini tidak bisa membuka project lagi. Tugas dan pesannya tetap ada."
        }
        onSubmit={() => send({ type: asking!.lead ? "member.lead" : "member.remove", memberId: asking!.id })}
      />
    </>
  );
}

export function TeamDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { project } = useWorkspace();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tim {project.name}</DialogTitle>
          <DialogDescription>
            Yang ikut project ini bisa melihat dokumen, tugas, dan obrolannya.
          </DialogDescription>
        </DialogHeader>
        <div>
          <Team />
        </div>
      </DialogContent>
    </Dialog>
  );
}
