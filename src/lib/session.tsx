import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { api, type User } from "./api";

interface Session { user: User | null; loading: boolean; setUser: (u: User | null) => void; logout: () => Promise<void> }
const Context = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { api<{ user: User | null }>("/me").then((r) => setUser(r.user)).catch(() => {}).finally(() => setLoading(false)); }, []);
  const logout = async () => { await api("/logout", { body: {} }).catch(() => {}); setUser(null); };
  return <Context value={{ user, loading, setUser, logout }}>{children}</Context>;
}
export const useSession = () => useContext(Context)!;
