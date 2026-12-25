import { type FormEvent, useState } from "react";
import { Link } from "wouter";
import { useHistoryState } from "wouter/use-browser-location";
import { AuthLayout, press, textLink } from "@/components/auth/AuthLayout";
import { CodeForm } from "@/components/auth/CodeForm";
import { FormAlert, PasswordField, report, TextField } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/api";
import {
  emailError,
  newPasswordError,
  resetPassword,
  sendCode,
  simulatedCode,
  verifyResetCode,
} from "@/lib/auth";

/** Empat langkah: email, kode, kata sandi baru, selesai. */
export function ForgotPage() {
  const from = useHistoryState<{ email?: string } | null>();
  const [step, setStep] = useState<"email" | "code" | "password" | "done">("email");
  const [email, setEmail] = useState(from?.email ?? "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [wrongCode, setWrongCode] = useState(false);
  const failed = Object.values(errors).some(Boolean);

  const run = async (e: FormEvent, found: Record<string, string | undefined>, work: () => Promise<void>) => {
    e.preventDefault();
    if (!report(found, setErrors)) return;
    setBusy(true);
    try {
      await work();
    } catch (error) {
      setErrors({ form: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };
  const back = (
    <p className="mt-7 text-center text-muted-foreground">
      Sudah ingat?{" "}
      <Link href="/login" className={textLink}>
        Kembali masuk
      </Link>
    </p>
  );

  if (step === "code")
    return (
      <AuthLayout
        title="Cek emailmu"
        text={
          <>
            Kalau <strong className="font-medium wrap-anywhere text-foreground">{email.trim()}</strong>{" "}
            terdaftar, kode 6 angka akan masuk ke sana
          </>
        }
        say={wrongCode ? "Hmm, coba cek lagi" : "Kodenya sudah di jalan"}
      >
        <CodeForm
          email={email.trim()}
          purpose="reset"
          submitLabel="Lanjut"
          onBack={() => setStep("email")}
          onError={setWrongCode}
          onSubmit={async (value) => {
            await verifyResetCode(email.trim(), value);
            setCode(value);
            setErrors({});
            setStep("password");
          }}
        />
      </AuthLayout>
    );
  if (step === "password")
    return (
      <AuthLayout
        title="Buat kata sandi baru"
        text="Pilih yang belum pernah kamu pakai di tempat lain"
        say={hidden ? "Tenang, kami tidak mengintip" : failed ? "Hmm, coba cek lagi" : "Sedikit lagi!"}
        mood={hidden ? "hide" : "calm"}
      >
        <form
          noValidate
          className="space-y-5"
          onSubmit={(e) =>
            run(e, { password: newPasswordError(password) }, async () => {
              // Kode bisa kedaluwarsa selagi kata sandi ditulis; kembali ke langkah pertama supaya bisa minta yang baru.
              try {
                await resetPassword(email.trim(), code, password);
                setStep("done");
              } catch (error) {
                if ((error as ApiError).status === 400) setStep("email");
                throw error;
              }
            })
          }
        >
          {errors.form && <FormAlert>{errors.form}</FormAlert>}
          {/* Email ikut disertakan supaya pengelola kata sandi menyimpan pasangan yang benar. */}
          <input type="email" name="email" autoComplete="username" value={email.trim()} readOnly hidden />
          <PasswordField
            id="password"
            label="Kata sandi baru"
            fresh
            autoFocus
            value={password}
            onValue={(x) => {
              setPassword(x);
              setErrors({});
            }}
            error={errors.password}
            onHide={setHidden}
          />
          <Button type="submit" busy={busy} className={`${press} press-blue mt-2`}>
            Simpan kata sandi
          </Button>
        </form>
      </AuthLayout>
    );
  if (step === "done")
    return (
      <AuthLayout
        title={simulatedCode ? "Alurnya selesai" : "Kata sandimu sudah diganti"}
        text={
          simulatedCode
            ? "Pengiriman email belum aktif, jadi kata sandimu belum benar-benar diganti. Masuk dengan kata sandi yang lama."
            : "Sekarang kamu bisa masuk dengan kata sandi yang baru"
        }
        say="Beres!"
        mood="glad"
      >
        <Button asChild className={`${press} press-blue`}>
          <Link href="/login">Masuk</Link>
        </Button>
      </AuthLayout>
    );
  return (
    <AuthLayout
      title="Lupa kata sandi?"
      tab="Lupa kata sandi"
      text="Tulis emailmu, nanti kami kirim kode untuk membuat kata sandi baru"
      say={failed ? "Hmm, coba cek lagi" : "Tenang, sering terjadi kok"}
    >
      <form
        noValidate
        className="space-y-5"
        onSubmit={(e) =>
          run(e, { email: emailError(email) }, async () => {
            await sendCode(email.trim(), "reset");
            setWrongCode(false);
            setStep("code");
          })
        }
      >
        {errors.form && <FormAlert>{errors.form}</FormAlert>}
        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="nama@contoh.com"
          value={email}
          onValue={(x) => {
            setEmail(x);
            setErrors({});
          }}
          error={errors.email}
        />
        <Button type="submit" busy={busy} className={`${press} press-blue mt-2`}>
          Kirim kode
        </Button>
      </form>
      {back}
    </AuthLayout>
  );
}
