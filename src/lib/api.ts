import type { Prefs } from "@/shared";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; /** Dikirim apa adanya, untuk gambar. */ file?: Blob } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? (options.body ? "POST" : "GET"),
      headers: { "content-type": options.file ? "application/octet-stream" : "application/json" },
      body: options.file ?? (options.body ? JSON.stringify(options.body) : undefined),
    });
  } catch {
    throw new ApiError("Server tidak bisa dihubungi. Cek koneksimu, lalu coba lagi.", 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new ApiError(
      data?.error ?? "Server sedang tidak tersedia. Coba lagi sebentar lagi.",
      response.status,
    );
  return data as T;
}

export const errorText = (error: unknown) =>
  error instanceof ApiError ? error.message : "Ada yang bermasalah. Coba lagi sebentar lagi.";

/** `photo` adalah alamat gambarnya, atau kosong. */
export interface User {
  id: string;
  name: string;
  email: string;
  color: string;
  photo: string;
  prefs: Prefs;
}
