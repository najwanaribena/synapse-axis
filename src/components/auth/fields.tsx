import { Check, Eye, EyeOff } from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "../ui/field";
import { Input } from "../ui/input";

const box = "h-12 rounded-full bg-white px-5 text-[1.0625rem]!";
type Props = Omit<ComponentProps<"input">, "onChange" | "value"> & {
  id: string;
  label: string;
  value: string;
  onValue: (v: string) => void;
  error?: string;
  hint?: ReactNode;
  aside?: ReactNode;
};

export function TextField({ id, label, value, onValue, error, hint, aside, children, ...props }: Props) {
  const note = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <Field data-invalid={!!error}>
      <div className="flex items-center justify-between gap-3">
        <FieldLabel htmlFor={id} className="text-[0.9375rem]">
          {label}
        </FieldLabel>
        {aside}
      </div>
      <div className="relative">
        <Input
          id={id}
          name={id}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          className={`${box} ${children ? "pr-14" : ""}`}
          aria-invalid={!!error}
          aria-describedby={note}
          {...props}
        />
        {children}
      </div>
      {error ? (
        <FieldError id={note}>{error}</FieldError>
      ) : (
        hint && <FieldDescription id={note}>{hint}</FieldDescription>
      )}
    </Field>
  );
}

/** Kata sandi yang bisa diintip. `onHide` memberi tahu kapan isinya sedang diketik dalam keadaan tersembunyi. */
export function PasswordField({
  onHide,
  fresh,
  ...props
}: Props & { onHide: (hidden: boolean) => void; fresh?: boolean }) {
  const [shown, setShown] = useState(false);
  const enough = props.value.length >= 8;
  return (
    <TextField
      {...props}
      type={shown ? "text" : "password"}
      maxLength={200}
      autoComplete={fresh ? "new-password" : "current-password"}
      autoCapitalize="none"
      spellCheck={false}
      onFocus={() => onHide(!shown)}
      onBlur={() => onHide(false)}
      hint={
        fresh && (
          <span className={`inline-flex items-center gap-1.5 ${enough ? "text-tag-green-ink" : ""}`}>
            {enough && <Check aria-hidden className="size-4" />}Minimal 8 karakter
          </span>
        )
      }
    >
      <button
        type="button"
        aria-label={shown ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
        aria-pressed={shown}
        aria-controls={props.id}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => {
          const next = !shown;
          setShown(next);
          if (document.activeElement?.id === props.id) onHide(!next);
        }}
        className="absolute inset-y-0 right-1 my-auto grid size-10 place-items-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
      >
        {shown ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </TextField>
  );
}

export const FormAlert = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-2xl bg-tag-red px-4 py-3 text-[0.9375rem] leading-snug text-tag-red-ink">
    {children}
  </p>
);

/** Memasang pesan kesalahan lalu memindahkan fokus ke kolom pertama yang salah. Mengembalikan true kalau semua benar. */
export function report(
  found: Record<string, string | undefined>,
  set: (errors: Record<string, string | undefined>) => void,
) {
  set(found);
  const first = Object.keys(found).find((k) => found[k]);
  if (first) document.getElementById(first)?.focus();
  return !first;
}
