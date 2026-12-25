import { useState } from "react";
import { Face } from "./Face";

const questions = [
  [
    "Apa bedanya dengan pakai ChatGPT masing-masing?",
    "Kalau setiap orang punya AI sendiri, hasilnya juga sendiri-sendiri dan harus digabung manual. Di Synapse, brief cukup ditulis sekali, lalu seluruh tim melihat permintaan dan hasil yang sama.",
  ],
  [
    "Apakah AI bisa mengubah dokumen tanpa izin?",
    "Tidak. Kami hanya membuat draf. Dokumennya baru berubah setelah Ketua setuju, dan versi sebelumnya masih bisa dikembalikan.",
  ],
  [
    "Siapa saja yang bisa membaca obrolan?",
    "Saluran dan thread dengan agent bisa dibaca semua anggota project. Pesan pribadi hanya tampil untuk kalian berdua, bahkan Ketua dan agent tidak bisa membukanya.",
  ],
  [
    "Bisa untuk rapat online?",
    "Bisa. Setiap saluran punya room untuk paling banyak 8 orang, lengkap dengan kamera dan berbagi layar. Kamu tetap bisa membuka tugas atau dokumen sambil bicara.",
  ],
  [
    "Apakah hasil AI selalu benar?",
    "Belum tentu. Kami bisa salah membaca angka atau melewatkan detail. Karena itu setiap hasil masuk sebagai draf dulu, supaya timmu bisa mengeceknya sebelum disetujui. Info dari internet juga kami sertai link sumbernya.",
  ],
];

/** Tanya jawab berbentuk obrolan: pilih pertanyaannya, agent yang menjawab. */
export function Questions() {
  const [open, setOpen] = useState(0);
  const role = (["umum", "penulis", "desainer", "umum", "reviewer"] as const)[open];
  return (
    <div className="grid gap-8 md:grid-cols-[5fr_6fr] md:gap-12">
      <div>
        <h2 data-rise className="t-title">
          Masih penasaran?
        </h2>
        <p data-rise className="t-body mt-2 mb-7 max-w-xs">
          Pilih satu, nanti agent kami yang menjawab
        </p>
        <ul className="flex flex-col items-start gap-2.5">
          {questions.map(([q], i) => (
            <li key={q} data-rise>
              <button
                type="button"
                aria-pressed={open === i}
                aria-controls="jawaban"
                onClick={() => setOpen(i)}
                className="ask-pill min-h-11 rounded-[1.5rem] px-5 py-2.5 text-left leading-snug outline-none"
              >
                {q}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div data-rise className="chat-card flex min-h-[27rem] flex-col rounded-[2rem] p-5 md:p-7">
        <p className="flex items-center gap-2 border-b border-[#dfe6fb] pb-3 text-lg font-medium">
          <Face key={role} role={role} className="pop -my-2 -ml-2 size-14" />
          {{ umum: "Synapse", penulis: "Penulis", desainer: "Desainer", reviewer: "Reviewer" }[role]}
        </p>
        <div id="jawaban" aria-live="polite" className="pt-6">
          <div key={open} className="space-y-4">
            <p className="pop ml-auto w-fit max-w-[88%] rounded-[1.5rem] rounded-br-lg bg-[#1f3df0] px-5 py-2.5 text-white">
              {questions[open][0]}
            </p>
            <p className="pop w-fit max-w-[92%] rounded-[1.5rem] rounded-bl-lg bg-white px-5 py-3.5 leading-relaxed [animation-delay:0.25s]">
              {questions[open][1]}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
