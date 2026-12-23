import { type Hue, memberColors, uid } from "@/shared";
import { useSyncExternalStore } from "react";
import type { User } from "@/lib/api";
import { readProfile } from "@/lib/profile";

/** Organisasi mengumpulkan project dan orangnya. Baru ada di data contoh; API belum mengenalnya. */
export interface OrgPerson { id: string; name: string; color: string; role: "Pemilik" | "Admin" | "Anggota"; /** Jabatan, misalnya Bendahara. */ title?: string }
export const patterns = ["titik", "garis", "lingkaran", "kotak", "polos"] as const;
export const mascots = ["umum", "penulis", "desainer", "reviewer"] as const;
/** Bagian di halaman organisasi yang bisa disembunyikan. */
export const blocks = ["pengumuman", "grafik", "tenggat", "tautan", "kegiatan"] as const;
export type Block = (typeof blocks)[number];
export interface OrgLook { hue: Hue; pattern: (typeof patterns)[number]; mascot: (typeof mascots)[number] | "" }
const plainLook: OrgLook = { hue: "biru", pattern: "titik", mascot: "umum" };
export const lookOf = (org: Org) => ({ ...plainLook, ...org.look });

export interface Org {
  look?: OrgLook; hidden?: Block[];
  news?: { id: string; text: string; by: string; at: number }[]; links?: { id: string; name: string; url: string }[];
  /** Hanya Pemilik dan Admin yang boleh membuat project. */ closed?: boolean; /** Anggota biasa juga boleh mengundang orang. */ anyInvite?: boolean; /** Project baru terbuka untuk semua orang. */ openFirst?: boolean;
  archived?: string[]; hues?: Record<string, Hue>;
  id: string; name: string; about: string; icon: string; people: OrgPerson[]; projects: string[]; /** Project yang bisa dibuka semua orang di organisasi ini. */ open?: string[] }

const keyOf = (user: User) => `synapse-org:${user.id}`;
const cache = new Map<string, Org[]>(), listeners = new Set<() => void>();
const meIn = (user: User, role: OrgPerson["role"]): OrgPerson => ({ id: user.id, name: user.name, color: readProfile(user.id).color ?? memberColors[0], role });
const person = (id: string, name: string, color: number, role: OrgPerson["role"] = "Anggota"): OrgPerson => ({ id, name, color: memberColors[color], role });

const samples = (user: User): Org[] => [
  { id: "himpunan", name: "Himpunan Informatika", about: "Pengurus himpunan mahasiswa periode 2027", icon: "💡", projects: ["hackathon", "website"], look: { hue: "biru", pattern: "titik", mascot: "umum" }, hues: { website: "hijau" },
    news: [{ id: "n1", text: "Rapat pengurus Jumat pukul 19.00 di ruang himpunan. Tiap tim menyiapkan kabar singkat.", by: "budi", at: Date.now() - 3 * 3_600_000 }],
    links: [{ id: "l1", name: "Kalender kampus", url: "https://example.com/kalender" }, { id: "l2", name: "Aturan peminjaman ruang", url: "https://example.com/ruang" }],
    people: [{ ...meIn(user, "Pemilik"), title: "Ketua himpunan" }, { ...person("budi", "Budi", 1, "Admin"), title: "Bendahara" }, { ...person("sari", "Sari", 2), title: "Publikasi" }, person("dimas", "Dimas", 3), person("bagas", "Bagas", 3), person("nadia", "Nadia", 7)] },
  { id: "karier", name: "Pusat Karier", about: "Acara dan info karier untuk mahasiswa", icon: "🎓", projects: ["seminar"], open: ["seminar"], look: { hue: "ungu", pattern: "lingkaran", mascot: "desainer" }, hues: { seminar: "ungu" },
    people: [person("maya", "Maya", 4, "Pemilik"), meIn(user, "Anggota"), person("tegar", "Tegar", 6)] },
];

export function getOrgs(user: User): Org[] {
  if (!cache.has(user.id)) {
    let saved: Org[] | null = null;
    try { saved = JSON.parse(localStorage.getItem(keyOf(user)) ?? "null"); } catch { /* pakai contoh */ }
    cache.set(user.id, saved ?? samples(user));
  }
  return cache.get(user.id)!;
}
export function changeOrgs(user: User, edit: (orgs: Org[]) => Org[]) {
  const next = edit(getOrgs(user));
  cache.set(user.id, next);
  try { localStorage.setItem(keyOf(user), JSON.stringify(next)); } catch { /* berlaku sampai halaman ditutup */ }
  for (const l of listeners) l();
}
export const changeOrg = (user: User, id: string, change: (org: Org) => Partial<Org>) => changeOrgs(user, (orgs) => orgs.map((o) => (o.id === id ? { ...o, ...change(o) } : o)));
export const useOrgs = (user: User) => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => getOrgs(user));

/** Pemilik dan Admin mengatur organisasi serta mengundang orang. */
export const roleIn = (org: Org, id: string) => org.people.find((p) => p.id === id)?.role;
export const manages = (org: Org, id: string) => roleIn(org, id) === "Pemilik" || roleIn(org, id) === "Admin";

export const canInvite = (org: Org, id: string) => manages(org, id) || (!!org.anyInvite && !!roleIn(org, id));
export const canCreate = (org: Org, id: string) => !org.closed || manages(org, id);

/** Contoh undangan yang menunggu jawaban pengguna. Hilang setelah dijawab. */
export const invitation = { by: "Raka", org: { id: "robotika", name: "Komunitas Robotika", about: "Belajar dan ikut lomba robot bersama", icon: "🤖", projects: [], look: { hue: "hijau", pattern: "garis", mascot: "reviewer" }, people: [person("raka", "Raka", 5, "Pemilik"), person("intan", "Intan", 4), person("fajar", "Fajar", 6)] } satisfies Org };
const answerKey = (user: User) => `synapse-invite:${user.id}`, answered = new Set<string>();
export const hasInvitation = (user: User) => { try { return !answered.has(user.id) && !localStorage.getItem(answerKey(user)); } catch { return !answered.has(user.id); } };
export function answerInvitation(user: User, accept: boolean) {
  answered.add(user.id);
  try { localStorage.setItem(answerKey(user), accept ? "ya" : "tidak"); } catch { /* berlaku sampai halaman ditutup */ }
  changeOrgs(user, (orgs) => (accept ? [...orgs, { ...invitation.org, people: [...invitation.org.people, meIn(user, "Anggota")] }] : [...orgs]));
}

/** Organisasi dan project yang disematkan. Hanya berlaku untuk pengguna itu sendiri. */
const pinKey = (user: User) => `synapse-pin:${user.id}`, pins = new Map<string, string[]>();
const readPins = (user: User) => { if (!pins.has(user.id)) { let saved: string[] = []; try { saved = JSON.parse(localStorage.getItem(pinKey(user)) ?? "[]"); } catch { /* belum ada yang disematkan */ } pins.set(user.id, saved); } return pins.get(user.id)!; };
export const usePins = (user: User) => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => readPins(user));
export function togglePin(user: User, id: string) {
  const now = readPins(user), next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  pins.set(user.id, next);
  try { localStorage.setItem(pinKey(user), JSON.stringify(next)); } catch { /* berlaku sampai halaman ditutup */ }
  for (const l of listeners) l();
}

/** Project yang belum tercatat di mana pun dianggap milik organisasi pertama. */
export const orgOf = (orgs: Org[], projectId: string) => orgs.find((o) => o.projects.includes(projectId)) ?? orgs[0];
export function addOrg(user: User, values: Pick<Org, "name" | "about" | "icon">): Org {
  const org: Org = { id: uid(), ...values, people: [meIn(user, "Pemilik")], projects: [] };
  changeOrgs(user, (orgs) => [...orgs, org]);
  return org;
}
