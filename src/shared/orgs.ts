import { z } from "zod";
import { CommandError, uid } from "./apply";
import { type Hue, hues, type NoticeKind, type Project } from "./types";

/** Organisasi mengumpulkan project dan orangnya. Orang masuk ke organisasi dulu, baru bisa diajak ke project di dalamnya. */
export const orgRoles = ["Pemilik", "Admin", "Anggota"] as const;
export type OrgRole = (typeof orgRoles)[number];
export interface OrgPerson {
  id: string;
  name: string;
  color: string;
  photo?: string;
  role: OrgRole;
  /** Jabatan, misalnya Bendahara. */ title?: string;
}
export const patterns = ["titik", "garis", "lingkaran", "kotak", "polos"] as const;
export const mascots = ["umum", "penulis", "desainer", "reviewer"] as const;
/** Bagian di halaman organisasi yang bisa disembunyikan. */
export const blocks = ["pengumuman", "grafik", "tenggat", "tautan", "kegiatan"] as const;
export type Block = (typeof blocks)[number];
export interface OrgLook {
  hue: Hue;
  pattern: (typeof patterns)[number];
  mascot: (typeof mascots)[number] | "";
}

/** Yang ditulis pengelola. Orang dan undangannya disimpan terpisah. */
export interface OrgInfo {
  name: string;
  about: string;
  icon: string;
  /** Alamat logo dan sampul yang diunggah. */ picture?: string;
  cover?: string;
  look?: OrgLook;
  hidden?: Block[];
  news?: { id: string; text: string; by: string; at: number }[];
  links?: { id: string; name: string; url: string }[];
  /** Anggota biasa juga boleh membuat project. */ anyCreate?: boolean;
  /** Anggota biasa juga boleh mengundang orang. */ anyInvite?: boolean;
  /** Project baru terbuka untuk semua orang. */ openFirst?: boolean;
}
export interface Org extends OrgInfo {
  id: string;
  people: OrgPerson[];
  /** Hanya dikirim ke orang yang boleh mengundang. */ link?: string;
  invited?: { id: string; email: string; at: number }[];
}
/** Undangan yang menunggu jawaban pengguna. */
export interface Invitation {
  id: string;
  by: string;
  org: Pick<Org, "id" | "name" | "about" | "icon" | "picture"> & { people: number };
}
/** Isi halaman organisasi. `projects` hanya yang diikuti pengguna, tanpa obrolan dan isi dokumennya. */
export interface Home {
  orgs: Org[];
  projects: Project[];
  invitations: Invitation[];
}
/** Pilihan pribadi yang ikut di semua perangkat: yang disematkan, dan jenis pemberitahuan yang dimatikan. */
export interface Prefs {
  pins?: string[];
  muted?: NoticeKind[];
}

const plainLook: OrgLook = { hue: "biru", pattern: "titik", mascot: "umum" };
export const lookOf = (org: OrgInfo): OrgLook => ({ ...plainLook, ...org.look });
export const roleIn = (org: Org, id: string) => org.people.find((p) => p.id === id)?.role;
/** Pemilik dan Admin mengatur organisasi, membuat project, serta mengundang orang. */
export const manages = (org: Org, id: string) => roleIn(org, id) === "Pemilik" || roleIn(org, id) === "Admin";
export const canInvite = (org: Org, id: string) => manages(org, id) || (!!org.anyInvite && !!roleIn(org, id));
export const canCreate = (org: Org, id: string) => manages(org, id) || (!!org.anyCreate && !!roleIn(org, id));
/** Mengubah orang lain: Pemilik ke semua orang, Admin hanya ke Anggota biasa. */
export const canManage = (org: Org, actor: string, id: string) =>
  roleIn(org, actor) === "Pemilik" || (roleIn(org, actor) === "Admin" && roleIn(org, id) === "Anggota");

const id = z.string().min(1).max(64),
  text = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max);
export const orgInfoSchema = z.object({
  name: text(3, 60, "Nama organisasi minimal 3 huruf."),
  about: z.string().trim().max(200),
  icon: z.string().max(16),
});
export const orgCommandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("org.update"), ...orgInfoSchema.shape }),
  z.object({
    type: z.literal("org.look"),
    look: z.object({ hue: z.enum(hues), pattern: z.enum(patterns), mascot: z.enum([...mascots, ""]) }),
  }),
  z.object({ type: z.literal("org.block"), block: z.enum(blocks), shown: z.boolean() }),
  z.object({
    type: z.literal("org.rights"),
    anyCreate: z.boolean().optional(),
    anyInvite: z.boolean().optional(),
    openFirst: z.boolean().optional(),
  }),
  z.object({ type: z.literal("news.add"), text: text(5, 300, "Tulis pengumumannya, minimal 5 huruf.") }),
  z.object({ type: z.literal("news.delete"), newsId: id }),
  z.object({
    type: z.literal("link.add"),
    name: text(1, 50, "Beri nama tautan ini."),
    url: z.url({ protocol: /^https?$/, error: "Tulis alamat yang benar." }).max(500),
  }),
  z.object({ type: z.literal("link.delete"), linkId: id }),
  z.object({ type: z.literal("person.title"), personId: id, title: z.string().trim().max(40) }),
  z.object({ type: z.literal("person.role"), personId: id, role: z.enum(["Admin", "Anggota"]) }),
  /** Menyerahkan kepemilikan. Pengirimnya menjadi Admin. */
  z.object({ type: z.literal("person.own"), personId: id }),
  /** Mengeluarkan orang, atau keluar sendiri. */
  z.object({ type: z.literal("person.remove"), personId: id }),
]);
export type OrgCommand = z.infer<typeof orgCommandSchema>;

/** Aturan organisasi, sama di browser dan server. Melempar CommandError kalau tidak boleh. */
export function applyOrg(org: Org, actor: string, c: OrgCommand): Org {
  const managersOnly = () => {
    if (!manages(org, actor)) throw new CommandError("Hanya Pemilik dan Admin yang bisa mengubah ini.");
  };
  const ownerOnly = () => {
    if (roleIn(org, actor) !== "Pemilik") throw new CommandError("Hanya Pemilik yang bisa melakukan ini.");
  };
  const person = (personId: string) => {
    const found = org.people.find((p) => p.id === personId);
    if (!found) throw new CommandError("Orang ini sudah tidak ada di organisasi.");
    return found;
  };
  const edit = (personId: string, patch: Partial<OrgPerson>) =>
    org.people.map((p) => (p.id === personId ? { ...p, ...patch } : p));
  switch (c.type) {
    case "org.update":
      managersOnly();
      return { ...org, name: c.name, about: c.about, icon: c.icon };
    case "org.look":
      managersOnly();
      return { ...org, look: c.look };
    case "org.block":
      managersOnly();
      return {
        ...org,
        hidden: [...(org.hidden ?? []).filter((b) => b !== c.block), ...(c.shown ? [] : [c.block])],
      };
    case "org.rights": {
      managersOnly();
      const { type: _, ...rights } = c;
      return { ...org, ...rights };
    }
    case "news.add":
      managersOnly();
      return {
        ...org,
        news: [{ id: uid(), text: c.text, by: actor, at: Date.now() }, ...(org.news ?? [])].slice(0, 20),
      };
    case "news.delete":
      managersOnly();
      return { ...org, news: org.news?.filter((n) => n.id !== c.newsId) };
    case "link.add":
      managersOnly();
      if ((org.links?.length ?? 0) >= 12)
        throw new CommandError("Batasnya 12 tautan. Hapus yang sudah tidak dipakai.");
      return { ...org, links: [...(org.links ?? []), { id: uid(), name: c.name, url: c.url }] };
    case "link.delete":
      managersOnly();
      return { ...org, links: org.links?.filter((l) => l.id !== c.linkId) };
    case "person.title":
      person(c.personId);
      if (c.personId !== actor && !canManage(org, actor, c.personId))
        throw new CommandError("Kamu tidak bisa mengubah jabatan orang ini.");
      return { ...org, people: edit(c.personId, { title: c.title }) };
    case "person.role":
      ownerOnly();
      if (person(c.personId).role === "Pemilik")
        throw new CommandError("Serahkan dulu kepemilikannya ke orang lain.");
      return { ...org, people: edit(c.personId, { role: c.role }) };
    case "person.own":
      ownerOnly();
      if (person(c.personId).id === actor) throw new CommandError("Kamu sudah menjadi Pemilik.");
      return {
        ...org,
        people: org.people.map((p) =>
          p.id === c.personId ? { ...p, role: "Pemilik" } : p.id === actor ? { ...p, role: "Admin" } : p,
        ),
      };
    case "person.remove":
      if (person(c.personId).role === "Pemilik")
        throw new CommandError("Pemilik tidak bisa keluar sebelum menyerahkan organisasinya.");
      if (c.personId !== actor && !canManage(org, actor, c.personId))
        throw new CommandError("Kamu tidak bisa mengeluarkan orang ini.");
      return { ...org, people: org.people.filter((p) => p.id !== c.personId) };
  }
}
