import { type FormEvent, type ReactNode, useState } from "react";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "./ui/field";

export interface FormField {
  name: string;
  label: string;
  /** Berbagi baris dengan kolom di sebelahnya. */ half?: boolean;
  render: (props: {
    id: string;
    name: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
  }) => ReactNode;
  /** Mengembalikan pesan kesalahan, atau undefined kalau isinya sudah benar. */
  validate?: (value: string) => string | undefined;
}

type Submit = (values: Record<string, string>) => Promise<boolean> | boolean;
/** Pemeriksaan isian yang sama untuk dialog dan halaman. */
export function useFields(fields: FormField[], onSubmit: Submit, onSaved?: () => void) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    // Satu kolom bisa mengirim lebih dari satu isian, misalnya emoji dan gambar.
    const values = Object.fromEntries(
      [...data.keys(), ...fields.map((f) => f.name)].map((name) => [
        name,
        String(data.get(name) ?? "").trim(),
      ]),
    );
    const found = Object.fromEntries(
      fields.flatMap((f) => {
        const message = f.validate?.(values[f.name]);
        return message ? [[f.name, message]] : [];
      }),
    );
    setErrors(found);
    const firstInvalid = fields.find((f) => found[f.name]);
    if (firstInvalid) {
      document.getElementById(`f-${firstInvalid.name}`)?.focus();
      return;
    }
    setBusy(true);
    const saved = await onSubmit(values);
    setBusy(false);
    if (saved) onSaved?.();
  };
  return { errors, setErrors, busy, submit };
}

export function Fields({ fields, errors }: { fields: FormField[]; errors: Record<string, string> }) {
  if (!fields.length) return null;
  return (
    <FieldGroup className="grid grid-cols-2 gap-x-3">
      {fields.map((f) => {
        const id = `f-${f.name}`,
          error = errors[f.name];
        return (
          <Field
            key={f.name}
            data-invalid={!!error}
            className={f.half ? "content-start max-[22rem]:col-span-2" : "col-span-2"}
          >
            <FieldLabel htmlFor={id}>{f.label}</FieldLabel>
            {f.render({
              id,
              name: f.name,
              "aria-invalid": !!error,
              "aria-describedby": error ? `${id}-error` : undefined,
            })}
            {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
          </Field>
        );
      })}
    </FieldGroup>
  );
}

export function FormDialog({
  trigger,
  title,
  description,
  submitLabel,
  fields,
  onSubmit,
  danger,
  red,
  open: outer,
  onOpenChange,
}: {
  /** Tanpa `trigger`, dialog dibuka dari luar lewat `open` dan `onOpenChange`. */ trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description: string;
  submitLabel: string;
  fields: FormField[];
  onSubmit: Submit;
  /** Tombol utamanya merah, untuk menghapus atau mengeluarkan. */ red?: boolean;
  /** Tindakan menghapus, ditaruh terpisah di kiri bawah. */ danger?: {
    label: string;
    run: () => Promise<boolean>;
  };
}) {
  const [inner, setInner] = useState(false);
  const open = outer ?? inner,
    setOpen = onOpenChange ?? setInner;
  const { errors, setErrors, busy, submit } = useFields(fields, onSubmit, () => setOpen(false));
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setErrors({});
      }}
    >
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent>
        <form noValidate onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <Fields fields={fields} errors={errors} />
          <DialogFooter>
            {danger && (
              <Button
                type="button"
                variant="destructive"
                className="sm:mr-auto"
                onClick={() => void danger.run().then((ok) => ok && setOpen(false))}
              >
                {danger.label}
              </Button>
            )}
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Batal
              </Button>
            </DialogClose>
            <Button type="submit" variant={red ? "destructive" : "default"} busy={busy}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
