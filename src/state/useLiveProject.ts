import {
  apply,
  type Command,
  type Direct,
  type Message,
  type Presence,
  type Project,
  upgrade,
} from "@/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { directThread, personOf } from "./chat";
import type { Wire } from "./workspace";

type Status = "memuat" | "tersambung" | "terputus" | "tidak-ada";

export function useLiveProject(id: string, userId: string, view: string) {
  const [project, setProject] = useState<Project | null>(null);
  const [people, setPeople] = useState<Presence[]>([]);
  const [directs, setDirects] = useState<Direct[]>([]),
    [opened, setOpened] = useState(0);
  const listeners = useRef(new Set<(from: string, data: unknown) => void>());
  const [status, setStatus] = useState<Status>("memuat");
  const socket = useRef<WebSocket | null>(null);
  // Jawaban agent yang masih ditulis datang terpisah dari data project, dan dipasang lagi tiap kali datanya diperbarui.
  const writing = useRef(new Map<string, string>());
  const latestDirects = useRef(directs);
  latestDirects.current = directs;
  const latestView = useRef(view);
  latestView.current = view;

  useEffect(() => {
    let stopped = false,
      retry = 0,
      timer: ReturnType<typeof setTimeout>;
    const connect = () => {
      const ws = new WebSocket(
        `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/projects/${id}/live`,
      );
      socket.current = ws;
      ws.onopen = () => {
        retry = 0;
        setStatus("tersambung");
        setOpened((n) => n + 1);
        ws.send(latestView.current);
      };
      ws.onmessage = (e) => {
        const message = JSON.parse(e.data);
        const fill = (p: Project): Project => ({
          ...p,
          runs: p.runs.map((r) =>
            r.state === "jalan" && writing.current.has(r.id)
              ? { ...r, reply: writing.current.get(r.id)! }
              : r,
          ),
        });
        if (message.type === "project") {
          const next = upgrade(message.project);
          for (const id of writing.current.keys())
            if (next.runs.find((r) => r.id === id)?.state !== "jalan") writing.current.delete(id);
          setProject(writing.current.size ? fill(next) : next);
        } else if (message.type === "reply") {
          writing.current.set(message.runId, message.text);
          setProject((p) => p && fill(p));
        } else if (message.type === "presence") setPeople(message.people);
        else if (message.type === "directs") setDirects(message.list);
        else if (message.type === "direct")
          setDirects((list) => [...list.filter((d) => d.id !== message.message.id), message.message]);
        else if (message.type === "direct.gone")
          setDirects((list) => list.filter((d) => d.id !== message.id));
        else if (message.type === "signal") for (const f of listeners.current) f(message.from, message.data);
        else if (message.type === "deleted") {
          stopped = true;
          setStatus("tidak-ada");
        }
      };
      ws.onclose = () => {
        if (stopped) return;
        setStatus("terputus");
        timer = setTimeout(start, Math.min(1000 * 2 ** retry++, 15_000));
      };
    };
    // Cek akses dulu, karena WebSocket tidak bisa memberi tahu alasan penolakan.
    const start = () =>
      api(`/projects/${id}`)
        .then(() => {
          if (!stopped) connect();
        })
        .catch((e) => {
          if (stopped) return;
          if (e instanceof ApiError && e.status === 404) return setStatus("tidak-ada");
          if (e instanceof ApiError && e.status === 401) return location.reload(); // Sesinya habis: halaman masuk muncul, lalu kembali ke sini.
          setStatus("terputus");
          timer = setTimeout(start, Math.min(1000 * 2 ** retry++, 15_000));
        });
    void start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      socket.current?.close();
    };
  }, [id]);

  useEffect(() => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(view);
  }, [view]);

  const send = useCallback(
    async (command: Command) => {
      // Perubahan tugas ditampilkan langsung; data dari server tetap yang menentukan.
      if (command.type === "task.update")
        setProject((p) => {
          try {
            return p && apply(p, userId, command);
          } catch {
            return p;
          }
        });
      // Pesan pribadi tidak pernah masuk ke data project, jadi alamatnya berbeda.
      const to = command.type === "message.send" && personOf(command.thread),
        direct =
          command.type === "message.delete" && latestDirects.current.some((d) => d.id === command.messageId);
      try {
        await (to
          ? api("/directs", { body: { to, text: command.text } })
          : direct
            ? api(`/directs/${command.messageId}`, { method: "DELETE" })
            : api(`/projects/${id}/commands`, { body: command }));
        return true;
      } catch (e) {
        toast.error((e as Error).message);
        if (command.type === "task.update") socket.current?.close(); // sambung ulang untuk mengambil data yang benar
        return false;
      }
    },
    [id, userId],
  );

  const wire = useMemo<Wire>(
    () => ({
      send: (to, data) => {
        if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify({ to, data }));
      },
      listen: (f) => {
        listeners.current.add(f);
        return () => {
          listeners.current.delete(f);
        };
      },
    }),
    [],
  );
  // Di layar, pesan pribadi ikut tampil sebagai obrolan biasa. Gabungannya hanya ada di browser ini.
  const shown = useMemo(() => {
    if (!project || !directs.length) return project;
    const mine = directs.map((d): Message => ({
      id: d.id,
      thread: directThread(d.from === userId ? d.to : d.from),
      from: d.from,
      text: d.text,
      at: d.at,
    }));
    return {
      ...project,
      messages: [
        ...project.messages,
        ...mine.filter((m) => project.members.some((x) => x.id === personOf(m.thread))),
      ],
    };
  }, [project, directs, userId]);
  return { project: shown, people, status, send, wire, opened };
}
