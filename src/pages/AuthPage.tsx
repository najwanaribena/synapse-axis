import { type FormEvent, useState } from "react";
import { Link, Redirect, useLocation, useSearchParams } from "wouter";
import { AuthLayout, press, textLink } from "@/components/auth/AuthLayout";
import { CodeForm } from "@/components/auth/CodeForm";
import { FormAlert, PasswordField, report, TextField } from "@/components/auth/fields";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/api";
import { emailError, newPasswordError, sendCode, signIn, signUp } from "@/lib/auth";
import { useSession } from "@/lib/session";

/** Hanya alamat di dalam aplikasi yang boleh dituju setelah masuk. */
const safeNext = (next: string | null, fallback: string) =>
  next && /^\/(?![/\\])/.test(next) ? next : fallback;

export function AuthPage({ kind }: { kind: "login" | "signup" }) {
  const { user, setUser } = useSession();
  const [, navigate] = useLocation();
  const [params] = useSearchParams();
  const signup = kind === "signup",
    next = safeNext(params.get("next"), "/app");
  const [v, setV] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string | undefined>>(
    params.get("error") === "google"
      ? { form: "Masuk dengan Google tidak selesai. Coba lagi, atau pakai email." }
      : {},
  );
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [checking, setChecking] = useState(false);
  const [wrongCode, setWrongCode] = useState(false);
  if (user) return <Redirect to={next} />;

  const set = (key: keyof typeof v) => (value: string) => {
    setV((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: undefined, form: undefined }));
  };
  const account = { name: v.name.trim(), email: v.email.trim(), password: v.password };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = signup
      ? {
          name: account.name.length < 2 ? "Tulis namamu, minimal 2 huruf." : undefined,
          email: emailError(v.email),
          password: newPasswordError(v.password),
        }
      : { email: emailError(v.email), password: v.password ? undefined : "Tulis kata sandimu." };
    if (!report(found, setErrors)) return;
    setBusy(true);
    try {
      if (signup) {
        await sendCode(account.email, "signup");
        setHidden(false);
        setWrongCode(false);
        setChecking(true);
      } else {
        setUser(await signIn(account.email, account.password));
        navigate(next);
      }
    } catch (error) {
      setErrors({ [(error as ApiError).status === 409 ? "email" : "form"]: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };
  const confirm = async (code: string) => {
    try {
      setUser(await signUp(account, code));
      navigate(next);
    } catch (error) {
      if ((error as ApiError).status !== 409) throw error;
      setChecking(false);
      setErrors({ email: (error as Error).message });
    }
  };

  if (checking)
    return (
      <AuthLayout
        scene="daftar"
        title="Cek emailmu"
        text={
          <>
            Kami mengirim kode 6 angka ke{" "}
            <strong className="font-medium wrap-anywhere text-foreground">{account.email}</strong>
          </>
        }
        say={wrongCode ? "Hmm, coba cek lagi" : "Sedikit lagi sampai puncak!"}
        mood={wrongCode ? "calm" : "glad"}
      >
        <CodeForm
          email={account.email}
          purpose="signup"
          submitLabel="Buat akun"
          onSubmit={confirm}
          onBack={() => setChecking(false)}
          onError={setWrongCode}
        />
      </AuthLayout>
    );
  const failed = Object.values(errors).some(Boolean);
  const query = params.get("next") ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <AuthLayout
      scene={signup ? "daftar" : "masuk"}
      title={signup ? "Buat akun" : "Selamat datang lagi"}
      tab={signup ? "Buat akun" : "Masuk"}
      text={
        signup
          ? "Setelah ini kamu bisa membuat project dan mengajak timmu"
          : "Masuk untuk melanjutkan project bareng timmu"
      }
      say={
        hidden
          ? "Tenang, kami tidak mengintip"
          : failed
            ? "Hmm, coba cek lagi"
            : signup
              ? "Yuk, mulai mendaki bareng!"
              : "Akhirnya datang, kerjaan numpuk!"
      }
      mood={hidden ? "hide" : "calm"}
    >
      <GoogleButton next={next} />
      <form noValidate onSubmit={submit} className="space-y-5">
        {errors.form && <FormAlert>{errors.form}</FormAlert>}
        {signup && (
          <TextField
            id="name"
            label="Nama"
            autoComplete="name"
            maxLength={40}
            value={v.name}
            onValue={set("name")}
            error={errors.name}
            hint="Nama ini yang dilihat timmu"
          />
        )}
        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="nama@contoh.com"
          value={v.email}
          onValue={set("email")}
          error={errors.email}
        />
        <PasswordField
          id="password"
          label="Kata sandi"
          fresh={signup}
          value={v.password}
          onValue={set("password")}
          error={errors.password}
          onHide={setHidden}
          aside={
            !signup && (
              <Link href="/forgot" state={{ email: v.email }} className={`${textLink} text-[0.9375rem]`}>
                Lupa kata sandi?
              </Link>
            )
          }
        />
        <Button type="submit" busy={busy} className={`${press} press-blue mt-2`}>
          {signup ? "Lanjut" : "Masuk"}
        </Button>
      </form>
      {signup && (
        <p className="mt-5 text-center text-[0.9375rem] text-pretty text-muted-foreground">
          Dengan membuat akun, kamu menyetujui{" "}
          <Link href="/terms" className={textLink}>
            Ketentuan layanan
          </Link>{" "}
          dan{" "}
          <Link href="/privacy" className={textLink}>
            Kebijakan privasi
          </Link>
        </p>
      )}
      <p className="mt-7 text-center text-muted-foreground">
        {signup ? "Sudah punya akun? " : "Belum punya akun? "}
        <Link href={`/${signup ? "login" : "signup"}${query}`} className={textLink}>
          {signup ? "Masuk" : "Buat akun"}
        </Link>
      </p>
    </AuthLayout>
  );
}
