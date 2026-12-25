import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { api, ApiError, type User } from "./api";

interface Session {
  user: User | null;
  loading: boolean;
  setUser: (u: User | null) => void;
  /** Bertanya dulu, lalu keluar dan kembali ke landing. */ askLogout: () => void;
}
const Context = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true),
    [asking, setAsking] = useState(false),
    [leaving, setLeaving] = useState(false);
  /** Server tidak bisa dihubungi saat halaman dibuka. Itu bukan berarti belum masuk, jadi dicoba lagi sampai terjawab. */
  const [offline, setOffline] = useState(false);
  const [path, navigate] = useLocation();
  useEffect(() => {
    let stopped = false,
      timer: ReturnType<typeof setTimeout>;
    const ask = () =>
      api<{ user: User | null }>("/me").then(
        (r) => {
          if (!stopped) {
            setUser(r.user);
            setOffline(false);
            setLoading(false);
          }
        },
        (error) => {
          if (stopped) return;
          const down = !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
          setOffline(down);
          if (down) timer = setTimeout(ask, 3000);
          else setLoading(false);
        },
      );
    void ask();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);
  const logout = async () => {
    setLeaving(true);
    try {
      await api("/logout", { body: {} });
      setAsking(false);
      navigate("/");
      setUser(null);
    } catch {
      toast.error("Belum berhasil keluar. Periksa internetmu, lalu coba lagi.");
    } finally {
      setLeaving(false);
    }
  };
  return (
    <Context value={{ user, loading, setUser, askLogout: () => setAsking(true) }}>
      {offline && path !== "/" ? (
        <main role="status" className="mx-auto max-w-md px-6 py-24">
          <h1 className="text-2xl font-bold">Server belum bisa dihubungi</h1>
          <p className="mt-2 mb-5 text-muted-foreground">
            Kamu tidak perlu masuk lagi. Halaman ini terbuka sendiri begitu tersambung.
          </p>
          <Button variant="outline" onClick={() => location.reload()}>
            Coba sekarang
          </Button>
        </main>
      ) : (
        children
      )}
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Keluar dari akun?</AlertDialogTitle>
            <AlertDialogDescription>Kamu perlu masuk lagi untuk membuka project-mu.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <Button variant="destructive" busy={leaving} onClick={() => void logout()}>
              Keluar
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Context>
  );
}
export const useSession = () => useContext(Context)!;
