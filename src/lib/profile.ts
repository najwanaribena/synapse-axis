import { api, ApiError, type User } from "./api";

/** Nama, warna, dan foto melekat di akun, jadi sama di semua perangkat dan terlihat oleh anggota lain. */
export const updateProfile = (values: { name: string; color: string }) => api<{ user: User }>("/me", { method: "PATCH", body: values }).then((r) => r.user);

/** `picture` adalah data URL dari pengatur gambar. String kosong berarti foto dihapus. */
export async function updatePhoto(picture: string): Promise<User> {
  if (!picture) return (await api<{ user: User }>("/me/photo", { method: "DELETE" })).user;
  return (await api<{ user: User }>("/me/photo", { method: "PUT", file: await (await fetch(picture)).blob() })).user;
}
export const errorText = (error: unknown) => (error instanceof ApiError ? error.message : "Ada yang bermasalah. Coba lagi sebentar lagi.");
