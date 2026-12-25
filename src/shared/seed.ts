import { makeKey, newTask, uid } from "./apply";
import type { Agent, Content, Hue, Member, Project, Task, Unit } from "./types";

export const memberColors = [
  "#2b6a99",
  "#a5532a",
  "#7c4a94",
  "#2f7350",
  "#a13e5c",
  "#6b6420",
  "#3f5fa8",
  "#8a4b20",
];

export const defaultAgents = (): Agent[] => [
  {
    id: uid(),
    handle: "synapse",
    name: "Synapse",
    role: "umum",
    instruction: "Bantu tim menulis, merapikan, dan membagi pekerjaan.",
  },
  {
    id: uid(),
    handle: "penulis",
    name: "Penulis",
    role: "penulis",
    instruction: "Tulis dengan kalimat pendek dan jelas untuk pembaca yang sibuk.",
  },
  {
    id: uid(),
    handle: "desainer",
    name: "Desainer",
    role: "desainer",
    instruction: "Satu gagasan per slide. Judul slide berupa kesimpulan, bukan topik.",
  },
  {
    id: uid(),
    handle: "reviewer",
    name: "Reviewer",
    role: "reviewer",
    instruction: "Periksa angka, tanggal, dan kesesuaian dengan keputusan tim.",
  },
];

export function createProject(
  values: { id: string; name: string; goal: string; icon?: string },
  owner: Member,
): Project {
  return {
    id: values.id,
    name: values.name,
    goal: values.goal,
    icon: values.icon ?? "📄",
    members: [owner],
    agents: defaultAgents(),
    outputs: [
      { id: uid(), name: "Dokumen", type: "doc", units: [] },
      { id: uid(), name: "Slides", type: "slides", units: [] },
    ],
    tasks: [],
    messages: [],
    runs: [],
    context: [],
    activity: [{ id: uid(), actor: owner.id, text: "membuat project", at: Date.now() }],
    key: makeKey(values.name),
    lastNo: 0,
    sprints: [],
    rules: [],
    notices: [],
    channels: [],
    threads: [],
    calls: [],
  };
}

/** Tanggal sekian hari dari hari ini. */
export const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const official = (id: string, content: Content): Unit => ({
  id,
  official: content,
  draft: null,
  history: [],
});

export const budgetTable = `| Pos | Biaya |
|---|---|
| Hadiah juara | Rp18.000.000 |
| Konsumsi 24 jam | Rp12.000.000 |
| Tempat dan perlengkapan | Rp7.500.000 |
| Publikasi | Rp3.500.000 |
| Juri dan mentor | Rp3.000.000 |
| Cadangan | Rp1.000.000 |
| **Total** | **Rp45.000.000** |`;

/** RAB contoh. Rumusnya dihitung saat ditampilkan, jadi mengubah satu harga mengubah semua totalnya. */
const budgetSheets = {
  rab: `No,Uraian,Volume,Satuan,Harga Satuan (Rp),Jumlah (Rp),Keterangan
A. Hadiah,,,,,,
1,Juara 1,1,paket,10000000,=C3*E3,
2,Juara 2,1,paket,5000000,=C4*E4,
3,Juara 3,1,paket,3000000,=C5*E5,
Subtotal,,,,,=SUM(F3:F5),
B. Konsumsi 24 jam,,,,,,
1,Makan utama,500,porsi,15000,=C8*E8,"250 orang, 2 kali"
2,Snack,500,porsi,7000,=C9*E9,"250 orang, 2 kali"
3,Air minum,20,dus,50000,=C10*E10,
Subtotal,,,,,=SUM(F8:F10),
C. Tempat dan perlengkapan,,,,,,
1,Sewa aula 24 jam,1,hari,2000000,=C13*E13,
2,Listrik dan internet,1,paket,1000000,=C14*E14,
3,Meja dan kursi,100,set,15000,=C15*E15,
4,Sound system dan proyektor,1,paket,1500000,=C16*E16,
5,Papan tulis dan ATK,10,set,100000,=C17*E17,
6,Kabel rol dan stop kontak,10,unit,50000,=C18*E18,
Subtotal,,,,,=SUM(F13:F18),
D. Publikasi,,,,,,
1,Poster cetak,50,lembar,20000,=C21*E21,
2,Spanduk,5,buah,150000,=C22*E22,
3,Sertifikat,230,lembar,5000,=C23*E23,
4,Paket foto dan video,1,paket,600000,=C24*E24,
Subtotal,,,,,=SUM(F21:F24),
E. Juri dan mentor,,,,,,
1,Honor juri,5,orang,400000,=C27*E27,
2,Honor mentor,4,orang,250000,=C28*E28,
Subtotal,,,,,=SUM(F27:F28),
F. Cadangan,,,,,,
1,Biaya tak terduga,1,paket,1000000,=C31*E31,
Subtotal,,,,,=SUM(F31:F31),
Total,,,,,=F6+F11+F19+F25+F29+F32,`,
  ringkasan: `No,Pos,Jumlah (Rp),Porsi (%)
1,Hadiah,=RAB!F6,=C2/$C$8
2,Konsumsi 24 jam,=RAB!F11,=C3/$C$8
3,Tempat dan perlengkapan,=RAB!F19,=C4/$C$8
4,Publikasi,=RAB!F25,=C5/$C$8
5,Juri dan mentor,=RAB!F29,=C6/$C$8
6,Cadangan,=RAB!F32,=C7/$C$8
Total,,=SUM(C2:C7),=SUM(D2:D7)`,
  target: `No,Calon Sponsor,Kebutuhan,Nilai (Rp),Status,PIC,Catatan
1,Koperasi kampus,Hadiah juara,18000000,Tertarik,Budi,Menunggu proposal dan RAB final
2,Katering langganan himpunan,Konsumsi 24 jam,12000000,Dihubungi,Budi,Minta daftar menu dan jumlah porsi
3,Pengelola gedung,Tempat dan perlengkapan,7500000,Menunggu balasan,Budi,Bersamaan dengan izin aula
4,Percetakan dekat kampus,Publikasi,3500000,Dihubungi,Sari,Ditukar logo di poster
5,Ikatan alumni,Juri dan mentor,3000000,Belum dihubungi,Rina,Termasuk satu mentor
6,Kas himpunan,Cadangan,1000000,Belum dihubungi,Budi,
Total,,,=SUM(D2:D7),,,`,
};

/** Project contoh: panitia yang menyiapkan hackathon. Tanggalnya relatif terhadap hari ini supaya jadwalnya selalu masuk akal. */
export function createSample(id = "demo", owner?: Member): Project {
  const ago = (minutes: number) => Date.now() - minutes * 60_000;
  const rina: Member = owner ?? { id: "rina", name: "Rina", role: "Ketua", color: memberColors[0] };
  const budi: Member = { id: "budi", name: "Budi", role: "Anggota", color: memberColors[1] };
  const sari: Member = { id: "sari", name: "Sari", role: "Anggota", color: memberColors[2] };
  const dimas: Member = { id: "dimas", name: "Dimas", role: "Anggota", color: memberColors[3] };
  const agents = defaultAgents().map((a) => ({ ...a, id: a.handle }));
  let no = 0;
  const group = (
    tid: string,
    title: string,
    hue: Hue,
    from: number,
    to: number,
    description: string,
  ): Task => ({
    ...newTask(
      { title, owner: rina.id, type: "epic", hue, start: day(from), due: day(to), description },
      rina.id,
    ),
    id: tid,
    no: ++no,
  });
  const task = (
    tid: string,
    title: string,
    owner: string,
    epicId: string,
    sprintId: string,
    from: number,
    to: number,
    extra: Partial<Task> = {},
  ): Task => ({
    ...newTask({ title, owner, epicId, sprintId, start: day(from), due: day(to) }, rina.id),
    id: tid,
    no: ++no,
    ...extra,
  });
  const done = (offset: number): Partial<Task> => ({
    status: "selesai",
    doneAt: Date.now() + offset * 86_400_000,
  });
  const tasks = [
    group(
      "web",
      "Website pendaftaran",
      "biru",
      -32,
      12,
      "Peserta bisa mendaftar, membentuk tim, dan melihat pengumuman.",
    ),
    group(
      "dana",
      "Sponsor dan dana",
      "hijau",
      -30,
      16,
      "Dana Rp45.000.000 terkumpul sebelum pendaftaran ditutup.",
    ),
    group(
      "tempat",
      "Tempat dan perlengkapan",
      "kuning",
      -16,
      24,
      "Aula siap dipakai 24 jam untuk 200 peserta.",
    ),
    group(
      "juri",
      "Juri dan materi lomba",
      "ungu",
      -14,
      28,
      "Tema, penilaian, dan juri sudah siap sebelum hari lomba.",
    ),
    group("publikasi", "Publikasi", "pink", -20, 30, "Mahasiswa dari 20 kampus tahu cara mendaftar."),
    task("t10", "Pilih tema hackathon", rina.id, "juri", "s1", -33, -30, done(-30)),
    task("t11", "Rancang alur pendaftaran", "dimas", "web", "s1", -32, -28, done(-28)),
    task("t12", "Daftar calon sponsor", "budi", "dana", "s1", -30, -26, done(-25)),
    task("t13", "Buat halaman depan", "dimas", "web", "s1", -28, -22, done(-22)),
    task("t14", "Tentukan tanggal lomba", rina.id, "tempat", "s1", -27, -24, done(-24)),
    task("t5", "Kumpulkan keputusan rapat tim", "sari", "publikasi", "s1", -26, -23, done(-23)),
    task("t15", "Buat formulir pendaftaran", "dimas", "web", "s2", -20, -14, { ...done(-13), type: "story" }),
    task("t4", "Susun rencana acara dari brief", "penulis", "dana", "s2", -19, -16, {
      ...done(-16),
      outputId: "proposal",
      unitId: "strategi",
    }),
    task("t16", "Desain logo dan warna acara", "sari", "publikasi", "s2", -19, -13, done(-12)),
    task("t17", "Survei tiga pilihan tempat", "budi", "tempat", "s2", -18, -12, done(-11)),
    task("t18", "Hubungi lima calon juri", rina.id, "juri", "s2", -17, -10, done(-10)),
    task("t19", "Email konfirmasi masuk ke spam", "dimas", "web", "s2", -14, -11, {
      ...done(-11),
      type: "bug",
      priority: "tinggi",
    }),
    task("t20", "Siapkan akun media sosial", "sari", "publikasi", "s2", -12, -9, done(-9)),
    task("t1", "Rinci anggaran per pos", "synapse", "dana", "s3", -1, 1, {
      status: "review",
      priority: "tinggi",
      requestedBy: "budi",
      outputId: "proposal",
      unitId: "anggaran",
    }),
    task("t2", "Minta izin pemakaian aula", "budi", "tempat", "s3", -4, 3, {
      status: "jalan",
      priority: "tinggi",
      blocked: "Menunggu balasan pengelola gedung",
      description: "Aula dipakai 24 jam, jadi perlu izin menginap juga.",
      checklist: [
        { id: "c1", text: "Kirim surat ke pengelola", done: true },
        { id: "c2", text: "Tanyakan izin menginap", done: false },
        { id: "c3", text: "Siapkan satu tempat cadangan", done: false },
      ],
      comments: [
        {
          id: "k1",
          from: "budi",
          text: "Surat sudah terkirim. Pengelola minta waktu sampai lusa.",
          at: ago(180),
        },
      ],
    }),
    task("t21", "Peserta bisa membentuk tim sendiri", "dimas", "web", "s3", -5, 4, {
      type: "story",
      status: "jalan",
      description: "Satu tim maksimal 4 orang. Ketua tim mengundang lewat kode.",
      checklist: [
        { id: "c4", text: "Buat kode undangan tim", done: true },
        { id: "c5", text: "Batasi 4 orang per tim", done: true },
        { id: "c6", text: "Tampilkan daftar anggota", done: false },
      ],
    }),
    task("t22", "Tombol daftar tidak bisa ditekan di HP", "dimas", "web", "s3", -2, 1, {
      type: "bug",
      priority: "tinggi",
      description: "Terjadi di layar kecil setelah formulir diisi.",
    }),
    task("t23", "Pilih foto untuk slides sponsor", "sari", "publikasi", "s3", -5, -2, done(-3)),
    task("t24", "Tulis pengumuman pembukaan", "penulis", "publikasi", "s3", -4, -1, done(-1)),
    task("t25", "Hitung kebutuhan konsumsi", "budi", "tempat", "s3", -5, -3, done(-4)),
    task("t3", "Desain poster pembukaan", "sari", "publikasi", "s3", 1, 5, { status: "todo" }),
    task("t26", "Susun cara penilaian", rina.id, "juri", "s3", 0, 6, {
      description: "Bobot untuk ide, hasil, dan presentasi.",
      comments: [
        { id: "k2", from: "sari", text: "Bobot untuk ide sebaiknya paling besar. Setuju?", at: ago(35) },
      ],
    }),
    task("t6", "Cetak spanduk dan kartu peserta", "sari", "publikasi", "s4", 9, 14, { dependsOn: ["t3"] }),
    task("t27", "Halaman pengumuman pemenang", "dimas", "web", "s4", 8, 12, {
      type: "story",
      priority: "rendah",
    }),
    task("t28", "Kirim proposal ke sponsor", "budi", "dana", "s4", 8, 10, {
      priority: "tinggi",
      dependsOn: ["t1"],
    }),
    task("t29", "Pesan konsumsi", "budi", "tempat", "s4", 11, 16),
    task("t7", "Gladi bersih acara", rina.id, "tempat", "", 20, 22, { dependsOn: ["t2", "t6"] }),
    task("t30", "Latih mentor pendamping", rina.id, "juri", "", 18, 21),
    task("t31", "Siapkan sertifikat peserta", "sari", "publikasi", "", 22, 26, { priority: "rendah" }),
    task("t32", "Tulis soal tantangan khusus", "penulis", "juri", "", 14, 18),
    task("t33", "Laporan akhir untuk sponsor", "penulis", "dana", "", 0, 0, {
      start: "",
      due: "",
      priority: "rendah",
    }),
  ];
  return {
    id,
    name: "Hackathon Nusantara 2027",
    goal: "Hackathon 24 jam untuk 200 mahasiswa",
    icon: "🏆",
    members: [rina, budi, sari, dimas],
    agents,
    outputs: [
      {
        id: "proposal",
        name: "Proposal",
        type: "doc",
        units: [
          official("ringkasan", {
            heading: "Ringkasan",
            body: "Hackathon Nusantara 2027 mengajak 200 mahasiswa membuat solusi untuk usaha kecil dalam 24 jam. Acara ini membutuhkan dana Rp45.000.000. Dokumen ini mengajak perusahaan menjadi sponsor.",
          }),
          official("latar", {
            heading: "Latar belakang",
            body: "Banyak mahasiswa punya ide, tetapi jarang mendapat kesempatan mencobanya bersama calon pengguna. Di sisi lain, usaha kecil butuh alat digital yang sederhana dan murah. Hackathon ini mempertemukan keduanya selama satu hari penuh.",
          }),
          official("strategi", {
            heading: "Rencana acara",
            body: "1. **Pendaftaran online** untuk tim berisi 2 sampai 4 orang.\n2. **Lomba 24 jam** di aula kampus, didampingi mentor.\n3. **Presentasi akhir** di depan juri dan pemilik usaha kecil.\n\nSesuai keputusan tim, peserta tidak dipungut biaya pendaftaran.",
          }),
          {
            id: "anggaran",
            history: [],
            official: {
              heading: "Anggaran",
              body: "Total anggaran adalah Rp45.000.000. Pembagian per pos masih disusun.",
            },
            draft: {
              content: {
                heading: "Anggaran",
                body: `${budgetTable}\n\nPorsi terbesar dipakai untuk hadiah karena itu yang paling menarik peserta.`,
              },
              requestedBy: "budi",
              agentId: "synapse",
              sources: ["Brief acara", "Keputusan tim"],
              taskId: "t1",
            },
          },
          official("jadwal", {
            heading: "Jadwal",
            body: "- **Bulan pertama:** website, tema, dan calon sponsor\n- **Bulan kedua:** pendaftaran dibuka dan juri dipastikan\n- **Hari lomba:** 24 jam di aula kampus\n- **Seminggu kemudian:** laporan untuk sponsor",
          }),
        ],
      },
      {
        id: "slides",
        name: "Slides sponsor",
        type: "slides",
        units: [
          official("s1", {
            layout: "cover",
            theme: "malam",
            art: ["roket", "api", "ide"],
            heading: "Hackathon Nusantara 2027",
            body: "Ajakan menjadi sponsor",
          }),
          official("s2", {
            layout: "poin",
            heading: "Mahasiswa punya ide, usaha kecil punya masalah",
            body: "- Ide mahasiswa jarang diuji ke pengguna\n- Usaha kecil butuh alat yang murah\n- Kami mempertemukan keduanya dalam 24 jam",
            art: ["puzzle"],
          }),
          official("s3", {
            layout: "angka",
            heading: "Target peserta",
            body: "200\n\nmahasiswa dari 20 kampus",
            art: ["orang"],
          }),
          official("s4", {
            layout: "grafik",
            heading: "Rp45 juta, terbesar untuk hadiah",
            body: budgetTable,
          }),
          official("s5", {
            layout: "poin",
            heading: "Yang kami minta dari sponsor",
            body: "- Dana atau hadiah untuk juara\n- Satu mentor dari perusahaan\n- Kabar paling lambat dua minggu lagi",
            art: ["surat"],
          }),
        ],
      },
      {
        id: "rab",
        name: "RAB hackathon",
        type: "sheet",
        units: [
          official("rab", { heading: "RAB", body: budgetSheets.rab }),
          official("ringkasan", { heading: "Ringkasan", body: budgetSheets.ringkasan }),
          official("target", { heading: "Target sponsor", body: budgetSheets.target }),
        ],
      },
    ],
    tasks: tasks.reverse(),
    key: "HACK",
    lastNo: no,
    sprints: [
      {
        id: "s1",
        name: "Sprint 1",
        goal: "Tema dan rencana dasar",
        start: day(-34),
        end: day(-21),
        state: "selesai",
        committed: 7,
        completed: 6,
      },
      {
        id: "s2",
        name: "Sprint 2",
        goal: "Pendaftaran siap dicoba",
        start: day(-20),
        end: day(-7),
        state: "selesai",
        committed: 8,
        completed: 7,
      },
      {
        id: "s3",
        name: "Sprint 3",
        goal: "Pendaftaran dibuka dan proposal siap dikirim",
        start: day(-6),
        end: day(7),
        state: "aktif",
        committed: 9,
        completed: 0,
      },
      {
        id: "s4",
        name: "Sprint 4",
        goal: "Sponsor dan perlengkapan",
        start: day(8),
        end: day(21),
        state: "rencana",
        committed: 0,
        completed: 0,
      },
    ],
    rules: [
      {
        id: "o1",
        enabled: true,
        when: { event: "dibuat", type: "bug" },
        then: { do: "periksa", agentId: "reviewer" },
        count: 2,
        lastAt: ago(2880),
      },
      {
        id: "o2",
        enabled: true,
        when: { event: "tertahan" },
        then: { do: "prioritas", priority: "tinggi" },
        count: 1,
        lastAt: ago(300),
      },
      {
        id: "o3",
        enabled: false,
        when: { event: "status", status: "selesai" },
        then: { do: "komentar", text: "Terima kasih! Jangan lupa simpan hasilnya di Dokumen." },
        count: 0,
      },
    ],
    notices: [
      {
        id: "n1",
        kind: "draf",
        to: rina.id,
        from: "synapse",
        text: 'mengirim draf "Anggaran"',
        at: ago(11),
        taskId: "t1",
        view: "proposal",
      },
      {
        id: "n2",
        kind: "tugas",
        to: rina.id,
        from: "budi",
        text: 'menandai "Minta izin pemakaian aula" tertahan',
        at: ago(25),
        taskId: "t2",
      },
      {
        id: "n3",
        kind: "komentar",
        to: rina.id,
        from: "sari",
        text: 'mengomentari "Susun cara penilaian"',
        at: ago(35),
        taskId: "t26",
      },
      {
        id: "n4",
        kind: "tugas",
        to: "budi",
        from: rina.id,
        text: 'memberimu tugas "Pesan konsumsi"',
        at: ago(90),
        taskId: "t29",
      },
      {
        id: "n5",
        kind: "tugas",
        to: "dimas",
        from: rina.id,
        text: 'memberimu tugas "Tombol daftar tidak bisa ditekan di HP"',
        at: ago(120),
        taskId: "t22",
      },
      {
        id: "n6",
        kind: "tugas",
        to: "sari",
        from: rina.id,
        text: 'memberimu tugas "Desain poster pembukaan"',
        at: ago(150),
        taskId: "t3",
      },
    ],
    runs: [
      {
        id: "r1",
        agentId: "synapse",
        taskId: "t1",
        requestedBy: "budi",
        thread: "anggaran",
        prompt: "@synapse rinci anggaran per pos, totalnya jangan lewat Rp45 juta",
        outputId: "proposal",
        state: "selesai",
        steps: ["Membaca Brief acara", "Membaca Keputusan tim", "Menulis Proposal"],
        reply:
          "Anggaran sudah kurinci menjadi enam pos dengan total Rp45.000.000. Biaya pendaftaran tidak kumasukkan sebagai pemasukan karena tim sudah memutuskan acaranya gratis.",
        did: [{ text: "Draf Proposal: Anggaran", view: "proposal", unitId: "anggaran" }],
        sources: ["Brief acara", "Keputusan tim"],
        createdAt: ago(12),
        endedAt: ago(11),
      },
    ],
    threads: [
      {
        id: "aturan",
        title: "Aturan tim dan tempat lomba",
        createdBy: "dimas",
        at: ago(38),
        agentId: "synapse",
      },
      {
        id: "konsumsi",
        title: "Berapa anggaran untuk konsumsi?",
        createdBy: "budi",
        at: ago(20),
        agentId: "synapse",
      },
      {
        id: "anggaran",
        title: "Rinci anggaran per pos, totalnya jangan lewat Rp45 juta",
        createdBy: "budi",
        at: ago(12),
        agentId: "synapse",
        from: "grup",
      },
      {
        id: "tertahan",
        title: "Apa yang masih menahan proposal?",
        createdBy: rina.id,
        at: ago(9),
        agentId: "synapse",
      },
    ],
    channels: [
      { id: "sponsor", name: "sponsor", createdBy: rina.id },
      { id: "publikasi", name: "publikasi", createdBy: "sari" },
    ],
    calls: [{ thread: "publikasi", people: ["sari", "dimas"], startedAt: ago(4) }],
    messages: [
      { id: "q1", thread: "aturan", from: "dimas", text: "Satu tim maksimal berapa orang?", at: ago(38) },
      {
        id: "q2",
        thread: "aturan",
        from: "synapse",
        text: "Menurut Keputusan tim: Satu tim maksimal 4 orang.",
        at: ago(38),
      },
      { id: "q3", thread: "aturan", from: "sari", text: "Tempatnya jadi di mana?", at: ago(26) },
      {
        id: "q4",
        thread: "aturan",
        from: "synapse",
        text: "Menurut Brief acara: Tempat: aula kampus. Izinnya masih diurus Budi.",
        at: ago(26),
      },
      {
        id: "s1",
        thread: "sponsor",
        from: "budi",
        text: "Koperasi kampus tertarik jadi sponsor. Mereka minta proposalnya sebelum akhir pekan.",
        at: ago(48),
      },
      {
        id: "s2",
        thread: "sponsor",
        from: rina.id,
        text: "Bagus. Anggarannya sudah masuk?",
        at: ago(44),
        replyTo: "s1",
      },
      {
        id: "s3",
        thread: "sponsor",
        from: "budi",
        text: "Sudah, tinggal kamu setujui.",
        at: ago(10),
        replyTo: "s1",
      },
      {
        id: "p1",
        thread: "publikasi",
        from: "sari",
        text: "Warna posternya aku samakan dengan website, biru dan putih.",
        at: ago(30),
      },
      {
        id: "p2",
        thread: "publikasi",
        from: "dimas",
        text: "Cocok. Kita bahas ukurannya di call, ya.",
        at: ago(5),
      },
      {
        id: "m1",
        thread: "grup",
        from: rina.id,
        text: "Brief dan keputusan rapat sudah aku masukkan ke Catatan. Proposalnya untuk sponsor, jadi harus singkat.",
        at: ago(64),
      },
      { id: "m2", thread: "grup", from: "sari", text: "Oke. Poster menyusul, aku mulai besok.", at: ago(58) },
      {
        id: "m3",
        thread: "grup",
        from: "budi",
        text: "@synapse rinci anggaran per pos, totalnya jangan lewat Rp45 juta",
        at: ago(12),
        opens: "anggaran",
      },
      {
        id: "m3a",
        thread: "anggaran",
        from: "budi",
        text: "@synapse rinci anggaran per pos, totalnya jangan lewat Rp45 juta",
        at: ago(12),
      },
      { id: "m4", thread: "anggaran", from: "synapse", text: "", at: ago(12), runId: "r1" },
      {
        id: "m5",
        thread: "grup",
        from: "dimas",
        text: "Panitia konfirmasi: tiap tim wajib bawa laptop dan kabel sendiri.",
        at: ago(6),
      },
      {
        id: "m5a",
        thread: "grup",
        from: "sari",
        text: "Colokannya disediakan panitia?",
        at: ago(5),
        replyTo: "m5",
      },
      {
        id: "m5b",
        thread: "grup",
        from: "dimas",
        text: "Iya, dua untuk tiap meja.",
        at: ago(4),
        replyTo: "m5",
      },
      { id: "m6", thread: "tertahan", from: rina.id, text: "Apa yang masih menahan proposal?", at: ago(9) },
      {
        id: "m7",
        thread: "tertahan",
        from: "synapse",
        text: "Bagian Anggaran masih menunggu persetujuanmu, dan bagian Risiko belum ditulis.",
        at: ago(9),
      },
      { id: "m8", thread: "konsumsi", from: "budi", text: "Berapa anggaran untuk konsumsi?", at: ago(20) },
      {
        id: "m9",
        thread: "konsumsi",
        from: "synapse",
        text: "Rp12.000.000 untuk konsumsi selama 24 jam.",
        at: ago(20),
      },
    ],
    context: [
      {
        id: "c1",
        name: "Brief acara",
        text: "Hackathon 24 jam untuk 200 mahasiswa. Anggaran Rp45.000.000. Tempat: aula kampus.",
        addedBy: rina.id,
      },
      {
        id: "c2",
        name: "Keputusan tim",
        text: "Pendaftaran gratis. Satu tim maksimal 4 orang.",
        addedBy: "sari",
      },
    ],
    activity: [
      { id: "a1", actor: "synapse", text: "mengirim draf Anggaran", at: ago(11) },
      { id: "a2", actor: "budi", text: 'menandai "Minta izin pemakaian aula" tertahan', at: ago(25) },
      { id: "a3", actor: rina.id, text: "menyetujui Rencana acara", at: ago(40) },
      { id: "a4", actor: "sari", text: "menambahkan catatan Keputusan tim", at: ago(61) },
      { id: "a6", actor: "penulis", text: 'menyelesaikan "Tulis pengumuman pembukaan"', at: ago(1450) },
      { id: "a7", actor: "sari", text: 'menyelesaikan "Pilih foto untuk slides sponsor"', at: ago(4300) },
      { id: "a5", actor: rina.id, text: "memulai Sprint 3", at: ago(8640) },
    ],
  };
}
