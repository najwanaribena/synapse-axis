import type { AgentRole } from "@/shared";
import { Dialog } from "radix-ui";
import { useLayoutEffect, useState } from "react";
import { Face } from "./landing/Face";
import { Button } from "./ui/button";

const steps: { view: string; role: AgentRole; title: string; text: string }[] = [
  {
    view: "beranda",
    role: "umum",
    title: "Ini Beranda",
    text: "Tulis apa yang kamu butuhkan di sini, misalnya “buatkan proposal acara”. Agent, yaitu AI di Synapse, akan mengerjakannya.",
  },
  {
    view: "agent",
    role: "penulis",
    title: "Agent",
    text: "Semua percakapan dengan agent tersimpan di sini. Teman satu tim bisa membacanya dan ikut bertanya.",
  },
  {
    view: "obrolan",
    role: "desainer",
    title: "Obrolan",
    text: "Kirim pesan ke tim atau ke satu orang. Mau bicara, video, atau berbagi layar? Masuk ke room.",
  },
  {
    view: "tugas",
    role: "umum",
    title: "Tugas",
    text: "Lihat siapa mengerjakan apa, dan kapan harus selesai. Agent juga bisa diberi tugas.",
  },
  {
    view: "dokumen",
    role: "reviewer",
    title: "Dokumen",
    text: "Surat, proposal, slides, dan tabel buatan agent masuk ke sini sebagai draf. Mau ubah satu kalimat? Blok teksnya, lalu minta agent. Ketua memeriksa dan menyetujuinya, lalu bisa diunduh jadi PDF atau Excel.",
  },
  {
    view: "catatan",
    role: "penulis",
    title: "Catatan",
    text: "Simpan keputusan tim di sini, atau unggah PDF, Word, Excel, dan foto. Agent membacanya dulu sebelum bekerja.",
  },
];

const keyOf = (userId: string) => `synapse-tur-${userId}`;
export const tourSeen = (userId: string) => {
  try {
    return !!localStorage.getItem(keyOf(userId));
  } catch {
    return true;
  }
};

/** Keliling singkat saat pertama masuk. Halamannya ikut terbuka, dan menunya disorot lewat `data-tour`. */
export function Tour({
  userId,
  onView,
  onClose,
}: {
  userId: string;
  onView: (id: string) => void;
  onClose: () => void;
}) {
  const [at, setAt] = useState(0),
    [spot, setSpot] = useState<DOMRect | null>(null);
  const step = steps[at],
    last = at === steps.length - 1;
  useLayoutEffect(() => {
    // Di HP, halaman yang tidak punya tab sendiri ada di balik tombol Lainnya.
    const measure = () =>
      setSpot(
        (
          document.querySelector(`[data-tour="${step.view}"]`) ??
          document.querySelector('[data-tour="lainnya"]')
        )?.getBoundingClientRect() ?? null,
      );
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [step.view]);
  const go = (next: number) => {
    setAt(next);
    onView(steps[next].view);
  };
  const close = () => {
    try {
      localStorage.setItem(keyOf(userId), "sudah");
    } catch {
      /* turnya muncul lagi lain kali */
    }
    onClose();
  };
  // Kartunya selalu di bawah, jadi isi halaman tetap terlihat dan tombolnya tidak berpindah.
  const place = !spot
    ? { left: 16, bottom: 16 }
    : innerWidth < 768
      ? { left: 12, right: 12, bottom: innerHeight - spot.top + 14 }
      : { left: spot.right + 28, bottom: 28 };
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50" />
        {spot && (
          <span
            aria-hidden
            className="pointer-events-none fixed z-50 rounded-full shadow-[0_0_0_200vmax_#14151840] outline-3 outline-offset-2 outline-primary motion-safe:transition-all motion-safe:duration-300"
            style={{ left: spot.left, top: spot.top, width: spot.width, height: spot.height }}
          />
        )}
        <Dialog.Content
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed z-60 max-w-md rounded-[1.5rem] border bg-popover p-5 text-popover-foreground shadow-[0_4px_0_var(--lip)] outline-none max-md:mx-auto"
          style={place}
        >
          <div aria-live="polite" className="flex items-start gap-3">
            <Face key={step.view} role={step.role} happy className="pop -mt-1 -ml-2 size-20" />
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-lg font-semibold">{step.title}</Dialog.Title>
              <Dialog.Description className="mt-1 text-[0.9375rem] leading-relaxed text-pretty text-muted-foreground">
                {step.text}
              </Dialog.Description>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <span className="mr-auto text-sm text-muted-foreground tabular-nums">
              {at + 1} dari {steps.length}
            </span>
            {at > 0 ? (
              <Button variant="ghost" onClick={() => go(at - 1)}>
                Kembali
              </Button>
            ) : (
              <Button variant="ghost" onClick={close}>
                Lewati
              </Button>
            )}
            <Button
              autoFocus
              onClick={() => {
                if (!last) return go(at + 1);
                close();
                onView("beranda");
              }}
            >
              {last ? "Mulai" : "Lanjut"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
