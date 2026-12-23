import { type FormEvent, type ReactNode, useState } from "react";
import { Button } from "./ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "./ui/field";

export interface FormField {
  name: string; label: string;
  render: (props: { id: string; name: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
  /** Mengembalikan pesan kesalahan, atau undefined kalau isinya sudah benar. */
  validate?: (value: string) => string | undefined;
}

export function FormDialog({ trigger, title, description, submitLabel, fields, onSubmit }: {
  trigger: ReactNode; title: string; description: string; submitLabel: string; fields: FormField[]; onSubmit: (values: Record<string, string>) => Promise<boolean> | boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const values = Object.fromEntries(fields.map((f) => [f.name, String(data.get(f.name) ?? "").trim()]));
    const found = Object.fromEntries(fields.flatMap((f) => { const message = f.validate?.(values[f.name]); return message ? [[f.name, message]] : []; }));
    setErrors(found);
    const firstInvalid = fields.find((f) => found[f.name]);
    if (firstInvalid) { document.getElementById(`f-${firstInvalid.name}`)?.focus(); return; }
    setBusy(true);
    const saved = await onSubmit(values);
    setBusy(false);
    if (saved) setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setErrors({}); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form noValidate onSubmit={submit} className="grid gap-5">
          <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
          <FieldGroup>
            {fields.map((f) => {
              const id = `f-${f.name}`, error = errors[f.name];
              return (
                <Field key={f.name} data-invalid={!!error}>
                  <FieldLabel htmlFor={id}>{f.label}</FieldLabel>
                  {f.render({ id, name: f.name, "aria-invalid": !!error, "aria-describedby": error ? `${id}-error` : undefined })}
                  {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
                </Field>
              );
            })}
          </FieldGroup>
          <DialogFooter><DialogClose asChild><Button type="button" variant="outline">Batal</Button></DialogClose><Button type="submit" busy={busy}>{submitLabel}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
