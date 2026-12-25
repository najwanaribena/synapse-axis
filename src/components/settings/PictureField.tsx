import { ImageUp, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { savePicture } from "@/state/home";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";

/** Ukuran hasil. Sampul 5:1, sama dengan bentuk tampilnya, jadi yang terlihat saat mengatur sama dengan hasilnya. */
const sizes = { icon: [256, 256], cover: [1500, 300] } as const;
type Shape = keyof typeof sizes;
type Noun = "gambar" | "logo" | "foto";
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

const open = (file: File) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const url = URL.createObjectURL(file),
      image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (image.naturalWidth) done(image);
      else fail();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      fail();
    };
    image.src = url;
  });

function Crop({
  image,
  shape,
  noun,
  onDone,
  onCancel,
}: {
  image: HTMLImageElement;
  shape: Shape;
  noun: Noun;
  onDone: (url: string) => void;
  onCancel: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    [width, height] = sizes[shape];
  const last = useRef<[number, number] | null>(null);
  // x dan y dari -1 sampai 1: 0 di tengah, dan ujungnya tepat di tepi gambar.
  const ratios = [width / image.naturalWidth, height / image.naturalHeight],
    fit = Math.max(...ratios);
  // Gambar profil boleh dikecilkan sampai utuh, supaya logo yang lebar tidak terpotong.
  const smallest = shape === "icon" ? Math.min(...ratios) / fit : 1;
  const [at, setAt] = useState({ x: 0, y: 0, zoom: noun === "logo" ? smallest : 1 });
  const extra = (zoom: number) => ({
    x: (image.naturalWidth * fit * zoom - width) / 2,
    y: (image.naturalHeight * fit * zoom - height) / 2,
  });
  const move = (dx: number, dy: number) =>
    setAt((a) => {
      const e = extra(a.zoom);
      return {
        ...a,
        x: e.x > 0.5 ? clamp(a.x + dx / e.x, -1, 1) : 0,
        y: e.y > 0.5 ? clamp(a.y + dy / e.y, -1, 1) : 0,
      };
    });
  useEffect(() => {
    const pen = canvas.current!.getContext("2d")!,
      e = extra(at.zoom);
    // Logo transparan biasanya dibuat untuk latar putih, jadi tetap terbaca di mode gelap.
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, width, height);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(
      image,
      e.x * (at.x - 1),
      e.y * (at.y - 1),
      image.naturalWidth * fit * at.zoom,
      image.naturalHeight * fit * at.zoom,
    );
  }, [image, at]);
  const save = () => {
    const url = canvas.current!.toDataURL("image/webp", 0.82);
    // Safari belum bisa menulis WebP dan memberi PNG, yang terlalu besar untuk sampul.
    onDone(
      shape === "cover" && url.startsWith("data:image/png")
        ? canvas.current!.toDataURL("image/jpeg", 0.82)
        : url,
    );
  };
  return (
    <>
      <canvas
        ref={canvas}
        width={width}
        height={height}
        tabIndex={0}
        role="img"
        aria-label="Pratinjau. Pakai tombol panah untuk menggeser gambar."
        className={`cursor-grab touch-none ${noun === "foto" ? "rounded-full" : "rounded-2xl"} border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing ${shape === "icon" ? "mx-auto size-52" : "aspect-[5/1] w-full"}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = [e.clientX, e.clientY];
        }}
        onPointerMove={(e) => {
          if (!last.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const ratio = width / e.currentTarget.clientWidth,
            [x, y] = last.current;
          last.current = [e.clientX, e.clientY];
          move((e.clientX - x) * ratio, (e.clientY - y) * ratio);
        }}
        onKeyDown={(e) => {
          const step = (
            { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<
              string,
              [number, number]
            >
          )[e.key];
          if (step) {
            e.preventDefault();
            move(step[0] * width * 0.03, step[1] * width * 0.03);
          }
        }}
      />
      <label className="flex items-center gap-3 text-sm font-medium">
        Perbesar
        <input
          type="range"
          min={smallest}
          max={3}
          step={0.01}
          value={at.zoom}
          onChange={(e) => {
            const zoom = Number(e.target.value),
              room = extra(zoom);
            setAt({ zoom, x: room.x > 0.5 ? at.x : 0, y: room.y > 0.5 ? at.y : 0 });
          }}
          className="h-9 min-w-0 flex-1 rounded-full accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </label>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="button" onClick={save}>
          Pakai {noun}
        </Button>
      </DialogFooter>
    </>
  );
}

/** Memilih gambar, mengatur posisinya, lalu mengembalikan hasil yang sudah dikecilkan. String kosong berarti dihapus. */
export function PictureField({
  shape,
  label,
  noun = "gambar",
  note,
  value = "",
  fallback,
  onChange,
}: {
  shape: Shape;
  label: string;
  /** Sebutannya di tombol. Logo dimulai dalam keadaan utuh. */ noun?: Noun;
  note?: string;
  value?: string;
  /** Isi kotak kecil selama belum ada gambar. */ fallback?: ReactNode;
  onChange: (url: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null),
    [image, setImage] = useState<HTMLImageElement | null>(null);
  const pick = async (file?: File) => {
    if (!file) return;
    try {
      setImage(await open(file));
    } catch {
      toast.error("Gambar ini tidak bisa dibuka", { description: "Coba file JPG, PNG, atau WebP." });
    }
  };
  return (
    <div
      role="group"
      aria-label={label}
      className={shape === "icon" ? "flex items-center gap-4" : "space-y-3"}
    >
      {shape === "icon" ? (
        <span
          aria-hidden
          className={`grid size-16 shrink-0 place-items-center overflow-hidden border bg-muted text-3xl ${noun === "foto" ? "rounded-full" : "rounded-2xl"}`}
        >
          {value ? <img src={value} alt="" className="size-full object-cover" /> : fallback}
        </span>
      ) : (
        value && (
          <img
            src={value}
            alt="Sampul sekarang"
            className="aspect-[5/1] w-full rounded-2xl border object-cover"
          />
        )
      )}
      <div className="min-w-0">
        <div className={"flex flex-wrap gap-2"}>
          <input
            ref={input}
            type="file"
            accept="image/*"
            hidden
            aria-label={label}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`${value ? "Ganti" : "Unggah"} ${noun}`}
            onClick={() => input.current?.click()}
          >
            <ImageUp /> {value ? "Ganti" : `Unggah ${noun}`}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Hapus ${noun}`}
              onClick={() => onChange("")}
            >
              <Trash2 /> Hapus
            </Button>
          )}
        </div>
        {note && <p className="mt-1.5 text-sm text-pretty text-muted-foreground">{note}</p>}
      </div>
      <Dialog
        open={!!image}
        onOpenChange={(on) => {
          if (!on) setImage(null);
        }}
      >
        <DialogContent className={shape === "cover" ? "sm:max-w-2xl" : ""}>
          <DialogHeader>
            <DialogTitle>Atur {noun}</DialogTitle>
            <DialogDescription>Geser gambarnya sampai pas.</DialogDescription>
          </DialogHeader>
          {image && (
            <Crop
              image={image}
              shape={shape}
              noun={noun}
              onCancel={() => setImage(null)}
              onDone={(url) => {
                setImage(null);
                onChange(url);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Untuk formulir: hasilnya baru dipakai setelah disimpan. */
export function PhotoInput({ name, start, fallback }: { name: string; start: string; fallback: ReactNode }) {
  const [url, setUrl] = useState(start);
  return (
    <>
      <input type="hidden" name={name} value={url} />
      <PictureField
        shape="icon"
        noun="foto"
        label="Foto profil"
        value={url}
        fallback={fallback}
        onChange={setUrl}
        note={
          url !== start
            ? "Tekan Simpan untuk memakainya."
            : url
              ? undefined
              : "Selama belum ada foto, huruf depan dan warnamu yang tampil."
        }
      />
    </>
  );
}

/** Sampul organisasi atau project yang sudah ada. Langsung tersimpan. */
export const OwnCover = ({
  owner,
  of: { id, cover },
  label,
  note,
}: {
  owner: "orgs" | "projects";
  of: { id: string; cover?: string };
  label: string;
  note?: string;
}) => (
  <PictureField
    shape="cover"
    label={label}
    note={note}
    value={cover}
    onChange={(url) =>
      void savePicture(owner, id, "cover", url, cover).then(
        (ok) => ok && toast.success(url ? "Gambar disimpan" : "Gambar dihapus"),
      )
    }
  />
);
