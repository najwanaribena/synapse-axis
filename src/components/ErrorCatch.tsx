import { Component, type ReactNode } from "react";
import { Button } from "./ui/button";

/** Berkas halaman lama hilang setelah web diperbarui, jadi tab yang masih terbuka perlu dimuat ulang. */
const outdated = (error: unknown) =>
  /dynamically imported module|Importing a module script|preload CSS/i.test(String(error));
const KEY = "synapse-muat-ulang";
/** Dimuat ulang sendiri paling banyak sekali dalam 20 detik, supaya tidak berputar kalau berkasnya memang tidak ada. */
function reloadOnce() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < 20_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  location.reload();
  return true;
}

/** Menahan kesalahan di dalamnya, supaya yang rusak hanya bagian itu dan layarnya tidak menjadi kosong. */
export class ErrorCatch extends Component<
  { children: ReactNode; /** Mengisi satu layar penuh. */ page?: boolean },
  { broken: boolean }
> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch(error: unknown) {
    if (outdated(error)) reloadOnce();
  }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div role="alert" className={`mx-auto max-w-md px-6 ${this.props.page ? "py-24" : "py-14"}`}>
        <h1 className="text-2xl font-bold">Halaman ini gagal ditampilkan</h1>
        <p className="mt-2 mb-5 text-muted-foreground">
          Yang sudah tersimpan tetap aman. Coba muat ulang halamannya.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => location.reload()}>Muat ulang</Button>
          <Button variant="outline" asChild>
            <a href="/app">Daftar organisasi</a>
          </Button>
        </div>
      </div>
    );
  }
}
