import { useLayoutEffect } from "react";
import { Link } from "wouter";
import { textLink } from "@/components/auth/AuthLayout";
import { Logo } from "@/components/Logo";
import { useLightOnly } from "@/lib/theme";
import { useTitle } from "@/lib/useTitle";

const contact = "synapse@bohonpiner.site";
/** Satu bagian: judul, lalu paragraf. Paragraf berupa daftar kalau isinya larik. */
type Part = [title: string, ...body: (string | string[])[]];

// Isinya harus sama dengan yang benar-benar dilakukan server. Ubah keduanya bersamaan.
const pages: Record<"privacy" | "terms", { title: string; intro: string; parts: Part[] }> = {
  privacy: {
    title: "Kebijakan privasi",
    intro:
      "Halaman ini menjelaskan data apa yang disimpan Synapse, untuk apa, dan siapa lagi yang ikut memprosesnya.",
    parts: [
      [
        "Data yang kami simpan",
        [
          "Akun: nama, email, foto profil, dan kata sandi. Kata sandi hanya disimpan dalam bentuk acak yang tidak bisa dibaca kembali.",
          "Isi ruang kerja: organisasi, project, catatan, tugas, dokumen, obrolan, dan percakapan dengan agent.",
          "Pesan pribadi antara dua orang.",
          "Status, waktu terakhir kamu aktif, dan pilihan pengaturan.",
        ],
        "Suara, gambar kamera, dan layar yang dibagikan di room tidak kami rekam atau simpan.",
      ],
      [
        "Data dari akun Google",
        "Kalau kamu masuk dengan Google, kami menerima nama, email, foto profil, dan nomor pengenal akunmu. Kami tidak meminta akses ke Gmail, Drive, kontak, atau data Google lainnya.",
        "Data ini hanya dipakai untuk membuat akunmu, memasukkanmu, dan menampilkan profilmu ke tim. Kami tidak menjualnya dan tidak memakainya untuk iklan.",
      ],
      [
        "Siapa yang bisa melihatnya",
        [
          "Anggota project melihat isi project, saluran obrolan, thread dengan agent, dan profil anggota lain.",
          "Pesan pribadi hanya ditampilkan ke pengirim dan penerimanya, dan tidak dikirim ke agent.",
          "Pengelola Synapse secara teknis bisa membuka isi server, dan hanya melakukannya kalau perlu untuk perbaikan, keamanan, atau permintaanmu.",
        ],
      ],
      [
        "Layanan lain yang ikut memproses",
        "Synapse memakai beberapa layanan pihak ketiga. Masing-masing hanya menerima yang dibutuhkan untuk tugasnya, dan mengikuti kebijakan privasinya sendiri.",
        [
          "Penyedia model AI: menerima permintaanmu ke agent beserta isi project yang terkait, termasuk nama anggota, supaya agent bisa menjawab.",
          "Layanan pencarian internet: menerima kata kunci yang ditulis agent.",
          "Pembuat browsermu, misalnya Google di Chrome: bisa menerima suaramu saat kamu memakai tombol bicara di kotak agent, untuk diubah menjadi teks. Kami hanya menerima teksnya.",
          "Google: untuk masuk dengan akun Google.",
          "Resend: mengirim email berisi kode dan undangan.",
          "Cloudflare: mengantarkan lalu lintas antara browsermu dan server kami.",
        ],
        "Karena itu, jangan menaruh kata sandi, nomor kartu, atau rahasia lain di dalam project.",
      ],
      [
        "Room suara dan video",
        "Suara, kamera, dan layar dikirim langsung antar browser peserta. Supaya bisa tersambung, alamat IP peserta dapat terlihat secara teknis oleh peserta lain dan oleh server Cloudflare serta Google yang membantu menyambungkan.",
      ],
      [
        "Cookie dan penyimpanan browser",
        "Kami memakai cookie untuk menjaga kamu tetap masuk, paling lama 30 hari, dan satu cookie sementara saat masuk dengan Google. Browsermu juga menyimpan pilihan tampilan dan tanda pesan yang sudah dibaca. Tidak ada cookie iklan atau pelacak.",
      ],
      [
        "Berapa lama disimpan dan cara menghapusnya",
        "Data disimpan selama akun atau project-nya masih ada. Kamu bisa menghapus pesan sendiri, dan Ketua atau pengelola organisasi bisa menghapus project.",
        `Untuk menghapus akun, atau meminta salinan dan perbaikan datamu, kirim email ke ${contact} dari alamat yang terdaftar. Kami memprosesnya paling lama 30 hari.`,
      ],
      [
        "Perubahan dan kontak",
        `Kalau kebijakan ini berubah, tanggal di atas ikut berubah. Pertanyaan bisa dikirim ke ${contact}.`,
      ],
    ],
  },
  terms: {
    title: "Ketentuan layanan",
    intro: "Dengan memakai Synapse, kamu setuju dengan ketentuan di bawah ini.",
    parts: [
      [
        "Tentang Synapse",
        "Synapse adalah ruang kerja bersama untuk tim dan AI. Aplikasi ini dibuat oleh tim mahasiswa untuk lomba AXIS 2026 dan saat ini bisa dipakai gratis.",
      ],
      [
        "Akunmu",
        "Pakai data yang benar, jaga kata sandimu, dan jangan memakai akun orang lain. Kalau umurmu di bawah 18 tahun, pakai Synapse dengan izin orang tua atau wali.",
      ],
      [
        "Yang tidak boleh dilakukan",
        [
          "Memakai Synapse untuk hal yang melanggar hukum, menipu, atau mengganggu orang lain.",
          "Mengunggah isi yang bukan hakmu, atau data pribadi orang lain tanpa izinnya.",
          "Mencoba membobol, membebani, atau mengakali batas pemakaian layanan.",
        ],
      ],
      [
        "Isi yang kamu buat",
        "Semua yang kamu tulis dan unggah tetap milikmu. Kamu mengizinkan kami menyimpan, menampilkan ke timmu, dan memprosesnya, termasuk lewat penyedia model AI, sebatas yang diperlukan supaya Synapse berjalan.",
      ],
      [
        "Hasil dari agent AI",
        "Agent bisa salah, termasuk soal angka, tanggal, dan sumber. Periksa hasilnya sebelum dipakai. Keputusan untuk menyetujui dan memakainya ada di tanganmu dan timmu.",
        "Jangan menjadikan jawaban agent sebagai pengganti nasihat hukum, kesehatan, atau keuangan dari ahlinya.",
      ],
      [
        "Ketersediaan layanan",
        "Kami berusaha menjaga Synapse tetap berjalan, tetapi tidak menjamin selalu tersedia atau bebas dari kesalahan. Fitur bisa berubah atau dihentikan. Simpan salinan dokumen penting, misalnya dengan mengunduhnya sebagai PDF.",
        "Sejauh diizinkan hukum, kami tidak bertanggung jawab atas kerugian akibat gangguan layanan, kehilangan data, atau pemakaian hasil agent.",
      ],
      [
        "Penghentian akun",
        `Kamu bisa berhenti kapan saja dan meminta akunmu dihapus lewat ${contact}. Kami bisa menutup akun yang melanggar ketentuan ini.`,
      ],
      [
        "Hukum dan kontak",
        `Ketentuan ini mengikuti hukum Indonesia. Kalau ada yang berubah, tanggal di atas ikut berubah. Pertanyaan bisa dikirim ke ${contact}.`,
      ],
    ],
  },
};

/** Alamat email di dalam kalimat bisa diklik. */
const withContact = (text: string) =>
  text.split(contact).flatMap((part, i) =>
    i
      ? [
          <a key={i} href={`mailto:${contact}`} className={textLink}>
            {contact}
          </a>,
          part,
        ]
      : [part],
  );

export function LegalPage({ kind }: { kind: keyof typeof pages }) {
  const { title, intro, parts } = pages[kind],
    other = kind === "privacy" ? "terms" : "privacy";
  useLightOnly();
  useTitle(title);
  useLayoutEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return (
    <div className="mx-auto max-w-2xl px-5 pb-20">
      <header className="py-4">
        <Link
          href="/"
          className="home inline-flex min-h-11 items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <Logo />
        </Link>
      </header>
      <main className="pt-8 text-[1.0625rem] leading-relaxed md:pt-12">
        <h1 className="t-row">{title}</h1>
        <p className="mt-3 text-muted-foreground">Berlaku sejak 24 Desember 2026</p>
        <p className="mt-6">{intro}</p>
        {parts.map(([name, ...body]) => (
          <section key={name} className="mt-9">
            <h2 className="text-xl font-semibold">{name}</h2>
            {body.map((part, i) =>
              typeof part === "string" ? (
                <p key={i} className="mt-3">
                  {withContact(part)}
                </p>
              ) : (
                <ul key={i} className="mt-3 list-disc space-y-1.5 pl-5">
                  {part.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
      </main>
      <footer className="mt-12 flex flex-wrap gap-x-6 gap-y-2 border-t pt-6">
        <Link href={`/${other}`} className={`${textLink} py-1.5`}>
          {pages[other].title}
        </Link>
        <Link href="/" className={`${textLink} py-1.5`}>
          Kembali ke beranda
        </Link>
      </footer>
    </div>
  );
}
