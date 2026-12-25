import { createSample, currentContent, nameOf } from "@/shared";
import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { ActorAvatar } from "../ActorAvatar";
import { Slide } from "../Slide";
import { Face } from "./Face";

const sample = createSample();
const tints = ["tint-blue", "tint-green", "tint-pink", "tint-amber"];
const says = [
  "Bagi tugas ke orang yang tepat",
  "Rapikan satu bagian, sisanya tetap utuh",
  "Ubah brief menjadi slides yang ringkas",
  "Temukan angka yang tidak cocok",
];

function Scene({ index }: { index: number }) {
  const slides = sample.outputs[1].units,
    card = "arrive t-small w-full max-w-md rounded-2xl slab bg-card p-5";
  if (index === 0)
    return (
      <ul className={`${card} divide-y py-1`}>
        {["t2", "t3", "t21", "t24"]
          .map((id) => sample.tasks.find((t) => t.id === id)!)
          .map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-3">
              <ActorAvatar project={sample} id={t.owner} />
              <span className="flex-1 font-medium">{t.title}</span>
              <span className="text-muted-foreground">{nameOf(sample, t.owner)}</span>
            </li>
          ))}
      </ul>
    );
  if (index === 1)
    return (
      <div className={card}>
        <p className="font-semibold">Latar belakang</p>
        <p className="mt-1.5">
          <del className="rounded-xs bg-tag-red text-tag-red-ink">
            Banyak mahasiswa sebenarnya punya ide, tetapi mereka jarang mendapat kesempatan untuk mencobanya.
          </del>{" "}
          <ins className="rounded-xs bg-tag-green text-tag-green-ink no-underline">
            Banyak mahasiswa punya ide, tetapi jarang bisa mencobanya.
          </ins>
        </p>
      </div>
    );
  if (index === 2)
    return (
      <div className="arrive w-full max-w-sm">
        <div className="overflow-hidden rounded-2xl slab">
          <Slide content={currentContent(slides[0])} />
        </div>
      </div>
    );
  return (
    <ul className={`${card} space-y-3`}>
      {["Total anggaran sama di proposal dan slides", "Pendaftaran tetap gratis"].map((t) => (
        <li key={t} className="flex gap-2.5">
          <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-tag-green-ink" />
          {t}
        </li>
      ))}
      <li className="flex gap-2.5 border-t pt-3 font-medium text-ai-ink">
        <ArrowRight aria-hidden className="mt-0.5 size-4 shrink-0" />
        Biaya sertifikat belum punya pos sendiri
      </li>
    </ul>
  );
}

/** Daftar agent di kiri, contoh pekerjaannya di kanan. */
export function Agents() {
  const [open, setOpen] = useState(0);
  return (
    <div className="grid gap-6 lg:grid-cols-[5fr_7fr] lg:gap-10">
      <ul className="flex flex-col gap-1">
        {sample.agents.map((a, i) => (
          <li key={a.id} className="flex-1">
            <button
              type="button"
              aria-pressed={open === i}
              onClick={() => setOpen(i)}
              className={`flex size-full items-center gap-4 rounded-[1.5rem] p-4 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 ${open === i ? tints[i] : "hover:bg-muted"}`}
            >
              <Face role={a.role} className="-my-2 size-18" />
              <span>
                <span className="block text-[0.9375rem] text-muted-foreground">{a.name}</span>
                <span className="t-heading block">{says[i]}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div
        className={`tint ${tints[open]} grid min-h-[24rem] content-center justify-items-center rounded-[1.75rem] p-5 md:min-h-[29rem] md:p-8`}
      >
        <Face key={`f${open}`} role={sample.agents[open].role} happy className="pop -mb-3 size-36" />
        <Scene key={open} index={open} />
      </div>
    </div>
  );
}
