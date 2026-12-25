import { applyOrg, type Home, type OrgCommand } from "@/shared";
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { api, errorText } from "@/lib/api";

/** Organisasi, project, dan undangan milik pengguna yang sedang masuk. Disimpan sekali, dipakai semua halaman. */
interface State {
  userId: string;
  home: Home | null;
  error: string;
}
let state: State = { userId: "", home: null, error: "" };
/** Naik setiap ada permintaan. Hanya jawaban dari permintaan terakhir yang dipakai, supaya jawaban lama tidak menimpa yang baru. */
let latest = 0;
const listeners = new Set<() => void>(),
  subscribe = (l: () => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  };
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  for (const l of listeners) l();
};

export async function reloadHome() {
  const turn = ++latest;
  try {
    const home = await api<Home>("/home");
    if (turn === latest) set({ home, error: "" });
  } catch (error) {
    if (turn === latest) set({ error: errorText(error) });
  }
}

/** Perubahan orang lain ikut terlihat saat halaman dibuka lagi, dan paling lambat setengah menit kemudian. */
export function useHome(userId = "") {
  const current = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    if (!userId) return;
    if (state.userId !== userId) set({ userId, home: null, error: "" });
    const refresh = () => {
      if (!document.hidden) void reloadHome();
    };
    refresh();
    const timer = setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [userId]);
  return current.userId === userId ? current : { ...current, home: null, error: "" };
}

/**
 * Mengirim perubahan ke API. Hasilnya null kalau ditolak, dan pesannya sudah ditampilkan ke pengguna.
 * `guess` menampilkan hasilnya sebelum server menjawab.
 */
export async function change<T = object>(
  path: string,
  options: Parameters<typeof api>[1] = { method: "POST" },
  guess?: (home: Home) => Home,
): Promise<(T & { home?: Home }) | null> {
  const turn = ++latest;
  if (guess && state.home) set({ home: guess(state.home) });
  try {
    const answer = await api<T & { home?: Home }>(path, options);
    if (turn === latest) {
      if (answer.home) set({ home: answer.home, error: "" });
      else void reloadHome();
    }
    return answer;
  } catch (error) {
    toast.error(errorText(error));
    void reloadHome();
    return null;
  }
}

/** Perintah ke satu organisasi, diperiksa dengan aturan yang sama seperti di server. */
export async function sendOrg(orgId: string, command: OrgCommand): Promise<boolean> {
  const { userId, home } = state,
    org = home?.orgs.find((o) => o.id === orgId);
  try {
    if (org) applyOrg(org, userId, command);
  } catch (error) {
    toast.error((error as Error).message);
    return false;
  }
  return !!(await change(`/orgs/${orgId}/commands`, { body: command }, (h) => ({
    ...h,
    orgs: h.orgs.map((o) => (o.id === orgId ? applyOrg(o, userId, command) : o)),
  })));
}

/** `url` adalah data URL dari pengatur gambar. Kosong berarti gambarnya dihapus. */
export const pictureRequest = async (url: string) =>
  url ? { method: "PUT", file: await (await fetch(url)).blob() } : { method: "DELETE" };
/** Menyimpan logo, gambar, atau sampul. Yang tidak berubah tidak dikirim lagi. */
export async function savePicture(
  owner: "orgs" | "projects",
  id: string,
  shape: "picture" | "cover",
  url = "",
  before = "",
): Promise<boolean> {
  return url === before || !!(await change(`/${owner}/${id}/${shape}`, await pictureRequest(url)));
}
