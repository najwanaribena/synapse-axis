import { newTask, uid } from "./apply";
import type { Agent, Content, Member, Project, Unit } from "./types";

export const memberColors = ["#2b6a99", "#a5532a", "#7c4a94", "#2f7350", "#a13e5c", "#6b6420", "#3f5fa8", "#8a4b20"];

export const defaultAgents = (): Agent[] => [
  { id: uid(), handle: "synapse", name: "Synapse", role: "umum", instruction: "Bantu tim menulis, merapikan, dan membagi pekerjaan." },
  { id: uid(), handle: "penulis", name: "Penulis", role: "penulis", instruction: "Tulis dengan kalimat pendek dan jelas untuk pembaca yang sibuk." },
  { id: uid(), handle: "desainer", name: "Desainer", role: "desainer", instruction: "Satu gagasan per slide. Judul slide berupa kesimpulan, bukan topik." },
  { id: uid(), handle: "reviewer", name: "Reviewer", role: "reviewer", instruction: "Periksa angka, tanggal, dan kesesuaian dengan keputusan tim." },
];

export function createProject(values: { id: string; name: string; goal: string; icon?: string }, owner: Member): Project {
  return {
    id: values.id, name: values.name, goal: values.goal, icon: values.icon ?? "📄", members: [owner], agents: defaultAgents(),
    outputs: [{ id: uid(), name: "Dokumen", type: "doc", units: [] }, { id: uid(), name: "Slides", type: "slides", units: [] }],
    tasks: [], messages: [], runs: [], context: [], activity: [{ id: uid(), actor: owner.id, text: "membuat project", at: Date.now() }],
  };
}

const day = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const official = (id: string, content: Content): Unit => ({ id, official: content, draft: null, history: [] });

export const budgetTable = `| Pos | Biaya |
|---|---|
| Sampel gratis di lobi kantor | Rp5.500.000 |
| Iklan digital area Bandung | Rp3.500.000 |
| Foto dan video produk | Rp2.500.000 |
| Acara komunitas kantor | Rp2.000.000 |
| Materi cetak | Rp1.000.000 |
| Cadangan | Rp500.000 |
| **Total** | **Rp15.000.000** |`;

/** Project contoh. Tanggalnya relatif terhadap hari ini supaya timeline selalu masuk akal. */
export function createSample(id = "demo", owner?: Member): Project {
  const ago = (minutes: number) => Date.now() - minutes * 60_000;
  const rina: Member = owner ?? { id: "rina", name: "Rina", role: "Ketua", color: memberColors[0] };
  const budi: Member = { id: "budi", name: "Budi", role: "Anggota", color: memberColors[1] };
  const sari: Member = { id: "sari", name: "Sari", role: "Anggota", color: memberColors[2] };
  const agents = defaultAgents().map((a) => ({ ...a, id: a.handle }));
  const task = (tid: string, values: Parameters<typeof newTask>[0], by: string, extra = {}) => ({ ...newTask(values, by), id: tid, ...extra });
  return {
    id, name: "Peluncuran KopiKita Botol", goal: "Proposal dan slides untuk rapat pimpinan", icon: "☕", members: [rina, budi, sari], agents,
    outputs: [
      { id: "proposal", name: "Proposal", type: "doc", units: [
        official("ringkasan", { heading: "Ringkasan", body: "KopiKita akan menjual kopi botolan untuk pekerja kantor di Bandung. Target bulan pertama adalah 2.000 botol dengan anggaran Rp15.000.000. Dokumen ini meminta persetujuan pimpinan atas strategi, anggaran, dan jadwal peluncuran." }),
        official("latar", { heading: "Latar belakang", body: "Pelanggan kantor sering datang ke gerai pada jam yang sama, sehingga antrean pagi menjadi panjang. Kopi botolan memberi mereka pilihan yang bisa dibeli tanpa menunggu, dan membuka penjualan di luar gerai." }),
        official("strategi", { heading: "Strategi", body: "1. **Sampel di lobi kantor** agar calon pembeli bisa langsung mencoba.\n2. **Iklan digital** yang hanya menyasar area perkantoran Bandung.\n3. **Acara komunitas kantor** sebagai jalur pesanan kelompok.\n\nSesuai keputusan tim, peluncuran ini tidak memakai influencer berbayar." }),
        { id: "anggaran", history: [], official: { heading: "Anggaran", body: "Total anggaran adalah Rp15.000.000. Pembagian per pos masih disusun." },
          draft: { content: { heading: "Anggaran", body: `${budgetTable}\n\nPorsi terbesar dipakai untuk sampel karena target utamanya adalah pembelian pertama.` }, requestedBy: "budi", agentId: "synapse", sources: ["Brief peluncuran", "Keputusan tim"], taskId: "t1" } },
        official("jadwal", { heading: "Jadwal", body: "- **Minggu pertama:** persetujuan pimpinan\n- **Minggu kedua:** produksi materi dan izin gedung\n- **Minggu ketiga:** peluncuran di tiga gedung pertama\n- **Sebulan kemudian:** evaluasi penjualan" }),
      ] },
      { id: "slides", name: "Slides pimpinan", type: "slides", units: [
        official("s1", { layout: "cover", heading: "Peluncuran KopiKita Botol", body: "Rapat pimpinan" }),
        official("s2", { layout: "poin", heading: "Pelanggan kantor butuh kopi tanpa antre", body: "- Antrean pagi menumpuk di jam yang sama\n- Botol bisa dibeli tanpa menunggu racikan\n- Penjualan tidak lagi terbatas di gerai" }),
        official("s3", { layout: "angka", heading: "Target bulan pertama", body: "2.000\n\nbotol terjual ke pekerja kantor di Bandung" }),
        official("s4", { layout: "tabel", heading: "Rp15 juta, terbesar untuk sampel", body: budgetTable }),
        official("s5", { layout: "poin", heading: "Keputusan yang kami minta", body: "- Setujui anggaran Rp15.000.000\n- Setujui tanggal peluncuran\n- Tunjuk penanggung jawab izin gedung" }),
      ] },
    ],
    tasks: [
      task("t1", { title: "Rinci anggaran per pos", owner: "synapse", status: "review", priority: "tinggi", start: day(-1), due: day(1) }, "budi", { outputId: "proposal", unitId: "anggaran" }),
      task("t2", { title: "Minta harga izin tiga gedung", owner: "budi", status: "jalan", priority: "tinggi", start: day(-3), due: day(3), blocked: "Menunggu balasan pengelola gedung", description: "Hubungi pengelola untuk izin membagikan sampel di lobi.", checklist: [{ id: "c1", text: "Kirim surat ke tiga pengelola", done: true }, { id: "c2", text: "Catat harga dan syarat", done: false }, { id: "c3", text: "Pilih satu gedung cadangan", done: false }] }, rina.id, { comments: [{ id: "k1", from: "budi", text: "Surat sudah terkirim. Satu gedung sudah membalas, dua lagi belum.", at: ago(180) }] }),
      task("t3", { title: "Foto botol untuk slides", owner: "sari", priority: "sedang", start: day(2), due: day(5) }, rina.id),
      task("t6", { title: "Desain materi cetak", owner: "sari", priority: "sedang", start: day(6), due: day(9), dependsOn: ["t3"] }, rina.id),
      task("t7", { title: "Latihan presentasi", owner: rina.id, priority: "rendah", start: day(10), due: day(12), dependsOn: ["t2", "t6"] }, rina.id),
      task("t4", { title: "Susun strategi dari brief", owner: "penulis", status: "selesai", start: day(-5), due: day(-3) }, rina.id, { outputId: "proposal", unitId: "strategi" }),
      task("t5", { title: "Kumpulkan keputusan rapat tim", owner: "sari", status: "selesai", start: day(-6), due: day(-4) }, rina.id),
    ],
    runs: [{ id: "r1", agentId: "synapse", taskId: "t1", requestedBy: "budi", thread: "grup", prompt: "rinci anggaran per pos, totalnya jangan lewat Rp15 juta", outputId: "proposal", state: "selesai", steps: ["Membaca Brief peluncuran", "Membaca Keputusan tim", "Menulis Proposal"], reply: "Anggaran sudah dirinci menjadi enam pos dengan total Rp15.000.000. Influencer berbayar tidak kumasukkan karena tim sudah memutuskan untuk tidak memakainya.", createdAt: ago(12), endedAt: ago(11) }],
    messages: [
      { id: "m1", thread: "grup", from: rina.id, text: "Brief dan keputusan rapat sudah aku masukkan ke Konteks. Proposalnya untuk pimpinan, jadi harus singkat.", at: ago(64) },
      { id: "m2", thread: "grup", from: "sari", text: "Oke. Foto botol menyusul, aku ambil dua hari lagi.", at: ago(58) },
      { id: "m3", thread: "grup", from: "budi", text: "@synapse rinci anggaran per pos, totalnya jangan lewat Rp15 juta", at: ago(12) },
      { id: "m4", thread: "grup", from: "synapse", text: "", at: ago(12), runId: "r1" },
    ],
    context: [
      { id: "c1", name: "Brief peluncuran", text: "Menjual 2.000 botol di bulan pertama. Anggaran Rp15.000.000. Target: pekerja kantor di Bandung.", addedBy: rina.id },
      { id: "c2", name: "Keputusan tim", text: "Tidak memakai influencer berbayar. Peluncuran dimulai dari tiga gedung.", addedBy: "sari" },
    ],
    activity: [
      { id: "a1", actor: "synapse", text: "mengirim draf Anggaran", at: ago(11) },
      { id: "a2", actor: "budi", text: "menandai izin gedung sebagai tertahan", at: ago(25) },
      { id: "a3", actor: rina.id, text: "menyetujui Strategi", at: ago(40) },
      { id: "a4", actor: "sari", text: "menambahkan konteks Keputusan tim", at: ago(61) },
      { id: "a5", actor: rina.id, text: "membuat project", at: ago(66) },
    ],
  };
}
