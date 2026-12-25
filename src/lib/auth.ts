import { ApiError, api, type User } from "./api";

/**
 * Kode lewat email dan masuk dengan Google butuh API yang sudah diisi kunci email dan Google. Selama
 * VITE_AUTH_LIVE tidak bernilai "1", dua hal itu disimulasikan di sini. Yang dipanggil di API:
 *   POST /auth/code   { email, purpose: "signup" | "reset" }   mengirim kode 6 angka ke email
 *   POST /signup      { name, email, password, code }          memeriksa kode, membuat akun, memulai sesi
 *   POST /auth/verify { email, code }                          memeriksa kode ganti kata sandi tanpa menghabiskannya
 *   POST /auth/reset  { email, code, password }                memeriksa kode, lalu mengganti kata sandi
 *   GET  /auth/google?next=/alamat                             mengantar ke Google, kembali ke `next` atau /login?error=google
 */
const live = import.meta.env.VITE_AUTH_LIVE === "1";
export const simulatedCode = live ? null : "246810";
export const CODE_LENGTH = 6;

export interface NewAccount {
  name: string;
  email: string;
  password: string;
}
export type CodePurpose = "signup" | "reset";

const pause = () => new Promise((r) => setTimeout(r, 500));
async function checkSimulated(code: string) {
  await pause();
  if (code !== simulatedCode)
    throw new ApiError("Kodenya belum cocok. Cek lagi emailmu, atau kirim kode baru.", 400);
}

export const signIn = (email: string, password: string) =>
  api<{ user: User }>("/login", { body: { email, password } }).then((r) => r.user);
export async function sendCode(email: string, purpose: CodePurpose) {
  if (live) await api("/auth/code", { body: { email, purpose } });
  else await pause();
}
export async function signUp(account: NewAccount, code: string) {
  if (!live) await checkSimulated(code);
  return (await api<{ user: User }>("/signup", { body: { ...account, code } })).user;
}
export async function verifyResetCode(email: string, code: string) {
  if (live) await api("/auth/verify", { body: { email, code } });
  else await checkSimulated(code);
}
export async function resetPassword(email: string, code: string, password: string) {
  if (live) await api("/auth/reset", { body: { email, code, password } });
  else await pause();
}
/** Mengembalikan false kalau Google belum dihubungkan. */
export function continueWithGoogle(next: string) {
  if (live) location.assign(`/api/auth/google?next=${encodeURIComponent(next)}`);
  return live;
}

export const emailError = (email: string) =>
  /^\S+@\S+\.\S+$/.test(email.trim())
    ? undefined
    : "Tulis alamat email yang benar, misalnya nama@contoh.com.";
export const newPasswordError = (password: string) =>
  password.length >= 8 ? undefined : "Kata sandi minimal 8 karakter.";
