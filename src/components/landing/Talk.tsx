import { type AgentRole, createSample } from "@/shared";
import { useEffect, useRef, useState } from "react";
import { Face } from "./Face";

const slides = createSample().outputs[1].units.length;
const lines: { ask: string; from: string; role: AgentRole; reply: string }[] = [
  {
    ask: "buatkan proposal dari brief kemarin dong",
    from: "Penulis",
    role: "penulis",
    reply: "Drafnya sudah jadi, dan totalnya tetap Rp45 juta",
  },
  {
    ask: "sekalian slides buat calon sponsor",
    from: "Desainer",
    role: "desainer",
    reply: `Ini ${slides} slide, satu gagasan per halaman`,
  },
  {
    ask: "ada yang janggal nggak?",
    from: "Reviewer",
    role: "reviewer",
    reply: "Ada. Biaya sertifikat belum punya pos sendiri",
  },
  {
    ask: "oke, bagi tugasnya ke tim ya",
    from: "Synapse",
    role: "umum",
    reply: "Beres! Budi, Sari, dan Rina sudah dapat bagiannya",
  },
];

/** Percakapan yang muncul satu per satu saat masuk layar. */
export function Talk() {
  const list = useRef<HTMLOListElement>(null);
  const [seen, setSeen] = useState(0);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            setSeen((n) => Math.max(n, Number((e.target as HTMLElement).dataset.n)));
            observer.unobserve(e.target);
          }
      },
      { rootMargin: "0px 0px -18% 0px" },
    );
    for (const item of list.current!.children) observer.observe(item);
    return () => observer.disconnect();
  }, []);
  return (
    <ol ref={list} className="mx-auto max-w-2xl space-y-7 md:space-y-9">
      {lines.map((l, i) => (
        <li key={l.ask} data-n={i + 1} className={`talk space-y-4 ${seen > i ? "talk-on" : ""}`}>
          <p className="ml-auto w-fit max-w-[85%] rounded-[1.5rem] bg-[#1f3df0] px-5 py-2.5 text-lg text-white">
            <span className="sr-only">Kamu: </span>
            {l.ask}
          </p>
          <p className="flex items-center gap-3 md:gap-5">
            <Face role={l.role} happy={i === lines.length - 1} className="-my-3 size-22 md:size-28" />
            <span>
              <span className="block text-[0.9375rem] text-muted-foreground">{l.from}</span>
              <span className="t-heading block">{l.reply}</span>
            </span>
          </p>
        </li>
      ))}
    </ol>
  );
}
