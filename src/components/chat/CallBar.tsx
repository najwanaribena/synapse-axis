import { type Call, nameOf } from "@/shared";
import { Maximize2, Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { roomName } from "@/state/chat";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { SaveNote } from "../SaveNote";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Textarea } from "../ui/textarea";

const problems: Record<string, string> = { NotAllowedError: "Izinnya ditolak. Buka lewat ikon gembok di samping alamat situs.", NotFoundError: "Perangkatnya tidak ditemukan.", NotReadableError: "Perangkatnya sedang dipakai aplikasi lain." };

/** Mikrofon atau kamera. Dimatikan berarti perangkatnya benar-benar dilepas, bukan cuma dibisukan. */
function useDevice(kind: "audio" | "video") {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const current = useRef<MediaStream | null>(null), wanted = useRef(false), request = useRef(0);
  // Izin bisa baru diberikan setelah pengguna berubah pikiran, jadi hanya permintaan terakhir yang dipakai.
  const stop = () => { wanted.current = false; request.current++; current.current?.getTracks().forEach((t) => t.stop()); current.current = null; };
  const toggle = async () => {
    if (wanted.current) { stop(); setStream(null); return; }
    wanted.current = true;
    const mine = ++request.current;
    try {
      const next = await navigator.mediaDevices.getUserMedia({ [kind]: true });
      if (mine !== request.current) { next.getTracks().forEach((t) => t.stop()); return; }
      current.current = next; setStream(next);
    } catch (e) {
      if (mine !== request.current) return;
      wanted.current = false;
      toast.error(`${kind === "audio" ? "Mikrofon" : "Kamera"} belum bisa dipakai. ${problems[(e as Error).name] ?? "Coba lagi, atau pakai browser lain."}`);
    }
  };
  useEffect(() => stop, []);
  return { stream, toggle };
}

/** Benar selama mikrofon menangkap suara, supaya pengguna yakin mikrofonnya bekerja. */
function useSpeaking(stream: MediaStream | null) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    if (!stream) return;
    const audio = new AudioContext(), meter = audio.createAnalyser(), data = new Uint8Array(meter.fftSize);
    audio.createMediaStreamSource(stream).connect(meter);
    const timer = setInterval(() => { meter.getByteTimeDomainData(data); setSpeaking(Math.sqrt(data.reduce((sum, v) => sum + (v - 128) ** 2, 0) / data.length) > 4); }, 150);
    return () => { clearInterval(timer); void audio.close(); setSpeaking(false); };
  }, [stream]);
  return speaking;
}

function Timer() {
  const [start] = useState(Date.now), [now, setNow] = useState(start);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const seconds = Math.floor((now - start) / 1000);
  return <span className="tabular-nums">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>;
}

const Camera = ({ stream }: { stream: MediaStream }) => <video ref={(el) => { if (el && el.srcObject !== stream) el.srcObject = stream; }} autoPlay muted playsInline aria-label="Kameramu" className="absolute inset-0 size-full -scale-x-100 object-cover" />;

function Active({ call, camera, onLeave }: { call: Call; camera: boolean; onLeave: (note: string) => void }) {
  const { project, me, mode } = useWorkspace();
  const [open, setOpen] = useState(camera), [note, setNote] = useState("");
  const mic = useDevice("audio"), cam = useDevice("video"), speaking = useSpeaking(mic.stream);
  useEffect(() => { if (camera) void cam.toggle(); }, []);
  const room = roomName(project, call.thread, me.id);
  const micButton = <Button variant={mic.stream ? "secondary" : "outline"} size="icon" aria-pressed={!!mic.stream} aria-label={mic.stream ? "Matikan mikrofon" : "Nyalakan mikrofon"} onClick={() => void mic.toggle()}>{mic.stream ? <Mic /> : <MicOff />}</Button>;
  const leave = <Button variant="destructive" onClick={() => onLeave(note.trim())}><PhoneOff /> Keluar</Button>;
  return (
    <>
      <section aria-label="Call yang sedang berjalan" className="flex shrink-0 items-center gap-2 border-b bg-accent px-3 py-2 text-sm md:px-4">
        <span className="flex -space-x-1.5 max-sm:hidden">{call.people.slice(0, 4).map((id) => <span key={id} className={`rounded-full ${id === me.id && speaking ? "ring-2 ring-[#2c9a5b]" : ""}`}><ActorAvatar project={project} id={id} /></span>)}</span>
        <p className="min-w-0 flex-1 truncate"><span className="font-semibold">Call {room}</span> <span className="text-muted-foreground"><Timer /></span></p>
        {micButton}<Button variant="outline" size="icon" aria-label="Buka layar call" onClick={() => setOpen(true)}><Maximize2 /></Button>{leave}
      </section>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }} className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto sm:max-w-3xl">
          <DialogHeader><DialogTitle>Call {room}</DialogTitle><DialogDescription>{mode === "demo" ? "Selama memakai data contoh, suara dan gambarmu tidak dikirim ke anggota lain." : "Kamu bisa menutup jendela ini tanpa keluar dari call."}</DialogDescription></DialogHeader>
          <ul aria-label="Peserta call" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[me.id, ...call.people.filter((id) => id !== me.id)].map((id) => (
              <li key={id} className={`relative grid aspect-[4/3] place-items-center overflow-hidden rounded-2xl bg-muted ${id === me.id && speaking ? "ring-3 ring-[#2c9a5b]" : ""}`}>
                {id === me.id && cam.stream ? <Camera stream={cam.stream} /> : <span className="scale-150"><ActorAvatar project={project} id={id} size="lg" /></span>}
                <span className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white"><span className="truncate">{id === me.id ? "Kamu" : nameOf(project, id)}</span>{id === me.id && !mic.stream && <MicOff aria-label="Mikrofon mati" className="size-3" />}</span>
              </li>
            ))}
          </ul>
          <div><label htmlFor="catatan-call" className="mb-1.5 block text-sm font-medium">Catatan call</label>
            <Textarea id="catatan-call" rows={3} maxLength={3900} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tulis keputusan di sini. Begitu kamu keluar, isinya dikirim ke obrolan." className="max-h-40" /></div>
          <div className="flex flex-wrap items-center justify-center gap-2">{micButton}<Button variant={cam.stream ? "secondary" : "outline"} size="icon" aria-pressed={!!cam.stream} aria-label={cam.stream ? "Matikan kamera" : "Nyalakan kamera"} onClick={() => void cam.toggle()}>{cam.stream ? <Video /> : <VideoOff />}</Button>{leave}</div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Tetap terpasang di semua halaman, jadi call tidak putus saat pindah ke Tugas atau Dokumen. */
export function CallBar({ camera, onOpenNotes }: { camera: boolean; onOpenNotes: () => void }) {
  const { project, me, send } = useWorkspace();
  const [saving, setSaving] = useState<string | null>(null);
  const call = project.calls.find((c) => c.people.includes(me.id));
  const leave = async (note: string) => { if (call && (await send({ type: "call.leave", thread: call.thread, note })) && note) setSaving(note); };
  return (
    <>
      {call && <Active key={`${call.thread}${me.id}`} call={call} camera={camera} onLeave={(note) => void leave(note)} />}
      {saving !== null && <SaveNote text={saving} onClose={() => setSaving(null)} onOpenNotes={onOpenNotes} />}
    </>
  );
}
