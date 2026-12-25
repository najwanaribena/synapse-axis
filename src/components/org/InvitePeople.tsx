import type { Org } from "@/shared";
import { Copy, Mail, RefreshCw } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { emailError } from "@/lib/auth";
import { timeAgo } from "@/lib/dates";
import { change } from "@/state/home";
import { FormDialog } from "../FormDialog";
import { Button } from "../ui/button";
import { FieldError } from "../ui/field";
import { Input } from "../ui/input";

/** Mengundang orang ke organisasi: lewat email, atau lewat link yang dibagikan sendiri. */
export function InvitePeople({ org, manager }: { org: Org; manager: boolean }) {
  const [email, setEmail] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const link = `${location.origin}/join/${org.link}`;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = emailError(email);
    setError(problem ?? "");
    if (problem) return document.getElementById("email-undangan")?.focus();
    setBusy(true);
    const sent = await change<{ mailed: boolean }>(`/orgs/${org.id}/invites`, {
      body: { email: email.trim() },
    });
    setBusy(false);
    if (!sent) return;
    setEmail("");
    if (sent.mailed) toast.success("Undangan dikirim lewat email");
    else
      toast.success("Undangan dibuat", {
        description: "Emailnya tidak terkirim. Undangannya muncul saat orang itu membuka Synapse.",
      });
  };
  const copy = () =>
    navigator.clipboard.writeText(link).then(
      () => toast.success("Link undangan disalin"),
      () => toast.error("Browser menolak menyalin. Pilih link-nya lalu salin manual."),
    );
  return (
    <div className="space-y-4">
      <form noValidate onSubmit={(e) => void submit(e)}>
        <label htmlFor="email-undangan" className="mb-2 block text-sm font-medium">
          Undang lewat email
        </label>
        <div className="flex gap-2">
          <Input
            id="email-undangan"
            type="email"
            placeholder="nama@contoh.com"
            maxLength={200}
            autoComplete="off"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError("");
            }}
            aria-invalid={!!error}
            aria-describedby={error ? "email-undangan-error" : undefined}
          />
          <Button type="submit" busy={busy}>
            Undang
          </Button>
        </div>
        {error && (
          <FieldError id="email-undangan-error" className="mt-2">
            {error}
          </FieldError>
        )}
      </form>
      {org.link && (
        <div>
          <label htmlFor="link-undangan" className="mb-2 block text-sm font-medium">
            Atau bagikan link ini
          </label>
          <div className="flex gap-2">
            <Input
              id="link-undangan"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
              className="text-muted-foreground"
            />
            <Button variant="outline" onClick={() => void copy()}>
              <Copy /> Salin
            </Button>
            {manager && (
              <FormDialog
                trigger={
                  <Button variant="ghost" size="icon" aria-label="Ganti link undangan">
                    <RefreshCw />
                  </Button>
                }
                title="Ganti link undangan?"
                description="Link yang lama langsung tidak berlaku. Orang yang sudah bergabung tidak terpengaruh."
                submitLabel="Ganti link"
                fields={[]}
                onSubmit={async () => {
                  const ok = !!(await change(`/orgs/${org.id}/link`));
                  if (ok) toast.success("Link undangan sudah diganti");
                  return ok;
                }}
              />
            )}
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Siapa pun yang membukanya bisa bergabung sebagai Anggota.
          </p>
        </div>
      )}
      {!!org.invited?.length && (
        <section aria-label="Menunggu jawaban">
          <h3 className="mb-1 text-sm font-medium">Menunggu jawaban</h3>
          <ul className="divide-y">
            {org.invited.map((i) => (
              <li key={i.id} className="flex min-h-12 items-center gap-3">
                <Mail aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{i.email}</span>
                <span className="text-sm text-muted-foreground max-sm:hidden">{timeAgo(i.at)}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Batalkan undangan ${i.email}`}
                  onClick={() => void change(`/orgs/${org.id}/invites/${i.id}`, { method: "DELETE" })}
                >
                  Batalkan
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
