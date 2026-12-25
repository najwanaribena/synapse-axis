import { type AgentRole, type Content, createSample, currentContent } from "@/shared";
import { FileText, Globe, Mic, MonitorUp, PhoneOff, Video } from "lucide-react";
import type { ReactNode } from "react";
import { DocBody } from "../DocBody";
import { Slide } from "../Slide";
import { people } from "./people";
import { Face } from "./Face";

const sample = createSample();

/** Satu baris: kartu bergambar di satu sisi, gantungan 3D dan kalimatnya di sisi lain. `cut` membiarkan gambarnya terpotong tepi kartu. */
function Feature({
  charm,
  title,
  text,
  tint,
  flip,
  cut,
  children,
}: {
  charm: string;
  title: string;
  text: string;
  tint: string;
  flip?: boolean;
  cut?: boolean;
  children: ReactNode;
}) {
  return (
    <li className="grid items-center gap-x-12 gap-y-7 md:grid-cols-12">
      <div
        data-rise
        className={`tint ${tint} grid h-80 min-w-0 place-items-center overflow-hidden rounded-[2rem] px-5 md:col-span-7 md:h-[26rem] md:px-10 ${cut ? "pt-10 md:pt-14" : "py-8 md:py-14"} ${flip ? "md:order-last" : ""}`}
      >
        {children}
      </div>
      <div className="max-md:order-first md:col-span-5">
        <Charm name={charm} />
        <h2 data-rise className="t-row mt-3">
          {title}
        </h2>
        <p data-rise className="t-body mt-3 max-w-sm">
          {text}
        </p>
      </div>
    </li>
  );
}
const Charm = ({ name }: { name: string }) => (
  <img
    data-rise
    src={`/charms/${name}.webp`}
    alt=""
    width="288"
    height="288"
    loading="lazy"
    className="charm -ml-3 size-24 md:size-28"
  />
);

const SharedContext = () => (
  <div aria-hidden className="t-small relative h-full w-full max-w-md">
    <svg
      viewBox="0 0 384 208"
      preserveAspectRatio="none"
      className="absolute inset-0 size-full fill-none stroke-ai-ink"
      strokeWidth="1.5"
      strokeDasharray="4 8"
    >
      {[
        [92, 60],
        [92, 192],
        [92, 324],
        [292, 60],
        [292, 192],
        [292, 324],
      ].map(([a, b]) => (
        <path
          key={`${a}-${b}`}
          d={`M${a} 74C${a} 122 ${b} 112 ${b} 164`}
          className="animate-[flow_1.4s_linear_infinite]"
        />
      ))}
    </svg>
    <div className="absolute inset-x-0 top-0 flex justify-between gap-4">
      {sample.context.map((c) => (
        <div
          key={c.id}
          className="flex h-[4.5rem] min-w-0 flex-1 flex-col justify-center rounded-md border bg-card px-2.5 md:px-3"
        >
          <p className="flex items-center gap-1.5 font-medium whitespace-nowrap max-md:text-xs">
            <FileText className="size-3.5 shrink-0" />
            {c.name}
          </p>
          <p className="truncate text-muted-foreground">{c.text}</p>
        </div>
      ))}
    </div>
    <div className="absolute inset-x-0 bottom-0 flex justify-around">
      {(["penulis", "umum", "desainer"] as const).map((role) => (
        <Face key={role} role={role} className="-mb-4 size-22" />
      ))}
    </div>
  </div>
);

/** Satu orang di dalam room. Yang sedang bicara diberi garis hijau. */
const Seat = ({ name, color, talking }: { name: string; color: string; talking?: boolean }) => (
  <div
    className={`relative grid min-h-0 flex-1 place-items-center rounded-2xl bg-card ${talking ? "ring-3 ring-[#149a62]" : ""}`}
  >
    <span
      className="grid size-10 place-items-center rounded-full text-lg font-medium text-white md:size-14 md:text-2xl"
      style={{ background: color }}
    >
      {name[0]}
    </span>
  </div>
);

const VoiceRoom = () => (
  <div aria-hidden className="flex size-full max-w-lg flex-col gap-3 md:gap-4">
    <div className="flex min-h-0 flex-1 items-center gap-3 md:gap-4">
      <div className="min-w-0 flex-[3] overflow-hidden rounded-2xl slab">
        <Slide theme="malam" content={currentContent(sample.outputs[1].units[3])} />
      </div>
      <div className="flex h-full max-h-60 flex-1 flex-col gap-2.5 md:gap-3">
        <Seat {...people.rina} talking />
        <Seat {...people.budi} />
        <Seat {...people.sari} />
      </div>
    </div>
    <div className="flex justify-center gap-2.5">
      {[Mic, Video, MonitorUp].map((Icon, i) => (
        <span
          key={i}
          className="grid size-10 place-items-center rounded-full bg-[#1f3df0] text-white md:size-12"
        >
          <Icon className="size-5" />
        </span>
      ))}
      <span className="grid size-10 place-items-center rounded-full bg-[#c22b22] text-white md:size-12">
        <PhoneOff className="size-5" />
      </span>
    </div>
  </div>
);

const WebSearch = () => (
  <div aria-hidden className="t-small w-full max-w-md space-y-4">
    <p className="ml-auto w-fit rounded-[1.5rem] bg-[#1f3df0] px-5 py-2.5 text-base text-white">
      izin keramaian diurus ke mana?
    </p>
    <div className="flex items-end gap-2">
      <Face role="umum" happy className="-ml-3 size-20 md:size-24" />
      <div className="min-w-0 flex-1 rounded-2xl slab bg-card p-4 md:p-5">
        <p className="text-base">Ke kantor polisi sesuai skala acaranya</p>
        <p className="mt-3 flex w-fit items-center gap-1.5 rounded-full bg-accent px-3 py-1 font-medium text-ai-ink">
          <Globe className="size-3.5" />
          polri.go.id
        </p>
      </div>
    </div>
  </div>
);

const MiniBoard = () => (
  <div aria-hidden className="grid size-full grid-cols-3 gap-2.5 md:gap-4">
    {(
      [
        ["Dikerjakan", "Rinci anggaran", "umum"],
        ["Diperiksa", "Naskah poster", "penulis"],
        ["Selesai", "Susun slides", "desainer"],
      ] as const
    ).map(([name, task, role], i) => (
      <div key={name} className="flex flex-col rounded-t-2xl bg-card/60 px-2 pt-3 md:px-3">
        <p className="text-center text-xs font-medium md:text-sm">{name}</p>
        <div
          className={`board-card mt-auto mb-8 rounded-2xl bg-card p-2 pt-0 text-center text-xs font-medium slab md:text-sm ${["", "mb-14", "mb-20"][i]}`}
          style={{ animationDelay: `${i * -1.1}s` }}
        >
          <Face role={role} happy={i === 2} className="mx-auto -mt-7 size-16 md:size-24" />
          {task}
        </div>
      </div>
    ))}
  </div>
);

const letter: Content[] = [
  { layout: "kop", heading: "Himpunan Informatika", body: "Jl. Kampus No. 1, Bandung\nhimpunan@kampus.test" },
  { layout: "info", heading: "", body: "Nomor: 012/HI/XII/2026\nPerihal: Permohonan sponsor" },
  {
    layout: "surat",
    heading: "",
    body: "Kepada Yth.\nPimpinan PT Contoh Karya\ndi Bandung\n\nDengan hormat,\n\nHimpunan Informatika akan menyelenggarakan Hackathon Nusantara 2027, yaitu lomba 24 jam bagi 200 mahasiswa untuk membuat solusi digital bagi usaha kecil.\n\nKami membuka kesempatan bagi perusahaan Bapak/Ibu untuk menjadi sponsor, baik berupa dana, hadiah, maupun mentor pendamping peserta.",
  },
];
const Outputs = () => (
  <div aria-hidden className="relative size-full max-w-lg">
    <div className="absolute top-0 left-0 h-[130%] w-[66%] -rotate-3 space-y-[1.2em] rounded-md bg-white px-[2.2em] py-[2.2em] text-[0.4375rem] leading-normal text-[#0e0e10] shadow-md md:text-[0.625rem]">
      {letter.map((part) => (
        <DocBody key={part.layout} content={part} logo="/org/himpunan.svg" />
      ))}
    </div>
    <div className="absolute right-0 bottom-6 w-[68%] rotate-2 overflow-hidden rounded-lg shadow-xl md:bottom-9">
      <Slide theme="malam" content={currentContent(sample.outputs[1].units[0])} />
    </div>
  </div>
);

const bars: [string, AgentRole, string, string][] = [
  ["Izin aula", "umum", "1 / 4", "bg-[#2f4dff] text-white"],
  ["Cetak materi", "desainer", "3 / 6", "bg-[#ff5c9e] text-[#0e0e10]"],
  ["Gladi bersih", "penulis", "5 / 8", "bg-[#2cc27e] text-[#0e0e10]"],
];
const Schedule = () => (
  <div
    aria-hidden
    className="mt-8 grid grid-cols-7 gap-y-5 text-center text-xs text-muted-foreground md:gap-y-6 md:text-sm"
  >
    {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
      <span key={d}>{d}</span>
    ))}
    {bars.map(([name, role, column, color], i) => (
      <div
        key={name}
        className={`relative flex h-13 items-center rounded-full pr-12 pl-3 text-left text-xs leading-tight font-medium md:h-16 md:pr-24 md:pl-7 md:text-lg ${color}`}
        style={{ gridColumn: column, gridRow: i + 2 }}
      >
        {name}
        <Face
          role={role}
          happy={i === 2}
          className="absolute! -right-1 bottom-0 size-14 md:right-0 md:size-24"
        />
      </div>
    ))}
  </div>
);

export function Features() {
  return (
    <ul className="space-y-20 md:space-y-28">
      <Feature
        charm="obrolan"
        tint="tint-blue"
        title="Jelaskan sekali, semua agent paham"
        text="Tulis catatan, atau unggah PDF, Word, Excel, dan foto. Setiap agent langsung membacanya"
      >
        <SharedContext />
      </Feature>
      <Feature
        flip
        charm="cari"
        tint="tint-amber"
        title="Cari info tanpa pindah tab"
        text="Agent mencari di internet dan menyertakan link sumbernya, jadi gampang dicek"
      >
        <WebSearch />
      </Feature>
      <Feature
        cut
        charm="slides"
        tint="tint-pink"
        title="Ubah satu brief jadi proposal dan slides"
        text="Surat resmi dan anggaran juga bisa, tinggal unduh jadi PDF atau Excel"
      >
        <Outputs />
      </Feature>
      <Feature
        flip
        cut
        charm="papan"
        tint="tint-violet"
        title="Pantau orang dan AI di satu papan"
        text="Kamu tahu siapa mengerjakan apa, termasuk agent"
      >
        <MiniBoard />
      </Feature>
      <Feature
        charm="suara"
        tint="tint-green"
        title="Masuk room, langsung ngobrol"
        text="Bicara, nyalakan kamera, atau bagikan layar. Kalau perlu berdua saja, ada pesan pribadi"
      >
        <VoiceRoom />
      </Feature>
      <li>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-3 md:mb-10">
          <div>
            <Charm name="jadwal" />
            <h2 data-rise className="t-row mt-3 max-w-xl">
              Lihat jadwal bentrok sebelum terlambat
            </h2>
          </div>
          <p data-rise className="t-body max-w-xs">
            Tugas yang waktunya bertabrakan langsung ditandai di jadwal
          </p>
        </div>
        <div
          data-rise
          className="tint tint-amber min-w-0 rounded-[2rem] px-2 pt-1 pb-8 md:px-10 md:pt-2 md:pb-12"
        >
          <Schedule />
        </div>
      </li>
    </ul>
  );
}
