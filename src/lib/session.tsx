import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { api, type User } from "./api";
import { withProfile } from "./profile";

interface Session { user: User | null; loading: boolean; setUser: (u: User | null) => void; /** Bertanya dulu, lalu keluar dan kembali ke landing. */ askLogout: () => void }
const Context = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setRaw] = useState<User | null>(null);
  const setUser = (u: User | null) => setRaw(withProfile(u));
  const [loading, setLoading] = useState(true), [asking, setAsking] = useState(false), [leaving, setLeaving] = useState(false);
  const [, navigate] = useLocation();
  useEffect(() => { api<{ user: User | null }>("/me").then((r) => setUser(r.user)).catch(() => {}).finally(() => setLoading(false)); }, []);
  const logout = async () => {
    setLeaving(true);
    try { await api("/logout", { body: {} }); setAsking(false); navigate("/"); setUser(null); }
    catch { toast.error("Belum berhasil keluar. Periksa internetmu, lalu coba lagi."); }
    finally { setLeaving(false); }
  };
  return (
    <Context value={{ user, loading, setUser, askLogout: () => setAsking(true) }}>
      {children}
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Keluar dari akun?</AlertDialogTitle><AlertDialogDescription>Kamu perlu masuk lagi untuk membuka project-mu.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel><Button variant="destructive" busy={leaving} onClick={() => void logout()}>Keluar</Button></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Context>
  );
}
export const useSession = () => useContext(Context)!;
