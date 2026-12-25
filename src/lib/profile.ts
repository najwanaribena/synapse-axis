import { pictureRequest } from "@/state/home";
import { api, type User } from "./api";

/** Nama, warna, dan foto melekat di akun, jadi sama di semua perangkat dan terlihat oleh anggota lain. */
export const updateProfile = (values: { name: string; color: string }) =>
  api<{ user: User }>("/me", { method: "PATCH", body: values }).then((r) => r.user);
/** `picture` adalah data URL dari pengatur gambar. String kosong berarti foto dihapus. */
export const updatePhoto = async (picture: string) =>
  (await api<{ user: User }>("/me/photo", await pictureRequest(picture))).user;
