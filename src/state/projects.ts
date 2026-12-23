import { createProject, dropMember, log, type Member, memberColors, type Project, uid } from "@/shared";
import type { ProjectSummary, User } from "@/lib/api";
import { readProfile, writeProfile } from "@/lib/profile";
import { DemoStore } from "./demoStore";
import { changeOrg, changeOrgs, getOrgs, orgOf } from "./orgs";
import { clearPictures, copyPictures } from "./pictures";
import { sampleProjects } from "./samples";

/** Selama belum diisi "1", project memakai data contoh di browser. Login tetap lewat API. */
export const dataLive = import.meta.env.VITE_DATA_LIVE === "1";

const stores = new Map<string, DemoStore>();
const keyOf = (user: User, id = "daftar") => `synapse-project:${user.id}:${id}`;
const memberOf = (user: User): Member => ({ id: user.id, name: user.name, role: "Ketua", color: readProfile(user.id).color ?? memberColors[0] });
const read = (user: User): string[] => { try { return JSON.parse(localStorage.getItem(keyOf(user)) ?? "null") ?? Object.keys(sampleProjects); } catch { return Object.keys(sampleProjects); } };
const write = (user: User, ids: string[]) => { try { localStorage.setItem(keyOf(user), JSON.stringify(ids)); } catch { /* daftar hanya berlaku sampai halaman ditutup */ } };

function store(user: User, id: string, initial: () => Project): DemoStore {
  const key = keyOf(user, id);
  if (!stores.has(key)) stores.set(key, new DemoStore(key, initial));
  return stores.get(key)!;
}

export function openLocal(user: User, id: string): DemoStore | null {
  if (!read(user).includes(id)) return null;
  return store(user, id, () => sampleProjects[id]?.(memberOf(user)) ?? createProject({ id, name: "Project", goal: "" }, memberOf(user)));
}

/** Tujuan "Buka app" dan tombol kembali. */
export const homePath = dataLive ? "/projects" : "/app";

const join = (target: DemoStore, person: Pick<Member, "id" | "name" | "color">) => {
  if (target.get().members.some((m) => m.id === person.id)) return;
  target.change((p) => ({ ...p, members: [...p.members, { id: person.id, name: person.name, color: person.color, role: "Anggota" }] }));
};

/** `people` adalah orang organisasi yang diundang. Kalau `open`, semuanya ikut. */
export function createLocal(user: User, { org: orgId, open, people, ...values }: { name: string; goal: string; icon: string; org: string; open: boolean; people: string[] }): DemoStore {
  const id = uid(), made = store(user, id, () => createProject({ id, ...values }, memberOf(user)));
  made.save();
  write(user, [id, ...read(user)]);
  changeOrg(user, orgId, (o) => ({ projects: [id, ...o.projects], open: open ? [id, ...(o.open ?? [])] : o.open }));
  for (const person of getOrgs(user).find((o) => o.id === orgId)?.people ?? []) if (open || people.includes(person.id)) join(made, person);
  return made;
}

/** Menambah orang ke organisasi, dan ke semua project yang terbuka untuk semua orang. Mengembalikan pesan kalau gagal. */
export function addPerson(user: User, orgId: string, name: string): string | undefined {
  const org = getOrgs(user).find((o) => o.id === orgId);
  if (!org) return "Organisasi ini sudah tidak ada.";
  if (org.people.some((p) => p.name.toLowerCase() === name.toLowerCase())) return `${name} sudah ada di organisasi ini.`;
  const person = { id: uid(), name, role: "Anggota" as const, color: memberColors[org.people.length % memberColors.length] };
  changeOrg(user, orgId, (o) => ({ people: [...o.people, person] }));
  for (const id of org.open ?? []) { const target = openLocal(user, id); if (target) join(target, person); }
}

/** Pengganti undangan: orangnya langsung ikut, dan tidak ada email yang dikirim. Hanya orang di organisasinya yang bisa diundang. */
export function inviteLocal(user: User, target: DemoStore, by: string, personId: string): string | undefined {
  const org = orgOf(getOrgs(user), target.get().id), person = org.people.find((x) => x.id === personId);
  if (!person) return `Orang ini belum ada di ${org.name}.`;
  join(target, person);
  target.change((p) => log(p, by, `mengundang ${person.name}`));
}

/** Membuka project untuk seluruh organisasi, atau membatasinya ke yang diundang. Yang sudah ikut tidak dikeluarkan. */
export function setOpenLocal(user: User, target: DemoStore, by: string, open: boolean) {
  const { id } = target.get(), org = orgOf(getOrgs(user), id);
  changeOrg(user, org.id, (o) => ({ open: [...(o.open ?? []).filter((x) => x !== id), ...(open ? [id] : [])] }));
  if (open) for (const person of org.people) join(target, person);
  target.change((p) => log(p, by, open ? `membuka project untuk semua orang di ${org.name}` : "membatasi project untuk yang diundang"));
}

export function removeLocal(user: User, id: string) {
  write(user, read(user).filter((x) => x !== id));
  changeOrgs(user, (orgs) => orgs.map((o) => ({ ...o, projects: o.projects.filter((x) => x !== id) })));
  stores.delete(keyOf(user, id));
  clearPictures(user, "project", id);
  try { localStorage.removeItem(keyOf(user, id)); } catch { /* tidak tersimpan, jadi tidak ada yang dihapus */ }
}

/** Mengganti nama dan warna pengguna di semua project dan organisasinya. */
export function saveProfile(user: User, values: { name: string; color: string }) {
  writeProfile(user.id, values);
  const edit = <T extends { id: string }>(x: T): T => (x.id === user.id ? { ...x, ...values } : x);
  for (const id of read(user)) openLocal(user, id)?.change((p) => ({ ...p, members: p.members.map(edit) }));
  changeOrgs(user, (orgs) => orgs.map((o) => ({ ...o, people: o.people.map(edit) })));
}
/** Keluar dari organisasi berarti keluar juga dari semua project di dalamnya. Mengembalikan pesan kalau gagal. */
export function removePerson(user: User, orgId: string, personId: string): string | undefined {
  const org = getOrgs(user).find((o) => o.id === orgId);
  const inside = (org?.projects ?? []).flatMap((id) => openLocal(user, id) ?? []).filter((s) => s.get().members.some((m) => m.id === personId));
  const leads = inside.find((s) => s.get().members.find((m) => m.id === personId)?.role === "Ketua");
  if (leads) return `Orang ini masih menjadi Ketua di ${leads.get().name}. Serahkan perannya dulu.`;
  for (const s of inside) s.change((p) => dropMember(p, personId));
  changeOrg(user, orgId, (o) => ({ people: o.people.filter((x) => x.id !== personId) }));
}

/** Memasukkan orang ke satu project, atau mengeluarkannya. */
export function setInProject(user: User, orgId: string, projectId: string, by: string, person: Pick<Member, "id" | "name" | "color">, inside: boolean) {
  const target = openLocal(user, projectId);
  if (!target) return;
  if (inside) join(target, person); else target.change((p) => dropMember(p, person.id));
  target.change((p) => log(p, by, `${inside ? "mengundang" : "mengeluarkan"} ${person.name}`));
  changeOrg(user, orgId, () => ({})); // halaman organisasi membaca project lewat sini
}

/** Pengguna keluar sendiri. Organisasi dan semua project-nya hilang dari daftarnya. */
export function leaveOrg(user: User, orgId: string): string | undefined {
  const problem = removePerson(user, orgId, user.id);
  if (problem) return problem.replace("Orang ini", "Kamu");
  const orgs = getOrgs(user), gone = read(user).filter((id) => orgOf(orgs, id)?.id === orgId);
  write(user, read(user).filter((id) => !gone.includes(id)));
  for (const id of gone) clearPictures(user, "project", id);
  clearPictures(user, "org", orgId);
  changeOrgs(user, (all) => all.filter((o) => o.id !== orgId));
}

/** Salinan untuk memulai ulang: dokumen resmi, catatan, dan tugas ikut, sedangkan tanggal, kemajuan, dan obrolan tidak. */
export function copyLocal(user: User, projectId: string): string | undefined {
  const from = openLocal(user, projectId)?.get();
  if (!from) return;
  const id = uid(), org = orgOf(getOrgs(user), projectId), name = `Salinan ${from.name}`.slice(0, 60);
  const base = createProject({ id, name, goal: from.goal, icon: from.icon }, memberOf(user));
  store(user, id, () => ({
    ...base, key: from.key, lastNo: from.lastNo, agents: from.agents, context: from.context, rules: from.rules, channels: from.channels,
    members: [base.members[0], ...from.members.filter((m) => m.id !== user.id).map((m) => ({ ...m, role: "Anggota" as const }))],
    outputs: from.outputs.map((o) => ({ ...o, units: o.units.filter((u) => u.official).map((u) => ({ ...u, draft: null, history: [] })) })),
    tasks: from.tasks.map((t) => ({ ...t, status: "todo" as const, doneAt: undefined, start: "", due: "", sprintId: "", blocked: "", comments: [], outputId: undefined, unitId: undefined, checklist: t.checklist.map((c) => ({ ...c, done: false })) })),
  })).save();
  write(user, [id, ...read(user)]);
  copyPictures(user, "project", projectId, id);
  changeOrg(user, org.id, (o) => ({ projects: [id, ...o.projects], open: o.open?.includes(projectId) ? [id, ...o.open] : o.open, hues: { ...o.hues, ...(o.hues?.[projectId] ? { [id]: o.hues[projectId] } : {}) } }));
  return id;
}

export const summarize = (p: Project): ProjectSummary => {
  const tasks = p.tasks.filter((t) => t.type !== "epic");
  return { id: p.id, name: p.name, goal: p.goal, icon: p.icon, updated: p.activity[0]?.at ?? Date.now(), members: p.members, tasks: tasks.length, done: tasks.filter((t) => t.status === "selesai").length, review: tasks.filter((t) => t.status === "review").length };
};
export const localProjects = (user: User): Project[] => read(user).flatMap((id) => openLocal(user, id)?.get() ?? []);
export const listLocal = (user: User): ProjectSummary[] => read(user).flatMap((id) => { const s = openLocal(user, id); return s ? [summarize(s.get())] : []; });
