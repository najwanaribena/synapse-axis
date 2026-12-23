import type { User } from "./api";

/** Nama dan warna yang diubah di Pengaturan. Disimpan di browser sampai API punya alamat untuk mengubah profil. */
export interface Profile { name?: string; color?: string }
const keyOf = (id: string) => `synapse-profile:${id}`;
export const readProfile = (id: string): Profile => { try { return JSON.parse(localStorage.getItem(keyOf(id)) ?? "{}"); } catch { return {}; } };
export const writeProfile = (id: string, profile: Profile) => { try { localStorage.setItem(keyOf(id), JSON.stringify(profile)); } catch { /* berlaku sampai halaman ditutup */ } };
export const withProfile = (user: User | null) => user && { ...user, name: readProfile(user.id).name ?? user.name };
