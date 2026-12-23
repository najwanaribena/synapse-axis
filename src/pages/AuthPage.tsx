import { type FormEvent, useState } from "react";
import { Link, Redirect, useLocation, useSearchParams } from "wouter";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, type User } from "@/lib/api";
import { useSession } from "@/lib/session";

/** Hanya alamat di dalam aplikasi yang boleh dituju setelah masuk. */
const safeNext = (next: string | null, fallback: string) => (next && /^\/(?![/\\])/.test(next) ? next : fallback);

export function AuthPage({ kind }: { kind: "login" | "signup" }) {
  const { user, setUser } = useSession();
  const [, navigate] = useLocation();
  const [params] = useSearchParams();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const signup = kind === "signup", next = safeNext(params.get("next"), signup ? "/new" : "/projects");
  if (user) return <Redirect to={next} />;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const found: Record<string, string> = {};
    if (signup && values.name.trim().length < 2) found.name = "Tulis namamu, minimal 2 huruf.";
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) found.email = "Tulis alamat email yang benar, misalnya nama@contoh.com.";
    if (signup ? values.password.length < 8 : !values.password) found.password = signup ? "Kata sandi minimal 8 karakter." : "Tulis kata sandimu.";
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) { document.getElementById(first)?.focus(); return; }
    setBusy(true);
    try { const { user } = await api<{ user: User }>(`/${kind}`, { body: values }); setUser(user); navigate(next); }
    catch (error) { setErrors({ form: (error as Error).message }); setBusy(false); }
  };
  const field = (name: string, label: string, props: React.ComponentProps<"input">, hint?: string) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input id={name} name={name} className="h-10" aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined} {...props} />
      {errors[name] ? <FieldError id={`${name}-error`}>{errors[name]}</FieldError> : hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  );
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-5 py-4"><Link href="/" className="rounded outline-none focus-visible:ring-3 focus-visible:ring-ring/50"><Logo /></Link><ThemeToggle /></header>
      <main className="mx-auto w-full max-w-sm flex-1 px-5 pt-[8vh] pb-16">
        <h1 className="text-4xl font-medium tracking-[-0.022em]">{signup ? "Buat akun" : "Masuk ke Synapse"}</h1>
        <p className="mt-2 mb-7 text-muted-foreground">{signup ? "Setelah ini kamu bisa membuat project dan mengundang tim." : "Lanjutkan project bersama timmu."}</p>
        <form noValidate onSubmit={submit}>
          <FieldGroup>
            {errors.form && <p role="alert" className="rounded-md bg-tag-red px-3 py-2 text-sm text-tag-red-ink">{errors.form}</p>}
            {signup && field("name", "Nama", { autoComplete: "name", maxLength: 40 }, "Nama ini yang dilihat timmu.")}
            {field("email", "Email", { type: "email", autoComplete: "email" })}
            {field("password", "Kata sandi", { type: "password", autoComplete: signup ? "new-password" : "current-password", maxLength: 200 }, signup ? "Minimal 8 karakter." : undefined)}
            <Button type="submit" className="h-10" busy={busy}>{signup ? "Buat akun" : "Masuk"}</Button>
          </FieldGroup>
        </form>
        <p className="mt-6 text-sm text-muted-foreground">{signup ? "Sudah punya akun? " : "Belum punya akun? "}<Link href={`/${signup ? "login" : "signup"}${params.get("next") ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-foreground underline underline-offset-4">{signup ? "Masuk" : "Buat akun"}</Link></p>
        <p className="mt-2 text-sm text-muted-foreground">Mau lihat dulu? <Link href="/demo" className="font-medium text-foreground underline underline-offset-4">Coba demo tanpa akun</Link></p>
      </main>
    </div>
  );
}
