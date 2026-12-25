# Synapse

> AXIS 2026 | Frontend Development Competition | GALAKSI 2026

**Kategori:** C (Collaborative Digital Enterprise Platform)

**Tim:** Bohonpiner

**Perguruan Tinggi:** Institut Teknologi Bandung

**Status proyek:** Siap dinilai

**Website:** <https://synapse.bohonpiner.site>

![Beranda Synapse di laptop](docs/gambar/beranda.webp)

## 1. Ringkasan Proyek

Pekerjaan tim organisasi biasanya tersebar: obrolan di satu aplikasi, tugas di aplikasi lain, proposal di dokumen terpisah, lalu AI di tab yang berbeda. Akibatnya brief harus dijelaskan berulang kali, hasil AI disalin tanpa jelas siapa yang sudah memeriksanya, dan ketua sulit tahu pekerjaan mana yang sedang tertahan.

**Synapse** adalah satu ruang kerja untuk tim dan agent AI. Tim menyimpan brief dan keputusan di satu tempat, lalu cukup menulis permintaan seperti mengirim pesan. Agent membaca bahan tim, mengerjakannya menjadi dokumen, slides, tabel, atau tugas, dan menyebutkan sumbernya. Hasilnya selalu masuk sebagai **draf**, dan hanya **Ketua** yang bisa mengesahkannya. Sasaran utamanya adalah organisasi mahasiswa, panitia acara, dan tim kecil. Manfaatnya: pekerjaan menulis dan merapikan lebih cepat selesai, sedangkan keputusan tetap di tangan manusia.

## 2. Kategori Studi Kasus

**Kategori terpilih:** C. Collaborative Digital Enterprise Platform

| Yang diminta Kategori C | Jawaban Synapse |
| --- | --- |
| Pembagian tugas | Tugas punya penanggung jawab (orang atau agent), tenggat, prioritas, langkah, dan ketergantungan |
| Pemantauan progres | Papan geser, rencana per sprint, jadwal dengan peringatan bentrok, dan laporan bergrafik |
| Ringkasan aktivitas tim | Beranda berisi "Menunggu kamu", kemajuan sprint, dan kabar tim. Agent juga bisa meringkas obrolan |

## 3. Fitur Utama

| No. | Fitur | Peran pengguna | Keterangan |
| --- | --- | --- | --- |
| 1 | Navigasi ke fitur utama | Semua | Tujuh halaman di menu samping. Di HP menjadi bilah bawah |
| 2 | Pencarian dan penyaringan data | Semua | `Ctrl K` mencari tugas, isi dokumen, catatan, dan obrolan. Tugas bisa disaring per orang, kelompok, dan yang penting saja |
| 3 | Agent AI | Semua anggota | Menulis dokumen, slides, tabel, dan halaman web, mengatur tugas, serta menjawab pertanyaan dari bahan tim |
| 4 | Persetujuan draf | Ketua | Bandingkan dengan versi lama, lalu setujui atau tolak. Anggota hanya melihat "Menunggu Ketua" |
| 5 | Tugas | Semua | Papan, rencana, dan jadwal. Kartu bisa digeser dengan mouse, sentuhan, atau keyboard |
| 6 | Dokumen | Semua | Blok teks mana pun untuk meminta agent mengubah bagian itu saja. Unduh PDF, Excel, atau CSV |
| 7 | Catatan dan unggah berkas | Semua | PDF, Word, PowerPoint, Excel, CSV, dan gambar dibaca lalu menjadi bahan untuk agent |
| 8 | Obrolan dan ruang suara | Semua | Saluran, balasan, pesan pribadi, dan panggilan dengan kamera serta berbagi layar |
| 9 | Laporan | Semua | Keadaan tugas, sisa sprint, dan beban kerja. Setiap grafik bisa dilihat sebagai angka |
| 10 | Organisasi | Pemilik, Admin | Mengundang orang, mengatur peran, dan membuat project |

## 4. Teknologi yang Digunakan

- **Teknologi frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui (Radix UI), wouter untuk alamat halaman, dnd-kit untuk geser kartu, Zod untuk validasi, dan Three.js untuk ilustrasi 3D di halaman depan.
- **Sumber data:** API Synapse lewat HTTP dan WebSocket, sehingga perubahan langsung terlihat oleh seluruh anggota. Kode servernya tidak termasuk di repository ini. Data contohnya fiktif.
- **Hosting:** server tim, dibuka lewat Cloudflare Tunnel.

Susunan folder:

```text
src/
  pages/        halaman sesuai alamatnya
  components/   tampilan, dikelompokkan per fitur (agent, chat, tasks, org, settings, landing)
  shared/       aturan inti tanpa React: perintah, izin, format dokumen, dan rumus tabel
  state/        data yang sedang dibuka dan sambungan langsung ke server
  lib/          pembaca berkas, pembuat Excel, tanggal, dan sesi masuk
test/           pengujian untuk src/shared dan src/lib
```

Semua perubahan project lewat satu fungsi, `apply(project, pelaku, perintah)` di [`src/shared/apply.ts`](src/shared/apply.ts). Aturan seperti "hanya Ketua yang bisa menyetujui draf" ditulis dan diuji di sana, bukan tersebar di tombol.

## 5. Alur Pengguna

```mermaid
flowchart LR
  A[Simpan brief di Catatan] --> B[Tulis permintaan ke agent]
  B --> C[Agent membaca bahan dan bekerja]
  C --> D[Hasil masuk sebagai draf]
  D --> E{Ketua memeriksa}
  E -- Setujui --> F[Menjadi dokumen resmi]
  E -- Tolak atau minta ubah --> B
  F --> G[Tugas dan laporan ikut diperbarui]
```

**Mencoba alur utama (sekitar 3 menit):**

1. Buka <https://synapse.bohonpiner.site>, pilih **Masuk**, lalu pakai akun juri. Bisa juga membuat akun sendiri, lalu memilih **Lihat contoh dulu** untuk mendapat project yang sudah terisi.
2. Buka organisasi **Himpunan Informatika**, lalu project **Hackathon Nusantara 2027**.
3. Di **Beranda**, tulis: `Buatkan dokumen anggaran rapat dalam bentuk tabel: snack 30 kotak x 15 ribu, air 2 dus x 50 ribu, fotokopi 100 lembar x 500.` Kalau dokumen itu sudah pernah dibuat, ganti nama rapatnya.
4. Tunggu sampai agent selesai, biasanya di bawah satu menit, lalu buka hasilnya. Totalnya Rp600.000 dan masih bertanda draf.
5. Tekan **Setujui**. Tabelnya menjadi resmi dan bisa diunduh sebagai Excel atau PDF.
6. Buka **Tugas**, lalu geser satu kartu ke kolom berikutnya.
7. Buka **Laporan** untuk melihat kemajuan tim.

| Agent mengerjakan permintaan | Ketua memeriksa draf |
| --- | --- |
| ![Percakapan dengan agent](docs/gambar/agent.webp) | ![Draf menunggu persetujuan](docs/gambar/draf.webp) |

![Papan tugas, dengan agent sebagai penanggung jawab seperti anggota lain](docs/gambar/tugas.webp)

## 6. Menjalankan Karya

Diperlukan [Bun](https://bun.sh) 1.3 atau yang lebih baru.

```sh
bun install
bun run dev:online   # buka http://localhost:5180, datanya dari server Synapse yang sedang online
```

Masuk dengan email dan kata sandi. Tombol Google hanya berfungsi di alamat website yang asli.

Perintah lain:

```sh
bun test             # pengujian
bun run check        # pemeriksaan tipe
bun run build        # hasil akhir di dist/
bun run format       # merapikan kode
bun run dev          # memakai API di komputer sendiri (http://127.0.0.1:4700)
```

## 7. Pengujian Fungsional

Diuji pada 25 Desember 2026 dengan Google Chrome. Ukuran HP memakai layar tiruan 390 x 844.

| Skenario | Hasil yang diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- |
| Buka menu utama | Halaman tujuan tampil | Semua halaman di menu terbuka tanpa galat | Lulus |
| Meminta agent membuat pengumuman | Dokumen masuk sebagai draf | Draf 5 bagian jadi dalam 18 detik, lengkap dengan sumbernya | Lulus |
| Meminta agent membuat tabel anggaran | Hitungannya benar | Tabel jadi dalam 8 detik, totalnya tepat Rp600.000 | Lulus |
| Ketua menyetujui draf | Draf menjadi isi resmi | Status berubah menjadi resmi | Lulus |
| Anggota membuka draf | Tidak bisa menyetujui | Tombol tidak ada, tertulis "Menunggu Ketua" | Lulus |
| Anggota biasa membuat project | Ditolak | Tombol tidak tampil dan permintaannya ditolak server | Lulus |
| Formulir kosong atau salah | Pesan yang jelas | Tampil "Tulis tugasnya, minimal 4 huruf." dan "Email atau kata sandi salah." | Lulus |
| Pencarian | Hasil sesuai kata kunci | "aula" menemukan tugas, isi dokumen, catatan, dan obrolan | Lulus |
| Navigasi papan ketik | Fokus dapat diikuti | Fokus terlihat di setiap perhentian Tab. Kartu tugas bisa dipindah dengan Spasi dan panah | Lulus |
| Tampilan mobile | Antarmuka responsif | Tidak ada halaman yang melebar, menu pindah ke bawah | Lulus |
| Aksesibilitas | Tidak ada pelanggaran WCAG A dan AA yang terdeteksi alat | 0 temuan axe-core di halaman yang diperiksa, mode terang dan gelap | Lulus |
| Pengujian otomatis | Semua lolos | 54 dari 54 lolos | Lulus |

![Synapse di HP](docs/gambar/hp.webp)

## 8. Tautan Karya

- **Website yang sudah di-deploy:** <https://synapse.bohonpiner.site>
- **Repository source code:** <https://github.com/najwanaribena/synapse-axis>
- **Video demo (maksimal 3 menit):** <https://drive.google.com/file/d/1zPVf-EZnwaXD64rUeGAv3p46AEl-4OYe/view?usp=sharing>
- **Dokumen ringkasan PDF (5 halaman):** <https://drive.google.com/file/d/15lZ2ep5xEdnA3k2wLjUjw0fw_NmfNo-o/view?usp=sharing>

## 9. Akun Demonstrasi untuk Juri

Akun juri dikirim lewat jalur privat panitia dan tidak ditulis di sini. Akun itu berperan sebagai Ketua, jadi bisa mencoba persetujuan draf.

## 10. Tim Pengembang

**Bohonpiner**, Institut Teknologi Bandung

- Najwan Aribena Pratama
- Aryangga Fadillah Arham

## 11. Lisensi dan Atribusi

Hak cipta kode, desain, dan maskot Synapse ada pada tim Bohonpiner (2026). Kodenya dibuka untuk keperluan penilaian AXIS 2026.

Bahan pihak ketiga yang dipakai:

| Bahan | Lisensi |
| --- | --- |
| React, Vite, Tailwind CSS, Radix UI, shadcn/ui, dnd-kit, Three.js, Zod, Sonner, react-markdown, remark-gfm, fflate | MIT |
| pdf.js, SheetJS, class-variance-authority, TypeScript | Apache 2.0 |
| Lucide (ikon) | ISC |
| jsdiff | BSD 3-Clause |
| wouter | Unlicense |
| Google Sans Flex, Funnel Sans, Hedvig Letters Serif, Geist Mono (huruf) | SIL Open Font License 1.1 |
| Ilustrasi 3D untuk slides di `public/art`, dari [3dicons.co](https://3dicons.co) | CC0 |
| Musik video demo, "Funky Chunk" oleh Kevin MacLeod ([incompetech.com](https://incompetech.com)) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

---

**AXIS 2026**  
*Where Innovation Meets Web Technology.*
