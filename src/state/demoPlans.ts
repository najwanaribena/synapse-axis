import { type ChangedUnit, codeOf, type Content, currentContent, findAgent, nameOf, type Project, type ProposedTask, type Run } from "@/shared";
import { addDays, today } from "@/lib/dates";

/** Jawaban agent yang disiapkan untuk data contoh, dipakai selama AI belum disambungkan. */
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

const common = new Set(["yang", "untuk", "dari", "dengan", "adalah", "harus", "kita", "kami", "bisa", "boleh", "berapa", "bagaimana", "gimana", "tolong", "satu", "tiap", "siapa", "kapan", "mana", "synapse"]);

export const demoActions = (unitId: string) => Object.keys(variants[unitId] ?? {}) as Action[];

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
  if (role === "reviewer") return p.id !== "hackathon" ? plan("Belum ada angka yang bertentangan. Tambahkan catatan tim supaya pemeriksaanku lebih teliti.") : plan("Total anggaran di proposal dan slides sama, yaitu Rp45.000.000, dan pendaftarannya tetap gratis. Yang perlu dilengkapi: biaya sertifikat peserta belum punya pos sendiri di Anggaran.", { steps: [...read, ...p.outputs.map((o) => `Membaca ${o.name}`)] });
  if (p.id === "hackathon" && /\bbagi\b|tugas|rencana/.test(text) && role === "umum") {
    const now = today(), person = (i: number) => (p.members[i] ?? p.members[0]).id;
    return plan("Kubagi menjadi tiga tugas. Tenggatnya masih usulan, jadi cek lagi di Jadwal.", { steps: [...read, "Menulis tugas baru"], tasks: [
      { title: "Siapkan meja dan colokan listrik", owner: person(1), due: addDays(now, 8), priority: "sedang", description: "Satu meja dan dua colokan untuk tiap tim." },
      { title: "Buat kartu nama peserta", owner: person(2), due: addDays(now, 6), priority: "tinggi", description: "Berisi nama, kampus, dan nomor tim." },
      { title: "Tulis tata tertib lomba", owner: p.agents.find((a) => a.role === "penulis")?.id ?? person(0), due: addDays(now, 4), priority: "sedang", description: "Satu halaman, dibagikan sebelum hari lomba." },
    ] });
  }
  if (p.id === "hackathon" && text.includes("risiko")) {
    const content = output?.type === "slides" ? riskSlide : risk;
    const id = output?.type === "slides" ? "risiko-slide" : "risiko";
    if (output && !output.units.some((u) => u.id === id)) return change(id, content, output.type === "slides" ? "Satu slide tentang risiko utama sudah kutambahkan di akhir." : "Bagian Risiko sudah kutambahkan, berisi tiga risiko dan cara menanganinya.");
  }
  // Pertanyaan biasa dijawab dengan mengutip baris Catatan yang paling banyak memuat kata yang ditanyakan.
  if (/\?\s*$|^(@\S+\s+)?(apa|berapa|siapa|kapan|bagaimana|gimana|di mana)\b/.test(text)) {
    const words = [...new Set(text.replace(/@\S+/g, "").match(/[\p{L}\d]{4,}/gu)?.map((w) => w.replace(/(?<=.{4})(nya|kah)$/, "")))].filter((w) => !common.has(w));
    const found = p.context.flatMap((c) => c.text.split(/\n|(?<=[.!?])\s+/).map((line) => ({ name: c.name, line: line.trim(), score: words.filter((w) => line.toLowerCase().includes(w)).length })))
      .filter((l) => l.score > 0).sort((a, b) => b.score - a.score)[0];
    if (found) return plan(`Menurut ${found.name}: ${found.line}`, { steps: [`Membaca ${found.name}`] });
  }
  // Project baru: dokumen yang masih kosong diisi kerangka dari permintaan dan catatan tim.
  if (output && output.units.length === 0) {
    const want = run.prompt.replace(/^@\S+\s*/, "").trim(), note = p.context[0]?.text.slice(0, 400), title = p.name;
    const contents: Content[] = output.type === "slides"
      ? [{ layout: "cover", heading: title, body: p.goal || want }, { layout: "poin", heading: "Yang mau dicapai", body: `- ${want}` }, ...(note ? [{ layout: "poin" as const, heading: "Yang sudah diputuskan", body: note.split("\n").filter(Boolean).slice(0, 4).map((l) => `- ${l}`).join("\n") }] : []), { layout: "poin", heading: "Langkah berikutnya", body: "- Tentukan penanggung jawab\n- Sepakati tanggalnya" }]
      : [{ heading: "Ringkasan", body: want }, ...(note ? [{ heading: "Yang sudah diputuskan", body: note }] : []), { heading: "Langkah berikutnya", body: "1. Tentukan penanggung jawab.\n2. Sepakati tanggal dan anggaran.\n3. Periksa lagi isi dokumen ini bersama tim." }];
    return plan("Kerangka pertamanya sudah jadi. Periksa tiap bagian, lalu setujui yang sudah cocok.", { steps: [...read, `Menulis ${output.name}`], changes: contents.map((content, i) => ({ unitId: `awal-${i + 1}`, content })) });
  }
  const action: Action | null = /singkat|pendek/.test(text) ? "singkat" : /rinci|detail|lengkap/.test(text) ? "rinci" : null;
  const unit = output?.units.find((u) => (run.unitId ? u.id === run.unitId : text.includes(currentContent(u).heading.toLowerCase())));
  const body = action && unit && variants[unit.id]?.[action];
  if (body && currentContent(unit).body !== body) return change(unit.id, { ...currentContent(unit), body }, `"${currentContent(unit).heading}" sudah ${action === "singkat" ? "kupersingkat" : "kurinci"}. Drafnya menunggu persetujuan Ketua.`);
  return plan('Untuk sekarang aku baru bisa menjawab permintaan yang sudah disiapkan. Coba "tulis bagian risiko", "persingkat latar belakang", atau "bagi persiapan jadi tugas".');
}
