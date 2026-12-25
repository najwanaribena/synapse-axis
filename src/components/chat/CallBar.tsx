import { type Call, nameOf } from "@/shared";
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  MonitorX,
  NotebookPen,
  PhoneOff,
  Video,
  VideoOff,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { roomName } from "@/state/chat";
import { type Peer, useCall } from "@/state/call";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { SaveNote } from "../SaveNote";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";

const problems: Record<string, string> = {
  NotAllowedError: "Izinnya ditolak. Buka lewat ikon gembok di samping alamat situs.",
  NotFoundError: "Perangkatnya tidak ditemukan.",
  NotReadableError: "Perangkatnya sedang dipakai aplikasi lain.",
};

/** Mikrofon, kamera, atau layar. Dimatikan berarti perangkatnya benar-benar dilepas, bukan cuma dibisukan. */
function useDevice(kind: "mic" | "cam" | "screen") {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const current = useRef<MediaStream | null>(null),
    wanted = useRef(false),
    request = useRef(0);
  // Izin bisa baru diberikan setelah pengguna berubah pikiran, jadi hanya permintaan terakhir yang dipakai.
  const stop = () => {
    wanted.current = false;
    request.current++;
    current.current?.getTracks().forEach((t) => t.stop());
    current.current = null;
  };
  const toggle = async () => {
    if (wanted.current) {
      stop();
      setStream(null);
      return;
    }
    wanted.current = true;
    const mine = ++request.current;
    try {
      const next = await (kind === "screen"
        ? navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 } } })
        : navigator.mediaDevices.getUserMedia(
            kind === "mic"
              ? { audio: true }
              : { video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24 } } },
          ));
      if (mine !== request.current) {
        next.getTracks().forEach((t) => t.stop());
        return;
      }
      const [track] = next.getTracks();
      if (kind === "screen") track.contentHint = "detail"; // tulisan tetap tajam
      // Perangkatnya dicabut, atau berbagi layar dihentikan dari tombol browser.
      track.addEventListener("ended", () => {
        if (current.current === next) {
          stop();
          setStream(null);
        }
      });
      current.current = next;
      setStream(next);
    } catch (e) {
      if (mine !== request.current) return;
      wanted.current = false;
      if (kind === "screen" && (e as Error).name === "NotAllowedError") return; // batal memilih layar
      toast.error(
        `${{ mic: "Mikrofon", cam: "Kamera", screen: "Berbagi layar" }[kind]} belum bisa dipakai. ${problems[(e as Error).name] ?? "Coba lagi, atau pakai browser lain."}`,
      );
    }
  };
  useEffect(() => stop, []);
  return { stream, toggle };
}

/** Benar selama ada suara, supaya terlihat siapa yang bicara. */
function useSpeaking(stream: MediaStream | null) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    if (!stream?.getAudioTracks().length) return;
    const audio = new AudioContext(),
      meter = audio.createAnalyser(),
      data = new Uint8Array(meter.fftSize);
    audio.createMediaStreamSource(stream).connect(meter);
    const timer = setInterval(() => {
      meter.getByteTimeDomainData(data);
      setSpeaking(Math.sqrt(data.reduce((sum, v) => sum + (v - 128) ** 2, 0) / data.length) > 4);
    }, 150);
    return () => {
      clearInterval(timer);
      void audio.close();
      setSpeaking(false);
    };
  }, [stream]);
  return speaking;
}

function Timer({ since: start }: { since: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const seconds = Math.max(0, Math.floor((now - start) / 1000));
  return (
    <span className="tabular-nums">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

const Picture = ({ stream, label, className }: { stream: MediaStream; label: string; className: string }) => (
  <video
    ref={(el) => {
      if (el && el.srcObject !== stream) el.srcObject = stream;
    }}
    autoPlay
    muted
    playsInline
    aria-label={label}
    className={`absolute inset-0 size-full ${className}`}
  />
);
/** Suara peserta lain. Terpisah dari gambarnya, supaya tetap terdengar saat layar call ditutup. */
const Voice = ({ stream }: { stream: MediaStream }) => (
  <audio
    ref={(el) => {
      if (el && el.srcObject !== stream) el.srcObject = stream;
    }}
    autoPlay
  />
);

function Tile({
  id,
  name,
  peer,
  mic,
  cam,
  stream,
  voice,
}: {
  id: string;
  name: string;
  /** Kosong untuk diri sendiri. */ peer?: Peer | null;
  mic: boolean;
  cam: boolean;
  stream: MediaStream | null;
  voice: MediaStream | null;
}) {
  const { project } = useWorkspace(),
    speaking = useSpeaking(mic ? voice : null),
    mine = peer === undefined;
  return (
    <li
      className={`relative grid min-h-0 place-items-center overflow-hidden rounded-2xl border bg-background ${speaking ? "ring-3 ring-[#2c9a5b]" : ""}`}
    >
      {cam && stream ? (
        <Picture
          stream={stream}
          label={mine ? "Kameramu" : "Kamera peserta"}
          className={`object-cover ${mine ? "-scale-x-100" : ""}`}
        />
      ) : (
        <span className="scale-200">
          <ActorAvatar project={project} id={id} size="lg" />
        </span>
      )}
      {!mine && !peer?.ready && (
        <span
          role="status"
          className="absolute top-2 left-2 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white"
        >
          {peer?.stuck ? "Belum bisa tersambung" : "Menyambungkan"}
        </span>
      )}
      <span className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white">
        <span className="truncate">{name}</span>
        {!mic && <MicOff aria-label="Mikrofon mati" className="size-3" />}
      </span>
    </li>
  );
}

/** Kotak peserta selalu memenuhi layar, berapa pun orangnya. */
const columns: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2",
  4: "grid-cols-2",
  5: "grid-cols-2 lg:grid-cols-3",
  6: "grid-cols-2 lg:grid-cols-3",
};

function Active({
  call,
  open,
  onOpen,
  onLeave,
  onMoved,
}: {
  call: Call;
  open: boolean;
  onOpen: (open: boolean) => void;
  onLeave: (note: string) => void;
  onMoved: () => void;
}) {
  const { project, me, wire, opened } = useWorkspace();
  const stage = useRef<HTMLElement>(null),
    [note, setNote] = useState(""),
    [writing, setWriting] = useState(false);
  const mic = useDevice("mic"),
    cam = useDevice("cam"),
    screen = useDevice("screen"),
    speaking = useSpeaking(mic.stream);
  const peers = useCall({
    me: me.id,
    call,
    wire,
    opened,
    media: { mic: mic.stream, cam: cam.stream, screen: screen.stream },
    onMoved,
  });
  useEffect(() => {
    void mic.toggle();
  }, []);
  useEffect(() => {
    if (open) stage.current?.focus();
  }, [open]);
  const room = roomName(project, call.thread),
    others = call.people.filter((id) => id !== me.id);
  const micButton = (
    <Button
      variant={mic.stream ? "default" : "outline"}
      size="icon"
      aria-pressed={!!mic.stream}
      aria-label={mic.stream ? "Matikan mikrofon" : "Nyalakan mikrofon"}
      onClick={() => void mic.toggle()}
    >
      {mic.stream ? <Mic /> : <MicOff />}
    </Button>
  );
  const leave = (
    <Button
      variant="destructive"
      className="bg-[#c22b22]! text-white! hover:bg-[#a8241c]!"
      onClick={() => onLeave(note.trim())}
    >
      <PhoneOff /> Keluar
    </Button>
  );
  const voices = Object.entries(peers).map(
    ([id, p]) => p.media.mic && <Voice key={id} stream={p.media.mic} />,
  );
  const shared = [
    ...others.flatMap((id) => {
      const p = peers[id];
      return p?.ready && p.on.screen && p.media.screen ? [{ id, stream: p.media.screen }] : [];
    }),
    ...(screen.stream ? [{ id: me.id, stream: screen.stream }] : []),
  ];
  const canShare = "getDisplayMedia" in (navigator.mediaDevices ?? {}); // browser HP belum bisa
  if (!open)
    return (
      <section
        aria-label="Room yang sedang berjalan"
        className="flex shrink-0 items-center gap-2 border-b bg-accent px-3 py-2 text-sm md:px-4"
      >
        <span className="flex -space-x-1.5 max-sm:hidden">
          {call.people.slice(0, 4).map((id) => (
            <span
              key={id}
              className={`rounded-full ${id === me.id && speaking ? "ring-2 ring-[#2c9a5b]" : ""}`}
            >
              <ActorAvatar project={project} id={id} />
            </span>
          ))}
        </span>
        <p className="min-w-0 flex-1 truncate">
          <span className="font-semibold">Room {room}</span>{" "}
          <span className="text-muted-foreground">
            <Timer since={call.startedAt} />
          </span>
        </p>
        {micButton}
        <Button variant="outline" size="icon" aria-label="Buka layar room" onClick={() => onOpen(true)}>
          <Maximize2 />
        </Button>
        {leave}
        {voices}
      </section>
    );
  return (
    <section
      ref={stage}
      tabIndex={-1}
      aria-label={`Room ${room}`}
      className="flex min-h-0 flex-1 flex-col gap-3 bg-[var(--stage)] p-3 text-sm outline-none md:p-4"
    >
      <div className="flex shrink-0 items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base">
            Room {room}{" "}
            <span className="font-normal text-muted-foreground">
              <Timer since={call.startedAt} />
            </span>
          </h1>
          <p className="truncate text-muted-foreground">
            {others.length
              ? "Buka menu lain kapan saja, kamu tetap di room"
              : "Belum ada orang lain. Anggota tim bisa masuk dari halaman Obrolan"}
          </p>
        </div>
        <Button variant="outline" onClick={() => onOpen(false)}>
          <Minimize2 /> Kecilkan
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        {shared.map(({ id, stream }) => (
          <figure
            key={id}
            className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-2xl border bg-[#0e0e10]"
          >
            <Picture
              stream={stream}
              label={`Layar ${id === me.id ? "yang kamu bagikan" : nameOf(project, id)}`}
              className="object-contain"
            />
            <figcaption className="absolute bottom-2 left-2 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white">
              {id === me.id ? "Layarmu, terlihat semua peserta" : `Layar ${nameOf(project, id)}`}
            </figcaption>
          </figure>
        ))}
        <ul
          aria-label="Peserta room"
          className={
            shared.length
              ? "flex h-24 shrink-0 gap-3 overflow-x-auto *:aspect-[4/3] *:shrink-0 lg:h-auto lg:w-52 lg:flex-col lg:overflow-x-visible lg:overflow-y-auto"
              : `grid min-h-0 flex-1 auto-rows-fr gap-3 ${columns[call.people.length] ?? "grid-cols-2 lg:grid-cols-4"}`
          }
        >
          <Tile
            id={me.id}
            name="Kamu"
            mic={!!mic.stream}
            cam={!!cam.stream}
            stream={cam.stream}
            voice={mic.stream}
          />
          {others.map((id) => {
            const peer = peers[id] ?? null;
            return (
              <Tile
                key={id}
                id={id}
                name={nameOf(project, id)}
                peer={peer}
                mic={!!peer?.on.mic}
                cam={!!peer?.on.cam && peer.ready}
                stream={peer?.media.cam ?? null}
                voice={peer?.media.mic ?? null}
              />
            );
          })}
        </ul>
        {writing && (
          <div className="flex shrink-0 flex-col rounded-2xl border bg-background p-3 lg:w-80">
            <label htmlFor="catatan-call" className="mb-1.5 font-medium">
              Catatan room
            </label>
            <Textarea
              id="catatan-call"
              autoFocus
              maxLength={3900}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tulis keputusan di sini. Begitu kamu keluar, isinya dikirim ke obrolan."
              className="field-sizing-fixed min-h-20 flex-1 resize-none"
            />
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-center gap-2">
        {micButton}
        <Button
          variant={cam.stream ? "default" : "outline"}
          size="icon"
          aria-pressed={!!cam.stream}
          aria-label={cam.stream ? "Matikan kamera" : "Nyalakan kamera"}
          onClick={() => void cam.toggle()}
        >
          {cam.stream ? <Video /> : <VideoOff />}
        </Button>
        {canShare && (
          <Button
            variant={screen.stream ? "default" : "outline"}
            aria-pressed={!!screen.stream}
            aria-label={screen.stream ? "Berhenti berbagi layar" : "Bagikan layar"}
            onClick={() => void screen.toggle()}
          >
            {screen.stream ? <MonitorX /> : <MonitorUp />}
            <span className="max-sm:hidden">{screen.stream ? "Berhenti" : "Bagikan layar"}</span>
          </Button>
        )}
        <Button
          variant={writing ? "default" : "outline"}
          aria-pressed={writing}
          onClick={() => setWriting(!writing)}
        >
          <NotebookPen /> Catatan
        </Button>
        {leave}
      </div>
      {voices}
    </section>
  );
}

/**
 * Room suara. Setiap saluran punya satu: masuk dan keluar kapan saja, lalu kamera dan layar dinyalakan di dalam.
 * Tetap terpasang di semua halaman, jadi tidak putus saat pindah ke Tugas atau Dokumen. `joined`: saluran yang room-nya dimasuki
 * dari tab ini. `open`: memenuhi halaman, bukan bar kecil.
 */
export function CallBar({
  joined,
  open,
  onOpen,
  onJoined,
  onOpenNotes,
}: {
  joined: string;
  open: boolean;
  onOpen: (open: boolean) => void;
  onJoined: (thread: string) => void;
  onOpenNotes: () => void;
}) {
  const { project, me, send } = useWorkspace();
  const [saving, setSaving] = useState<string | null>(null);
  const call = project.calls.find((c) => c.people.includes(me.id)),
    here = !!call && joined === call.thread,
    inside = useRef(false);
  const leave = async (note: string) => {
    inside.current = false;
    if (call && (await send({ type: "call.leave", thread: call.thread, note }))) {
      onJoined("");
      if (note) setSaving(note);
    }
  };
  // Dikeluarkan server karena sambungannya terlalu lama putus.
  useEffect(() => {
    if (here) inside.current = true;
    else if (inside.current && !call) {
      inside.current = false;
      onJoined("");
      toast("Kamu keluar dari room karena koneksinya terputus.");
    }
  }, [here, !call]);
  return (
    <>
      {call && here && (
        <Active
          key={`${call.thread}${me.id}`}
          call={call}
          open={open}
          onOpen={onOpen}
          onLeave={(note) => void leave(note)}
          onMoved={() => {
            inside.current = false;
            onJoined("");
            toast("Room dilanjutkan di tab lain.");
          }}
        />
      )}
      {/* Halaman baru dimuat ulang, atau call-nya dibuka di tab lain. */}
      {call && !here && (
        <section
          aria-label="Room yang sedang berjalan"
          className="flex shrink-0 items-center gap-2 border-b bg-accent px-3 py-2 text-sm md:px-4"
        >
          <p className="min-w-0 flex-1 truncate">
            Kamu masih di <span className="font-semibold">Room {roomName(project, call.thread)}</span>
          </p>
          <Button
            size="sm"
            onClick={() => {
              onOpen(true);
              onJoined(call.thread);
            }}
          >
            Sambung di sini
          </Button>
          <Button variant="outline" size="sm" onClick={() => void leave("")}>
            Keluar
          </Button>
        </section>
      )}
      {saving !== null && (
        <SaveNote text={saving} onClose={() => setSaving(null)} onOpenNotes={onOpenNotes} />
      )}
    </>
  );
}
