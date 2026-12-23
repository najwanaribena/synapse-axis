import { type ChangedUnit, type Content, currentContent, findAgent, type Project, type ProposedTask, type Run } from "@/shared";
import { addDays, today } from "@/lib/dates";

/** Jawaban yang disiapkan untuk mode demo, dipakai saat server AI tidak tersedia. */
export type Action = "singkat" | "rinci";
const shortBudget = "| Pos | Biaya |\n|---|---|\n| Sampel dan acara | Rp7.500.000 |\n| Iklan dan konten | Rp6.000.000 |\n| Materi cetak dan cadangan | Rp1.500.000 |\n| **Total** | **Rp15.000.000** |";
const variants: Record<string, Partial<Record<Action, string>>> = {
  ringkasan: {
    singkat: "Kami meminta persetujuan untuk meluncurkan kopi botolan bagi pekerja kantor di Bandung: target 2.000 botol di bulan pertama, anggaran Rp15.000.000.",
    rinci: "KopiKita akan menjual kopi botolan untuk pekerja kantor di Bandung. Target bulan pertama adalah 2.000 botol, atau sekitar 67 botol per hari, dengan anggaran Rp15.000.000.\n\nPeluncuran dimulai dari tiga gedung supaya tim bisa belajar sebelum memperluas penjualan. Dokumen ini meminta persetujuan pimpinan atas strategi, anggaran, dan jadwal.",
  },
  latar: {
    singkat: "Antrean pagi di gerai panjang karena pelanggan kantor datang bersamaan. Kopi botolan bisa dibeli tanpa menunggu.",
    rinci: "Pelanggan kantor sering datang ke gerai pada jam yang sama, sehingga antrean pagi menjadi panjang. Sebagian dari mereka kemungkinan batal membeli karena harus segera masuk kerja.\n\nKopi botolan memberi mereka pilihan yang bisa dibeli tanpa menunggu, dan membuka penjualan di luar gerai, dimulai dari lobi gedung kantor.",
  },
  strategi: {
    singkat: "Kami menawarkan sampel di lobi kantor, memasang iklan digital di area perkantoran, dan membuka pesanan kelompok lewat acara komunitas. Tidak ada influencer berbayar.",
    rinci: "1. **Sampel di lobi kantor** pada jam masuk kerja, dimulai dari tiga gedung, agar calon pembeli bisa langsung mencoba.\n2. **Iklan digital** yang hanya menyasar area perkantoran Bandung dan mengarah ke titik penjualan terdekat.\n3. **Acara komunitas kantor** sebagai jalur pesanan kelompok, misalnya untuk rapat dan pelatihan.\n\nSesuai keputusan tim, peluncuran ini tidak memakai influencer berbayar.",
  },
  anggaran: { singkat: shortBudget },
  jadwal: { singkat: "Persetujuan di minggu pertama, persiapan di minggu kedua, peluncuran di minggu ketiga, dan evaluasi sebulan kemudian." },
  s2: { singkat: "- Antrean pagi terlalu panjang\n- Botol bisa dibeli tanpa menunggu" },
  s4: { singkat: shortBudget },
  s5: { singkat: "- Anggaran Rp15.000.000\n- Tanggal peluncuran" },
};
const risk: Content = { heading: "Risiko", body: "- **Izin gedung terlambat.** Siapkan satu gedung cadangan sebelum produksi materi dimulai.\n- **Botol tidak habis.** Produksi bertahap mengikuti penjualan mingguan.\n- **Sampel tidak menjadi pembelian.** Bagikan kode promo bersama sampel agar hasilnya terukur." };
const riskSlide: Content = { layout: "poin", heading: "Izin gedung adalah risiko terbesar", body: "- Dua dari tiga pengelola belum membalas\n- Siapkan satu gedung cadangan\n- Produksi bertahap mengikuti penjualan" };

export const demoActions = (unitId: string) => Object.keys(variants[unitId] ?? {}) as Action[];

export interface DemoPlan { steps: string[]; changes: ChangedUnit[]; tasks: ProposedTask[]; reply: string }

export function planDemoRun(p: Project, run: Run): DemoPlan {
  const text = run.prompt.toLowerCase();
  const role = findAgent(p, run.agentId)?.role;
  const output = p.outputs.find((o) => o.id === run.outputId);
  const read = p.context.slice(0, 2).map((c) => `Membaca ${c.name}`);
  const plan = (reply: string, extra: Partial<DemoPlan> = {}): DemoPlan => ({ steps: read, changes: [], tasks: [], reply, ...extra });
  const change = (unitId: string, content: Content, reply: string) => plan(reply, { steps: [...read, `Menulis ${output?.name}`], changes: [{ unitId, content }] });

  if (role === "reviewer") return plan("Total anggaran di proposal dan slides sama, yaitu Rp15.000.000, dan tidak ada influencer berbayar. Yang perlu dilengkapi: biaya izin gedung belum punya pos sendiri di Anggaran.", { steps: [...read, ...p.outputs.map((o) => `Membaca ${o.name}`)] });
  if (/\bbagi\b|tugas|rencana/.test(text) && role === "umum") {
    const now = today();
    return plan("Kubagi menjadi tiga tugas. Tenggatnya masih usulan, jadi cek lagi di Timeline.", { steps: [...read, "Menulis tugas baru"], tasks: [
      { title: "Siapkan meja sampel dan gelas", owner: "budi", due: addDays(now, 8), priority: "sedang", description: "Cukup untuk tiga gedung pertama." },
      { title: "Buat kode promo untuk sampel", owner: "sari", due: addDays(now, 6), priority: "tinggi", description: "Satu kode per gedung supaya hasilnya bisa dibandingkan." },
      { title: "Tulis naskah iklan digital", owner: "penulis", due: addDays(now, 4), priority: "sedang", description: "Tiga pilihan naskah pendek untuk pekerja kantor." },
    ] });
  }
  if (text.includes("risiko")) {
    const content = output?.type === "slides" ? riskSlide : risk;
    const id = output?.type === "slides" ? "risiko-slide" : "risiko";
    if (output && !output.units.some((u) => u.id === id)) return change(id, content, output.type === "slides" ? "Satu slide tentang risiko utama sudah kutambahkan di akhir." : "Bagian Risiko sudah kutambahkan, berisi tiga risiko dan cara menanganinya.");
  }
  const action: Action | null = /singkat|pendek/.test(text) ? "singkat" : /rinci|detail|lengkap/.test(text) ? "rinci" : null;
  const unit = output?.units.find((u) => (run.unitId ? u.id === run.unitId : text.includes(currentContent(u).heading.toLowerCase())));
  const body = action && unit && variants[unit.id]?.[action];
  if (body && currentContent(unit).body !== body) return change(unit.id, { ...currentContent(unit), body }, `"${currentContent(unit).heading}" sudah ${action === "singkat" ? "kupersingkat" : "kurinci"}. Drafnya menunggu persetujuan Ketua.`);
  return plan('Ini mode demo, jadi aku hanya bisa menjawab permintaan yang sudah disiapkan. Coba "tulis bagian risiko", "persingkat latar belakang", atau "bagi persiapan jadi tugas". Buat akun untuk memakai AI yang sebenarnya.');
}
