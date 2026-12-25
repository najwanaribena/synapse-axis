import type { Command } from "./commands";

/** Id anggota atau id agent. Keduanya bisa memiliki tugas dan mengirim pesan. */
export type ActorId = string;

export interface Member {
  id: ActorId;
  name: string;
  role: "Ketua" | "Anggota";
  color: string;
  /** Alamat foto profil. */ photo?: string;
}

/** Status yang ditulis orangnya sendiri. `until` adalah waktu hilangnya, atau 0 kalau menunggu dihapus. */
export interface Status {
  emoji: string;
  text: string;
  until: number;
}
/** Keadaan satu anggota saat ini. `view` kosong kalau sedang membuka project lain, dan `seen` 0 kalau belum pernah tercatat. */
export interface Presence {
  id: ActorId;
  online: boolean;
  view?: string;
  seen: number;
  status: Status | null;
}

export const agentRoles = ["umum", "penulis", "desainer", "reviewer"] as const;
export type AgentRole = (typeof agentRoles)[number];
export interface Agent {
  id: ActorId;
  handle: string;
  name: string;
  role: AgentRole;
  instruction: string;
}

export const slideLayouts = [
  "cover",
  "poin",
  "angka",
  "tabel",
  "bagian",
  "kartu",
  "langkah",
  "banding",
  "kutipan",
  "grafik",
  "foto",
  "penutup",
] as const;
/** Bagian dokumen yang bentuknya khusus: sampul, dan bagian-bagian surat resmi. */
export const docLayouts = ["sampul", "kop", "judul", "info", "surat", "ttd"] as const;
export const themes = ["biru", "malam", "hangat", "hutan", "ungu", "editorial"] as const;
export type Theme = (typeof themes)[number];
export interface Content {
  heading: string;
  body: string;
  layout?: (typeof slideLayouts)[number] | (typeof docLayouts)[number];
  /** Warna seluruh slides, ditulis di slide pertama. */ theme?: Theme;
  /** Ilustrasi slide: nama dari `artNames`, atau alamat foto dari Catatan. */ art?: string[];
}
/** Ilustrasi 3D di public/art, dari 3dicons.co (CC0). */
export const artNames = [
  "api",
  "baterai",
  "bendera",
  "berkas",
  "buku",
  "cari",
  "catur",
  "centang",
  "dompet",
  "folder",
  "gambar",
  "gembok",
  "grafik",
  "hadiah",
  "hati",
  "headphone",
  "ide",
  "jam",
  "jempol",
  "kalender",
  "kalkulator",
  "kamera",
  "kantong-uang",
  "kartu",
  "koin",
  "kompas",
  "komputer",
  "kopi",
  "kuas",
  "kubus",
  "kunci",
  "lokasi",
  "mahkota",
  "matahari",
  "medali",
  "megafon",
  "mikrofon",
  "musik",
  "obrolan",
  "olahraga",
  "orang",
  "palet",
  "payung",
  "pengaturan",
  "pensil",
  "percakapan",
  "perempuan",
  "perisai",
  "perjalanan",
  "perkakas",
  "petir",
  "piala",
  "ponsel",
  "puzzle",
  "roket",
  "sains",
  "sihir",
  "surat",
  "target",
  "tas",
  "tautan",
  "teh",
  "telepon",
  "uang",
  "video",
  "wifi",
] as const;
export interface Draft {
  /** Berbeda tiap kali draf diganti. Draf lama belum punya. */ id?: string;
  content: Content;
  requestedBy: ActorId;
  agentId: ActorId;
  sources: string[];
  taskId: string;
}
/** Satu bagian dokumen atau satu slide. `official` null berarti bagian ini belum pernah disetujui. */
export interface Unit {
  id: string;
  official: Content | null;
  draft: Draft | null;
  history: Content[];
}
export const outputTypes = ["doc", "slides", "sheet", "web"] as const;
/** "web" selalu berisi satu bagian: `body` adalah berkas HTML lengkap. Di "sheet", satu bagian adalah satu lembar berisi CSV. */
export interface Output {
  id: string;
  name: string;
  type: (typeof outputTypes)[number];
  units: Unit[];
}

export const taskStatuses = ["todo", "jalan", "review", "selesai"] as const;
export type TaskStatus = (typeof taskStatuses)[number];
export const priorities = ["rendah", "sedang", "tinggi"] as const;
export type Priority = (typeof priorities)[number];
/** Epic menaungi tugas lain dan tidak ikut masuk sprint atau papan. */
export const taskTypes = ["epic", "story", "task", "bug"] as const;
export type TaskType = (typeof taskTypes)[number];
export const hues = ["biru", "hijau", "kuning", "ungu", "pink"] as const;
export type Hue = (typeof hues)[number];
export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}
export interface Comment {
  id: string;
  from: ActorId;
  text: string;
  at: number;
}
export interface Task {
  id: string;
  /** Nomor urut di project, tampil sebagai HACK-12. */ no: number;
  type: TaskType;
  epicId: string;
  /** Kosong berarti masih di backlog. */ sprintId: string;
  hue?: Hue;
  doneAt?: number;
  title: string;
  description: string;
  owner: ActorId;
  requestedBy: ActorId;
  status: TaskStatus;
  priority: Priority;
  start: string;
  due: string;
  blocked: string;
  dependsOn: string[];
  checklist: ChecklistItem[];
  comments: Comment[];
  outputId?: string;
  unitId?: string;
}

/** Satu hal yang dikerjakan agent, dan apa yang dibuka saat diklik. */
export interface Result {
  text: string;
  taskId?: string;
  view?: string;
  unitId?: string;
  thread?: string;
  /** Tidak jadi dilakukan. */ failed?: boolean;
}
export type RunState = "antre" | "jalan" | "selesai" | "gagal" | "dibatalkan";
export interface Run {
  id: string;
  agentId: ActorId;
  taskId: string;
  requestedBy: ActorId;
  thread: string;
  prompt: string;
  /** Teks yang diblok peminta di dokumen. Permintaannya hanya tentang teks itu. */ quote?: string;
  /** Tugas yang diperiksa. Jawabannya ditulis sebagai komentar di sana. */ aboutTaskId?: string;
  /** Yang sudah dikerjakan. */ did?: Result[];
  /** Yang menunggu izin orang sebelum dijalankan. */ asks?: { text: string; command: Command }[];
  /** Tugasnya dibuat hanya untuk permintaan ini. */ ownTask?: boolean;
  outputId?: string;
  unitId?: string;
  state: RunState;
  steps: string[];
  reply: string;
  /** Bahan yang dipakai untuk menjawab. */ sources?: string[];
  createdAt: number;
  endedAt?: number;
}

/** Percakapan tim dengan agent. Semua anggota bisa membaca dan ikut menulis di setiap thread. */
export interface Thread {
  id: string;
  title: string;
  createdBy: ActorId;
  at: number;
  /** Agent yang terakhir diajak bicara. */ agentId: ActorId;
  /** Saluran tempat thread ini dimulai. */ from?: string;
}
/** `thread` adalah "grup" (saluran #umum), id saluran, atau id thread dengan agent. */
export interface Message {
  id: string;
  thread: string;
  from: ActorId;
  text: string;
  at: number;
  runId?: string;
  /** Teks dokumen yang dibicarakan. */ quote?: string;
  /** Pesan utama yang dibalas. */ replyTo?: string;
  /** Thread yang dimulai dari pesan ini. */ opens?: string;
  /** Kejadian, bukan ucapan, dari versi lama yang mencatat akhir call. */ event?: boolean;
}
export interface Channel {
  id: string;
  name: string;
  createdBy: ActorId;
}
/** Pesan pribadi antara dua orang. Disimpan terpisah dari project, jadi anggota lain dan agent tidak pernah menerimanya. */
export interface Direct {
  id: string;
  from: ActorId;
  to: ActorId;
  text: string;
  at: number;
}
/** Orang-orang yang sedang di room suara satu saluran. Hilang setelah orang terakhir keluar. */
export interface Call {
  thread: string;
  people: ActorId[];
  startedAt: number;
}
export interface ContextItem {
  id: string;
  name: string;
  text: string;
  addedBy: ActorId;
  /** Gambar asal catatan ini, kalau diunggah sebagai gambar. */ picture?: string;
  /** Isi sebelum perubahan terakhir. */ previous?: { name: string; text: string };
}
export interface Activity {
  id: string;
  actor: ActorId;
  text: string;
  at: number;
}

export type SprintState = "rencana" | "aktif" | "selesai";
/** `committed` dan `completed` adalah jumlah tugas, dicatat saat sprint dimulai dan diselesaikan, supaya laporan lama tidak berubah. */
export interface Sprint {
  id: string;
  name: string;
  goal: string;
  start: string;
  end: string;
  state: SprintState;
  committed: number;
  completed: number;
}

export type RuleWhen =
  | { event: "dibuat"; type: TaskType | "semua" }
  | { event: "status"; status: TaskStatus }
  | { event: "tertahan" };
export type RuleThen =
  | { do: "periksa"; agentId: ActorId }
  | { do: "tugaskan"; owner: ActorId }
  | { do: "prioritas"; priority: Priority }
  | { do: "komentar"; text: string }
  | { do: "sprint" };
export interface Rule {
  id: string;
  enabled: boolean;
  when: RuleWhen;
  then: RuleThen;
  count: number;
  lastAt?: number;
}

export const noticeKinds = ["tugas", "komentar", "draf", "obrolan", "sprint"] as const;
export type NoticeKind = (typeof noticeKinds)[number];
/** `view` adalah halaman yang dibuka kalau pemberitahuannya bukan tentang tugas. */
export interface Notice {
  id: string;
  to: ActorId;
  from: ActorId;
  text: string;
  at: number;
  kind?: NoticeKind;
  taskId?: string;
  view?: string;
  thread?: string;
  root?: string;
}

export interface Project {
  /** Organisasinya, warna di daftar, sedang diarsipkan, dan terbuka untuk seluruh organisasi. */ orgId?: string;
  hue?: Hue;
  archived?: boolean;
  open?: boolean;
  /** Alamat gambar dan sampul yang diunggah. */ picture?: string;
  cover?: string;
  id: string;
  name: string;
  goal: string;
  icon: string;
  /** Tanggal project ini harus selesai. */ target?: string;
  members: Member[];
  agents: Agent[];
  outputs: Output[];
  tasks: Task[];
  messages: Message[];
  runs: Run[];
  context: ContextItem[];
  activity: Activity[];
  /** Awalan kode tugas, misalnya HACK. */ key: string;
  lastNo: number;
  sprints: Sprint[];
  rules: Rule[];
  notices: Notice[];
  channels: Channel[];
  threads: Thread[];
  calls: Call[];
}
