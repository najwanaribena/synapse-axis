import { type ChangedUnit, codeOf, type Content, currentContent, findAgent, nameOf, type Project, type ProposedTask, type Run, type Unit } from "@/shared";
import { addDays, today } from "@/lib/dates";
import { answerFromProject, answerFromText, helpText, isMaking, newSection, plain, reshape, reviewOf, shortText, splitWork } from "./demoAnswers";
import { ideasFor } from "./ideas";

/** Jawaban agent selama AI belum disambungkan. Beberapa disiapkan untuk data contoh, sisanya disusun dari isi project (`demoAnswers.ts`). */
export type Action = "singkat" | "rinci";
const shortBudget = "| Pos | Biaya |\n|---|---|\n| Hadiah dan juri | Rp21.000.000 |\n| Tempat dan konsumsi | Rp19.500.000 |\n| Publikasi dan cadangan | Rp4.500.000 |\n| **Total** | **Rp45.000.000** |";
const variants: Record<string, Partial<Record<Action, string>>> = {
  ringkasan: {
    singkat: "Kami mengajak perusahaan mendukung hackathon 24 jam untuk 200 mahasiswa, dengan kebutuhan dana Rp45.000.000.",
    rinci: "Hackathon Nusantara 2027 mengajak 200 mahasiswa, atau sekitar 50 tim, membuat solusi untuk usaha kecil dalam 24 jam. Acara ini membutuhkan dana Rp45.000.000, dan bagian terbesarnya dipakai untuk hadiah.\n\nPeserta tidak dipungut biaya. Karena itu, dukungan sponsor menentukan apakah acara ini bisa berjalan. Dokumen ini menjelaskan rencana acara, anggaran, dan jadwalnya.",
  },
  latar: {
    singkat: "Mahasiswa punya ide, dan usaha kecil butuh alat digital yang murah. Hackathon ini mempertemukan keduanya selama 24 jam.",
    rinci: "Banyak mahasiswa punya ide, tetapi jarang mendapat kesempatan mencobanya bersama calon pengguna. Idenya sering berhenti sebagai tugas kuliah.\n\nDi sisi lain, usaha kecil butuh alat digital yang sederhana dan murah, misalnya untuk mencatat stok atau pesanan. Hackathon ini mempertemukan keduanya selama satu hari penuh.",
  },
  strategi: {
    singkat: "Peserta mendaftar online dalam tim, berlomba selama 24 jam di aula kampus, lalu presentasi di depan juri. Pendaftarannya gratis.",
    rinci: "1. **Pendaftaran online** untuk tim berisi 2 sampai 4 orang, lengkap dengan email konfirmasi.\n2. **Lomba 24 jam** di aula kampus. Setiap tim didampingi mentor dan mendapat makan tiga kali.\n3. **Presentasi akhir** selama lima menit di depan juri dan pemilik usaha kecil.\n\nSesuai keputusan tim, peserta tidak dipungut biaya pendaftaran.",
  },
  anggaran: { singkat: shortBudget },
  jadwal: { singkat: "Persiapan di bulan pertama, pendaftaran di bulan kedua, lalu lomba 24 jam. Laporan untuk sponsor dikirim seminggu setelahnya." },
  s2: { singkat: "- Ide mahasiswa jarang diuji\n- Usaha kecil butuh alat murah" },
  s4: { singkat: shortBudget },
  s5: { singkat: "- Dana atau hadiah\n- Satu mentor" },
};
const risk: Content = { heading: "Risiko", body: "- **Izin aula terlambat.** Siapkan satu tempat cadangan sebelum spanduk dicetak.\n- **Peserta kurang dari target.** Perpanjang pendaftaran satu minggu.\n- **Dana sponsor belum cukup.** Kurangi hadiah juara harapan lebih dulu." };
const riskSlide: Content = { layout: "poin", heading: "Izin aula adalah risiko terbesar", body: "- Pengelola gedung belum membalas\n- Siapkan satu tempat cadangan\n- Spanduk dicetak setelah izin keluar" };

/** Perubahan yang bisa dikerjakan simulasi untuk satu bagian. */
export const demoActions = (p: Project, unit: Unit) => (["singkat", "rinci"] as const).filter((a) => variants[unit.id]?.[a] || reshape(p, currentContent(unit), a));

export interface DemoPlan { steps: string[]; changes: ChangedUnit[]; tasks: ProposedTask[]; reply: string }

export function planDemoRun(p: Project, run: Run): DemoPlan {
  const text = run.prompt.toLowerCase();
  const role = findAgent(p, run.agentId)?.role;
  const output = p.outputs.find((o) => o.id === run.outputId);
  const read = p.context.slice(0, 2).map((c) => `Membaca ${c.name}`);
  const plan = (reply: string, extra: Partial<DemoPlan> = {}): DemoPlan => ({ steps: read, changes: [], tasks: [], reply, ...extra });
  const change = (unitId: string, content: Content, reply: string) => plan(reply, { steps: [...read, `Menulis ${output?.name}`], changes: [{ unitId, content }] });

  if (/ringkas(kan)? obrolan/.test(text)) {
    const said = p.messages.filter((m) => m.thread === run.thread && m.text && !m.event && m.text !== run.prompt && p.members.some((x) => x.id === m.from));
    const people = [...new Set(said.map((m) => nameOf(p, m.from)))];
    return plan(said.length ? `Ada ${said.length} pesan dari ${people.join(", ")}. Yang terakhir dibahas:\n${said.slice(-4).map((m) => `• ${nameOf(p, m.from)}: ${m.text.split("\n")[0].slice(0, 160)}`).join("\n")}` : "Belum ada obrolan yang bisa diringkas.", { steps: ["Membaca obrolan"] });
  }
  const about = p.tasks.find((t) => t.id === run.aboutTaskId);
  if (about) {
    const missing = [!about.description && "ceritakan masalahnya di deskripsi", !about.due && "isi tenggatnya", !about.epicId && "pilih kelompoknya"].filter(Boolean);
    const twin = p.tasks.find((t) => t.id !== about.id && t.type === about.type && t.status !== "selesai" && about.epicId && t.epicId === about.epicId);
    return plan([missing.length ? `Supaya bisa langsung dikerjakan, ${missing.join(", ")}.` : "Isinya sudah cukup jelas untuk mulai dikerjakan.", twin && `Cek juga "${twin.title}", mungkin berkaitan.`].filter(Boolean).join(" "), { steps: [`Membaca ${codeOf(p, about)}`, "Membandingkan dengan tugas lain"] });
  }
  const wants = plain(text);
  if (/^(halo|hai|hi|hey|terima kasih|makasih|thanks|oke|ok|sip)\b/.test(wants) && wants.split(/\s+/).length < 5) return { ...plan(/^(terima|makasih|thanks|oke|ok|sip)/.test(wants) ? "Sama-sama!" : `Halo, ${nameOf(p, run.requestedBy)}! ${helpText(p)}`), steps: [] };
  if (/(bisa|bantu) apa|apa yang (kamu )?bisa|cara pakai/.test(wants)) return { ...plan(helpText(p)), steps: [] };
  // Permintaan dari kotak draf pertama selalu mengisi dokumennya, walau kalimatnya mirip pertanyaan.
  const known = output && output.units.length === 0 && role !== "umum" ? undefined : answerFromProject(p, run);
  if (known) return plan(known.reply, { steps: known.steps });
  if (role === "reviewer") { if (p.id !== "hackathon") { const r = reviewOf(p, run); return plan(r.reply, { steps: r.steps }); } return plan("Total anggaran di proposal dan slides sama, yaitu Rp45.000.000, dan pendaftarannya tetap gratis. Yang perlu dilengkapi: biaya sertifikat peserta belum punya pos sendiri di Anggaran.", { steps: [...read, ...p.outputs.map((o) => `Membaca ${o.name}`)] }); }
  if (/\b(bagi|bagikan|pecah|pecahkan)\b|jadi(kan)? (\S+ )?tugas|^(tolong |coba )*(buat|buatkan|bikin|tambah|tambahkan|susun) (\S+ )?tugas/.test(wants)) {
    const now = today(), person = (i: number) => (p.members[i] ?? p.members[0]).id;
    const tasks: ProposedTask[] = p.id === "hackathon" && /persiapan/.test(wants) ? [
      { title: "Siapkan meja dan colokan listrik", owner: person(1), due: addDays(now, 8), priority: "sedang", description: "Satu meja dan dua colokan untuk tiap tim." },
      { title: "Buat kartu nama peserta", owner: person(2), due: addDays(now, 6), priority: "tinggi", description: "Berisi nama, kampus, dan nomor tim." },
      { title: "Tulis tata tertib lomba", owner: p.agents.find((a) => a.role === "penulis")?.id ?? person(0), due: addDays(now, 4), priority: "sedang", description: "Satu halaman, dibagikan sebelum hari lomba." },
    ] : splitWork(p, run);
    return plan(`Kubagi menjadi tiga tugas:\n${tasks.map((t) => `• ${t.title} (${nameOf(p, t.owner)})`).join("\n")}\nTenggatnya masih usulan, jadi cek lagi di Rencana.`, { steps: [...read, "Menulis tugas baru"], tasks });
  }
  const note = shortText(p, run);
  if (note) return plan(note.reply, { steps: note.steps });
  if (p.id === "hackathon" && text.includes("risiko") && isMaking(text)) {
    const content = output?.type === "slides" ? riskSlide : risk;
    const id = output?.type === "slides" ? "risiko-slide" : "risiko";
    if (output && !output.units.some((u) => u.id === id)) return change(id, content, output.type === "slides" ? "Satu slide tentang risiko utama sudah kutambahkan di akhir." : "Bagian Risiko sudah kutambahkan, berisi tiga risiko dan cara menanganinya.");
  }
  // Pertanyaan biasa dijawab dengan mengutip baris Catatan atau dokumen yang paling banyak memuat kata yang ditanyakan.
  if (/\?\s*$|^(apa|berapa|siapa|kapan|bagaimana|gimana|di mana|kenapa|mengapa)\b/.test(wants)) {
    const found = answerFromText(p, run);
    if (found) return plan(found.reply, { steps: found.steps });
    return plan(`Aku belum menemukan jawabannya di Catatan, Tugas, atau Dokumen. Kalau sudah diputuskan, tulis di Catatan supaya semua orang dan agent tahu.`, { steps: [...read, "Mencari di Dokumen"] });
  }
  // Project baru: dokumen yang masih kosong diisi kerangka dari permintaan dan catatan tim.
  if (output && output.units.length === 0) {
    const want = run.prompt.replace(/^@\S+\s*/, "").trim(), note = p.context[0]?.text.slice(0, 400), title = p.name;
    const contents: Content[] = output.type === "slides"
      ? [{ layout: "cover", heading: title, body: p.goal || want }, { layout: "poin", heading: "Yang mau dicapai", body: `- ${want}` }, ...(note ? [{ layout: "poin" as const, heading: "Yang sudah diputuskan", body: note.split("\n").filter(Boolean).slice(0, 4).map((l) => `- ${l}`).join("\n") }] : []), { layout: "poin", heading: "Langkah berikutnya", body: "- Tentukan penanggung jawab\n- Sepakati tanggalnya" }]
      : [{ heading: "Ringkasan", body: want }, ...(note ? [{ heading: "Yang sudah diputuskan", body: note }] : []), { heading: "Langkah berikutnya", body: "1. Tentukan penanggung jawab.\n2. Sepakati tanggal dan anggaran.\n3. Periksa lagi isi dokumen ini bersama tim." }];
    return plan("Kerangka pertamanya sudah jadi. Periksa tiap bagian, lalu setujui yang sudah cocok.", { steps: [...read, `Menulis ${output.name}`], changes: contents.map((content, i) => ({ unitId: `awal-${i + 1}`, content })) });
  }
  const action: Action | null = /singkat|pendek|ringkas/.test(text) ? "singkat" : /rinci|detail|lengkap|panjang/.test(text) ? "rinci" : null;
  const unit = output?.units.find((u) => (run.unitId ? u.id === run.unitId : text.includes(currentContent(u).heading.toLowerCase())));
  if (action && output && !unit && !isMaking(text)) return plan(`Bagian mana yang mau ${action === "singkat" ? "dipersingkat" : "dirinci"}? Di ${output.name} ada ${output.units.map((u) => currentContent(u).heading).join(", ")}.`);
  if (action && unit) {
    const now = currentContent(unit), body = variants[unit.id]?.[action] ?? reshape(p, now, action, run.taskId);
    if (!body || body === now.body) return plan(action === "singkat" ? `"${now.heading}" sudah singkat, jadi tidak kuubah.` : `Catatan belum punya bahan baru untuk "${now.heading}". Tambahkan di Catatan, lalu minta lagi.`);
    return change(unit.id, { ...now, body }, `"${now.heading}" sudah ${action === "singkat" ? "kupersingkat" : "kurinci"}. Drafnya menunggu persetujuan Ketua.`);
  }
  const section = output && newSection(p, run, output);
  if (section) return "content" in section ? change(`baru-${run.id.slice(0, 8)}`, section.content, section.reply) : plan(section.reply);
  return plan(`Aku belum paham maksudnya. Coba tulis lebih lengkap, misalnya "${ideasFor(p)[0]}" atau "Buat bagian penutup". Di versi ini jawabanku masih simulasi.`);
}
