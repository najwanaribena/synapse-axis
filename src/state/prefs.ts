import type { Prefs } from "@/shared";
import { toast } from "sonner";
import { api, errorText, type User } from "@/lib/api";
import { useSession } from "@/lib/session";

/** Yang disematkan dan pemberitahuan yang dimatikan. Melekat di akun, jadi sama di semua perangkat. */
export function usePrefs() {
  const { user, setUser } = useSession(),
    prefs = user?.prefs ?? {},
    { pins = [], muted = [] } = prefs;
  const save = (next: Prefs) => {
    if (!user) return;
    setUser({ ...user, prefs: { ...prefs, ...next } });
    api<{ user: User }>("/me/prefs", { method: "PATCH", body: next }).catch((error) => {
      setUser(user);
      toast.error(errorText(error));
    });
  };
  return {
    pins,
    muted,
    save,
    togglePin: (id: string) =>
      save({ pins: pins.includes(id) ? pins.filter((x) => x !== id) : [...pins, id] }),
  };
}
