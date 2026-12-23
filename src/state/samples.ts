import { addTasks, type Content, createProject, createSample, type Hue, type Member, memberColors, newTask, type Project, type Sprint, type Task } from "@/shared";
import { addDays, today } from "@/lib/dates";

type Row = [title: string, owner: string, group: string, from: number, to: number, extra?: Partial<Task>];
const doneAt = (offset: number): Partial<Task> => ({ status: "selesai", doneAt: Date.now() + offset * 86_400_000 });

/** Project kecil dari daftar singkat, supaya pindah project terasa nyata. */
function small(values: { id: string; name: string; goal: string; icon: string }, members: Member[], groups: [string, Hue, number, number][], rows: Row[], sprint: Pick<Sprint, "name" | "goal"> & { days: [number, number] }, note: [string, string], doc: [name: string, ...parts: [string, string][]]): Project {
  const now = today(), date = (n: number) => addDays(now, n);
  const base = createProject(values, members.find((m) => m.role === "Ketua")!);
  const by = members[0].id;
  const epics = groups.map(([title, hue, from, to]) => ({ ...newTask({ title, owner: base.members[0].id, type: "epic" as const, hue, start: date(from), due: date(to) }, by), id: title }));
  const [docName, ...parts] = doc, units = parts.map(([heading, body], i) => ({ id: `b${i + 1}`, official: { heading, body } satisfies Content, draft: null, history: [] }));
  const tasks = rows.map(([title, owner, group, from, to, extra]) => ({ ...newTask({ title, owner, epicId: group, sprintId: to <= sprint.days[1] ? "s1" : "", start: date(from), due: date(to) }, by), ...extra }));
  return {
    ...addTasks({ ...base, members, agents: base.agents.map((a) => ({ ...a, id: a.handle })) }, [...tasks, ...epics]),
    channels: base.channels.map((c) => ({ ...c, agentId: "synapse" })),
    sprints: [{ id: "s1", name: sprint.name, goal: sprint.goal, start: date(sprint.days[0]), end: date(sprint.days[1]), state: "aktif", committed: tasks.filter((t) => t.sprintId).length, completed: 0 }],
    outputs: [{ id: `${values.id}-dok`, name: docName, type: "doc", units }, base.outputs[1]],
    context: [{ id: "c1", name: note[0], text: note[1], addedBy: by }],
    activity: [{ id: "a1", actor: members[1].id, text: `menyelesaikan "${rows[0][0]}"`, at: Date.now() - 5 * 3_600_000 }],
  };
}

const person = (id: string, name: string, color: number, role: Member["role"] = "Anggota"): Member => ({ id, name, role, color: memberColors[color] });

/** Isi awal untuk akun yang baru masuk. Pengguna menjadi Ketua di dua project dan Anggota di satu project. */
const samples: Record<string, (me: Member) => Project> = {
  hackathon: (me) => createSample("hackathon", me),
  seminar: (me) => small({ id: "seminar", name: "Seminar Karier 2027", goal: "Seminar satu hari untuk 150 mahasiswa tingkat akhir", icon: "🎤" },
    [{ ...me, role: "Anggota" }, person("maya", "Maya", 4, "Ketua"), person("tegar", "Tegar", 6)],
    [["Pembicara", "ungu", -8, 12], ["Peserta", "biru", -4, 20]], [
      ["Susun daftar pembicara", "maya", "Pembicara", -8, -5, doneAt(-5)],
      ["Kirim undangan pembicara", "tegar", "Pembicara", -3, 2, { status: "jalan" }],
      ["Tulis deskripsi acara", me.id, "Peserta", -2, 1, { status: "jalan" }],
      ["Buat formulir peserta", me.id, "Peserta", 1, 5],
      ["Rangkum pertanyaan peserta", "penulis", "Peserta", 9, 12],
      ["Pesan kue dan kopi", "tegar", "Peserta", 12, 16],
    ], { name: "Sprint 1", goal: "Pembicara dan pendaftaran siap", days: [-6, 7] }, ["Keputusan rapat", "Seminar gratis. Pembicara dari tiga bidang berbeda."],
    ["Susunan acara", ["Pagi", "Pembukaan, lalu dua pembicara dari bidang teknologi dan keuangan."], ["Siang", "Satu pembicara dari bidang kreatif, dilanjutkan tanya jawab."]]),
  website: (me) => small({ id: "website", name: "Website Himpunan", goal: "Halaman baru untuk pengurus periode 2027", icon: "🌐" },
    [{ ...me, role: "Ketua" }, person("bagas", "Bagas", 3), person("nadia", "Nadia", 7)],
    [["Isi halaman", "hijau", -10, 8], ["Tampilan", "pink", -6, 15]], [
      ["Kumpulkan foto pengurus", "nadia", "Isi halaman", -10, -4, doneAt(-4)],
      ["Tulis profil himpunan", "penulis", "Isi halaman", -5, -1, doneAt(-1)],
      ["Rancang halaman depan", "bagas", "Tampilan", -4, 3, { status: "jalan" }],
      ["Menu tertutup di HP lama", "bagas", "Tampilan", -1, 2, { type: "bug", priority: "tinggi" }],
      ["Periksa ejaan semua halaman", "reviewer", "Isi halaman", 4, 6],
      ["Pasang kalender kegiatan", me.id, "Tampilan", 9, 15],
    ], { name: "Sprint 1", goal: "Halaman depan bisa dilihat", days: [-7, 6] }, ["Panduan isi", "Pakai bahasa santai. Foto harus seizin orangnya."],
    ["Isi halaman depan", ["Judul", "Himpunan yang dekat dengan mahasiswanya."], ["Tentang kami", "Kami mengurus kegiatan belajar, minat, dan keluhan mahasiswa satu jurusan."]]),
};
/** Target tiap project contoh adalah tenggat tugas terakhirnya. */
export const sampleProjects: typeof samples = Object.fromEntries(Object.entries(samples).map(([id, make]) => [id, (me: Member) => { const p = make(me); return { ...p, target: p.tasks.reduce((last, t) => (t.due > last ? t.due : last), "") }; }]));
