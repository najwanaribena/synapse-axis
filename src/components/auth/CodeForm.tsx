import { type FormEvent, useEffect, useRef, useState } from "react";
import { CODE_LENGTH, type CodePurpose, sendCode, simulatedCode } from "@/lib/auth";
import { Button } from "../ui/button";
import { press, textLink } from "./AuthLayout";

const WAIT = 30;

/** Kode 6 angka. Satu kolom asli di atas enam kotak, jadi tempel, isi otomatis dari HP, dan pembaca layar tetap bekerja. */
export function CodeForm({
  email,
  purpose,
  submitLabel,
  onSubmit,
  onBack,
  onError,
}: {
  email: string;
  purpose: CodePurpose;
  submitLabel: string;
  onSubmit: (code: string) => Promise<void>;
  onBack: () => void;
  onError: (failed: boolean) => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(WAIT);
  const [sent, setSent] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const fail = (message: string) => {
    setError(message);
    onError(true);
    requestAnimationFrame(() => input.current?.focus());
  };
  const submit = async (value: string) => {
    if (busy) return;
    if (value.length < CODE_LENGTH) return fail(`Tulis ${CODE_LENGTH} angka dari email kami.`);
    setBusy(true);
    try {
      await onSubmit(value);
    } catch (e) {
      setCode("");
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const change = (raw: string) => {
    const value = raw.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(value);
    setError("");
    onError(false);
    if (value.length === CODE_LENGTH && value !== code) void submit(value);
  };
  const again = async () => {
    setLeft(WAIT);
    setSent("");
    setCode("");
    setError("");
    onError(false);
    try {
      await sendCode(email, purpose);
      setSent("Kode baru sudah dikirim.");
    } catch (e) {
      setLeft(0);
      fail((e as Error).message);
    }
    input.current?.focus();
  };
  return (
    <form
      noValidate
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void submit(code);
      }}
    >
      <label htmlFor="code" className="sr-only">
        Kode {CODE_LENGTH} angka
      </label>
      <div className="group relative">
        <input
          ref={input}
          id="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          readOnly={busy}
          onChange={(e) => change(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? "code-error" : undefined}
          onSelect={(e) => {
            const n = e.currentTarget.value.length;
            if (
              e.currentTarget.selectionStart !== n &&
              e.currentTarget.selectionStart === e.currentTarget.selectionEnd
            )
              e.currentTarget.setSelectionRange(n, n);
          }}
          className="absolute inset-0 z-1 size-full cursor-text text-base opacity-0 outline-none"
        />
        <div aria-hidden className="grid grid-cols-6 gap-2">
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <span
              key={i}
              data-now={i === Math.min(code.length, CODE_LENGTH - 1) || undefined}
              className={`brand grid h-15 place-items-center rounded-2xl border bg-white text-2xl transition-colors group-focus-within:data-now:border-ring group-focus-within:data-now:ring-3 group-focus-within:data-now:ring-ring/30 ${error ? "border-destructive" : code[i] ? "border-foreground/40" : "border-input"}`}
            >
              {code[i]}
            </span>
          ))}
        </div>
      </div>
      {error && (
        <p id="code-error" role="alert" className="mt-2.5 text-sm text-destructive">
          {error}
        </p>
      )}
      {simulatedCode && (
        <p className="mt-4 rounded-2xl bg-tag-blue px-4 py-3 text-[0.9375rem] leading-snug text-tag-blue-ink">
          Pengiriman email belum aktif. Pakai kode{" "}
          <strong className="font-semibold tabular-nums">{simulatedCode}</strong>.
        </p>
      )}
      <Button type="submit" busy={busy} className={`${press} press-blue mt-6`}>
        {submitLabel}
      </Button>
      <div className="mt-5 flex min-h-6 flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[0.9375rem] text-muted-foreground">
        <button type="button" onClick={onBack} className={textLink}>
          Ganti email
        </button>
        {left > 0 ? (
          <span className="tabular-nums">Kirim ulang dalam {left} detik</span>
        ) : (
          <button type="button" onClick={() => void again()} className={textLink}>
            Kirim ulang kode
          </button>
        )}
      </div>
      <p role="status" className="mt-1 text-right text-sm text-tag-green-ink">
        {sent}
      </p>
    </form>
  );
}
