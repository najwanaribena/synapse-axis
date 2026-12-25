import type { ActorId, Call } from "@/shared";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { Wire } from "./workspace";

/** Tiga jalur yang selalu dibuka ke setiap orang, menurut urutan ini. Yang tidak dipakai dibiarkan kosong. */
const slots = ["mic", "cam", "screen"] as const;
type Slot = (typeof slots)[number];
export type Media = Record<Slot, MediaStream | null>;
/** Satu peserta lain. `ready` berarti sudah tersambung, dan `on` berisi yang sedang ia nyalakan. */
export interface Peer {
  media: Media;
  on: Record<Slot, boolean>;
  ready: boolean;
  /** Sudah lama dicoba tetapi belum berhasil. */ stuck: boolean;
}
interface Link {
  pc: RTCPeerConnection;
  /** Nomor percobaan, supaya pesan dari percobaan lama diabaikan. */ no: string;
  tab: string;
  since: number;
  waiting: RTCIceCandidateInit[];
  senders: Partial<Record<Slot, RTCRtpSender>>;
}
interface Signal {
  tab: string;
  /** Tab yang dituju. */ for?: string;
  kind: "hello" | "hi" | "state" | "offer" | "answer" | "ice";
  no?: string;
  on?: Record<Slot, boolean>;
  sdp?: string;
  ice?: RTCIceCandidateInit;
}

/** Pembeda tab. Orang yang membuka dua tab hanya tersambung dari salah satunya. */
const TAB = crypto.randomUUID();
const PATIENCE = 12_000;
const nothing: Media = { mic: null, cam: null, screen: null };
const onOf = (m: Media) => ({ mic: !!m.mic, cam: !!m.cam, screen: !!m.screen });

/**
 * Menyambungkan suara dan gambar langsung antar-browser (WebRTC). Setiap orang tersambung ke semua orang lain, dan server
 * hanya meneruskan perkenalannya. Di setiap pasangan, yang id-nya lebih besar selalu yang menawarkan, jadi tidak pernah
 * ada dua tawaran yang bertabrakan. `onMoved` dipanggil kalau call ini dilanjutkan di tab lain.
 */
export function useCall({
  me,
  call,
  wire,
  opened,
  media: mine,
  onMoved,
}: {
  me: ActorId;
  call: Call;
  wire: Wire;
  opened: number;
  media: Media;
  onMoved: () => void;
}): Record<string, Peer> {
  const [peers, setPeers] = useState<Record<string, Peer>>({});
  const links = useRef(new Map<string, Link>()),
    media = useRef(mine),
    hello = useRef(() => {});
  media.current = mine;
  const moved = useRef(onMoved);
  moved.current = onMoved;
  const others = call.people.filter((id) => id !== me),
    latest = useRef(others);
  latest.current = others;

  useEffect(() => {
    let stopped = false,
      ice: RTCConfiguration | null = null;
    const turn = new Map<string, Promise<void>>(),
      all = links.current;
    const state = () => ({ on: onOf(media.current) });
    const say = (to: string | undefined, signal: Omit<Signal, "tab">) =>
      wire.send(to, { tab: TAB, ...signal });
    const patch = (id: string, change: Partial<Peer>) =>
      setPeers((p) => ({
        ...p,
        [id]: { ...(p[id] ?? { media: nothing, on: onOf(nothing), ready: false, stuck: false }), ...change },
      }));
    const drop = (id: string) => {
      all.get(id)?.pc.close();
      all.delete(id);
    };

    function open(id: string, tab: string, no: string): Link {
      drop(id);
      const pc = new RTCPeerConnection(ice!),
        link: Link = { pc, no, tab, since: Date.now(), waiting: [], senders: {} };
      all.set(id, link);
      let got = nothing;
      patch(id, { media: got, ready: false, stuck: false });
      pc.ontrack = ({ track, transceiver }) => {
        const slot = slots[pc.getTransceivers().indexOf(transceiver)];
        if (slot) {
          got = { ...got, [slot]: new MediaStream([track]) };
          patch(id, { media: got });
        }
      };
      pc.onicecandidate = ({ candidate }) => {
        if (candidate) say(id, { kind: "ice", for: tab, no, ice: candidate.toJSON() });
      };
      pc.onconnectionstatechange = () => {
        if (all.get(id) !== link) return;
        const ready = pc.connectionState === "connected";
        patch(id, ready ? { ready, stuck: false } : { ready });
      };
      return link;
    }
    const attach = (link: Link, transceiver: RTCRtpTransceiver, slot: Slot) => {
      transceiver.direction = "sendrecv";
      link.senders[slot] = transceiver.sender;
      return transceiver.sender.replaceTrack(media.current[slot]?.getTracks()[0] ?? null);
    };
    async function offer(id: string, tab: string) {
      const link = open(id, tab, crypto.randomUUID()),
        { pc, no } = link;
      // Semua jalur ada sejak awal, jadi menyalakan kamera atau berbagi layar nanti tidak perlu berkenalan lagi.
      for (const slot of slots)
        await attach(link, pc.addTransceiver(slot === "mic" ? "audio" : "video"), slot);
      await pc.setLocalDescription();
      say(id, { kind: "offer", for: tab, no, sdp: pc.localDescription!.sdp });
    }
    const flush = async (link: Link) => {
      for (const c of link.waiting.splice(0)) await link.pc.addIceCandidate(c);
    };

    async function receive(from: string, s: Signal) {
      if (stopped || (s.for && s.for !== TAB)) return;
      if (from === me) {
        if (s.kind === "hello" && s.tab !== TAB) moved.current();
        return;
      }
      if (!ice || !latest.current.includes(from)) return;
      const link = all.get(from);
      if (s.kind === "hello" || s.kind === "hi" || s.kind === "state") {
        patch(from, { on: { mic: !!s.on?.mic, cam: !!s.on?.cam, screen: !!s.on?.screen } });
        if (s.kind === "hello") say(from, { kind: "hi", for: s.tab, ...state() });
        const alive =
          link?.tab === s.tab &&
          (link.pc.connectionState === "connected" || Date.now() - link.since < PATIENCE);
        if (s.kind !== "state" && me > from && !alive) await offer(from, s.tab);
      } else if (s.kind === "offer") {
        const made = open(from, s.tab, s.no!);
        await made.pc.setRemoteDescription({ type: "offer", sdp: s.sdp! });
        for (const [i, slot] of slots.entries()) {
          const t = made.pc.getTransceivers()[i];
          if (t) await attach(made, t, slot);
        }
        await made.pc.setLocalDescription();
        say(from, { kind: "answer", for: s.tab, no: s.no, sdp: made.pc.localDescription!.sdp });
        await flush(made);
      } else if (!link || link.no !== s.no) return;
      else if (s.kind === "answer") {
        await link.pc.setRemoteDescription({ type: "answer", sdp: s.sdp! });
        await flush(link);
      } else if (link.pc.remoteDescription) await link.pc.addIceCandidate(s.ice);
      else link.waiting.push(s.ice!);
    }
    // Pesan dari satu orang dikerjakan berurutan.
    const stopListening = wire.listen((from, data) => {
      turn.set(
        from,
        (turn.get(from) ?? Promise.resolve())
          .then(() => receive(from, data as Signal))
          .catch((e) => {
            if (!stopped) console.warn("call:", e);
          }),
      );
    });
    hello.current = () => {
      if (ice) say(undefined, { kind: "hello", ...state() });
    };
    void api<RTCConfiguration>("/ice")
      .catch(() => ({ iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }] }))
      .then((value) => {
        if (stopped) return;
        ice = value;
        hello.current();
      });
    // Yang belum tersambung dicoba lagi, misalnya setelah pindah dari wifi ke data seluler.
    const retry = setInterval(() => {
      const missing = latest.current.filter(
        (id) =>
          all.get(id)?.pc.connectionState !== "connected" &&
          Date.now() - (all.get(id)?.since ?? 0) > PATIENCE,
      );
      for (const id of missing) if (all.has(id)) patch(id, { stuck: true });
      if (missing.length) hello.current();
    }, 4000);
    return () => {
      stopped = true;
      clearInterval(retry);
      stopListening();
      for (const id of [...all.keys()]) drop(id);
      setPeers({});
    };
  }, [call.thread, me, wire]);

  // Sambungan ke server baru pulih: pesan perkenalan yang terlewat diulang.
  useEffect(() => {
    hello.current();
  }, [opened]);
  useEffect(() => {
    for (const { senders } of links.current.values())
      for (const slot of slots) void senders[slot]?.replaceTrack(mine[slot]?.getTracks()[0] ?? null);
    wire.send(undefined, { tab: TAB, kind: "state", on: onOf(mine) } satisfies Signal);
  }, [mine.mic, mine.cam, mine.screen]);
  const names = others.join();
  useEffect(() => {
    for (const [id, link] of links.current)
      if (!others.includes(id)) {
        link.pc.close();
        links.current.delete(id);
      }
    setPeers((p) =>
      Object.keys(p).every((id) => others.includes(id))
        ? p
        : Object.fromEntries(Object.entries(p).filter(([id]) => others.includes(id))),
    );
  }, [names]);
  return peers;
}
