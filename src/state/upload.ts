import { useState } from "react";
import { toast } from "sonner";
import { api, errorText } from "@/lib/api";
import { FileError, readFile } from "@/lib/files";
import { useWorkspace } from "./workspace";

/** Menyimpan isi berkas ke Catatan, supaya dibaca semua agent. Hasilnya nama berkas yang berhasil. */
export function useUpload() {
  const { project, send } = useWorkspace(),
    [busy, setBusy] = useState(false);
  const upload = async (files: Iterable<File> | null): Promise<string[]> => {
    const added: string[] = [];
    setBusy(true);
    for (const file of files ?? []) {
      const id = toast.loading(`Membaca ${file.name}`);
      try {
        const { text, picture, note } = await readFile(file, (blob, keep) =>
          api(`/projects/${project.id}/read${keep ? "?simpan" : ""}`, { method: "PUT", file: blob }),
        );
        const name = file.name.length > 60 ? `${file.name.slice(0, 50)}…${file.name.slice(-9)}` : file.name;
        if (!(await send({ type: "context.add", name, text, picture }))) {
          toast.dismiss(id);
          continue;
        }
        added.push(name);
        toast.success(`${name} masuk ke Catatan`, { id, description: note });
      } catch (error) {
        toast.error(`${file.name} gagal diunggah`, {
          id,
          description: error instanceof FileError ? error.message : errorText(error),
        });
      }
    }
    setBusy(false);
    return added;
  };
  return { upload, busy };
}
