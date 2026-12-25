import { Mic, Square } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "../ui/button";

/** Bagian dari Web Speech API yang dipakai di sini. TypeScript belum punya tipenya. */
interface Recognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type Maker = new () => Recognizer;
const maker = () => {
  const w = window as { SpeechRecognition?: Maker; webkitSpeechRecognition?: Maker };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const problems: Record<string, string> = {
  "not-allowed": "Izinkan mikrofon di browser dulu, lalu coba lagi.",
  "service-not-allowed": "Browser ini tidak mengizinkan bicara jadi teks.",
  "audio-capture": "Mikrofon tidak ditemukan.",
  network: "Suaramu belum bisa diproses. Periksa internetmu, atau ketik saja.",
  "language-not-supported": "Browser ini belum mendukung bahasa Indonesia.",
};

/** Mengubah ucapan jadi teks di kotaknya, tanpa mengirimkannya. Tidak tampil di browser yang belum bisa. */
export function Dictate({
  text,
  onText,
  onListen,
}: {
  text: string;
  onText: (text: string) => void;
  onListen: (on: boolean) => void;
}) {
  const [on, show] = useState(false),
    setOn = (next: boolean) => {
      show(next);
      onListen(next);
    };
  const current = useRef<Recognizer | null>(null),
    written = useRef("");
  const drop = () => {
    const r = current.current;
    current.current = null;
    setOn(false);
    r?.abort();
  };
  useEffect(
    () => () => {
      const r = current.current;
      current.current = null;
      r?.abort();
    },
    [],
  );
  // Teksnya diketik atau dikirim saat masih mendengarkan: ucapan berikutnya tidak boleh menimpanya.
  // Diperiksa sebelum ucapan berikutnya masuk, sebab kata bisa datang beruntun.
  useLayoutEffect(() => {
    if (current.current && text !== written.current) drop();
  }, [text]);
  const Maker = maker();
  if (!Maker) return null;
  const start = () => {
    const r = new Maker(),
      before = text.trim() ? `${text.trimEnd()} ` : "";
    r.lang = "id-ID";
    r.interimResults = true;
    // Chrome di Android mengulang kata kalau diminta mendengarkan terus.
    r.continuous = matchMedia("(pointer: fine)").matches;
    r.onresult = ({ results }) => {
      if (current.current !== r) return;
      written.current = (
        before +
        Array.from(results, (x) => x[0].transcript.trim())
          .filter(Boolean)
          .join(" ")
      ).slice(0, 4000);
      onText(written.current);
    };
    r.onerror = ({ error }) => {
      if (current.current === r && problems[error]) toast.error(problems[error]);
    };
    r.onend = () => {
      if (current.current === r) {
        current.current = null;
        setOn(false);
      }
    };
    current.current = r;
    written.current = text;
    setOn(true);
    try {
      r.start();
    } catch {
      drop();
      toast.error("Mikrofon belum bisa dipakai. Coba lagi.");
    }
  };
  return (
    <>
      <span role="status" className="sr-only">
        {on && "Mendengarkan"}
      </span>
      <Button
        type="button"
        variant={on ? "destructive" : "ghost"}
        size="icon"
        aria-pressed={on}
        aria-label={on ? "Berhenti mendengarkan" : "Bicara untuk mengisi"}
        title={on ? "Berhenti" : "Bicara"}
        onClick={() => (on ? current.current?.stop() : start())}
      >
        {on ? <Square className="fill-current" /> : <Mic />}
      </Button>
    </>
  );
}
