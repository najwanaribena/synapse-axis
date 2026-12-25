import { useEffect, useState } from "react";
import type { Status } from "@/shared";
import { timeAgo } from "@/lib/dates";
import { useWorkspace } from "./workspace";

export interface State {
  online: boolean;
  view?: string;
  status: Status | null;
  /** "Online" atau kapan terakhir terlihat. */ text: string;
}

/** Keadaan anggota menurut id. Dihitung ulang tiap setengah menit, supaya "5 mnt lalu" dan status yang habis waktunya tetap benar. */
export function usePresence(): (id: string) => State {
  const { people } = useWorkspace(),
    [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  return (id) => {
    const p = people.find((x) => x.id === id),
      status = p?.status && (!p.status.until || p.status.until > now) ? p.status : null;
    return {
      online: !!p?.online,
      view: p?.view,
      status,
      text: p?.online ? "Online" : p?.seen ? `Terakhir online ${timeAgo(p.seen)}` : "Offline",
    };
  };
}
