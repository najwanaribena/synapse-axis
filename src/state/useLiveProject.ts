import { apply, type Command, type Project, upgrade } from "@/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";

type Status = "memuat" | "tersambung" | "terputus" | "tidak-ada";

export function useLiveProject(id: string, userId: string, view: string) {
  const [project, setProject] = useState<Project | null>(null);
  const [online, setOnline] = useState<{ id: string; view: string }[]>([]);
  const [status, setStatus] = useState<Status>("memuat");
  const [invite, setInvite] = useState("");
  const socket = useRef<WebSocket | null>(null);
  const latestView = useRef(view);
  latestView.current = view;

  useEffect(() => {
    let stopped = false, retry = 0, timer: ReturnType<typeof setTimeout>;
    const connect = () => {
      const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/projects/${id}/live`);
      socket.current = ws;
      ws.onopen = () => { retry = 0; setStatus("tersambung"); ws.send(latestView.current); };
      ws.onmessage = (e) => {
        const message = JSON.parse(e.data);
        if (message.type === "project") setProject(upgrade(message.project));
        else if (message.type === "presence") setOnline(message.online);
        else if (message.type === "deleted") { stopped = true; setStatus("tidak-ada"); }
      };
      ws.onclose = () => {
        if (stopped) return;
        setStatus("terputus"); setOnline([]);
        timer = setTimeout(connect, Math.min(1000 * 2 ** retry++, 15_000));
      };
    };
    // Cek akses dulu, karena WebSocket tidak bisa memberi tahu alasan penolakan.
    const start = () => api<{ invite: string }>(`/projects/${id}`).then((r) => { if (!stopped) { setInvite(r.invite); connect(); } }).catch((e) => {
      if (stopped) return;
      if (e instanceof ApiError && (e.status === 404 || e.status === 401)) return setStatus("tidak-ada");
      setStatus("terputus");
      timer = setTimeout(start, Math.min(1000 * 2 ** retry++, 15_000));
    });
    void start();
    return () => { stopped = true; clearTimeout(timer); socket.current?.close(); };
  }, [id]);

  useEffect(() => { if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(view); }, [view]);

  const send = useCallback(async (command: Command) => {
    // Perubahan tugas ditampilkan langsung; data dari server tetap yang menentukan.
    if (command.type === "task.update") setProject((p) => { try { return p && apply(p, userId, command); } catch { return p; } });
    try { await api(`/projects/${id}/commands`, { body: command }); return true; } catch (e) {
      toast.error((e as Error).message);
      if (command.type === "task.update") socket.current?.close(); // sambung ulang untuk mengambil data yang benar
      return false;
    }
  }, [id, userId]);

  return { project, online, status, invite, send };
}
