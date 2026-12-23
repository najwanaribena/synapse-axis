export class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method: options.method ?? (options.body ? "POST" : "GET"), headers: { "content-type": "application/json" }, body: options.body ? JSON.stringify(options.body) : undefined });
  } catch { throw new ApiError("Server tidak bisa dihubungi. Cek koneksimu, atau coba demo tanpa akun.", 0); }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new ApiError(data?.error ?? "Server sedang tidak tersedia. Kamu tetap bisa mencoba demo tanpa akun.", response.status);
  return data as T;
}

export interface User { id: string; name: string; email: string }
export interface ProjectSummary { id: string; name: string; goal: string; icon: string; updated: number; members: { id: string; name: string; color: string }[]; tasks: number; done: number; review: number }
