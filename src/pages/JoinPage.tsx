import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Logo } from "@/components/Logo";
import { FormSkeleton } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

export function JoinPage({ code }: { code: string }) {
  const { user, loading } = useSession();
  const [, navigate] = useLocation();
  const [info, setInfo] = useState<{ name: string; icon: string; members: number; leader: string } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<NonNullable<typeof info>>(`/join/${code}`).then(setInfo, (e: Error) => setError(e.message)); }, [code]);
  const [joining, setJoining] = useState(false);
  const join = () => { setJoining(true); return api<{ id: string }>(`/join/${code}`, { body: {} }).then(({ id }) => navigate(`/p/${id}`), (e: Error) => setError(e.message)); };
  const next = encodeURIComponent(`/join/${code}`);
  return (
    <main className="mx-auto max-w-sm px-5 py-[12vh]">
      <Logo className="mb-10" />
      {error ? <><h1 className="text-2xl font-bold tracking-tight">Undangan tidak bisa dibuka</h1><p role="alert" className="mt-2 mb-6 text-muted-foreground">{error}</p><Button asChild variant="outline"><Link href="/">Kembali ke beranda</Link></Button></>
        : !info || loading ? <FormSkeleton label="Membuka undangan" /> : (
          <>
            <h1 className="text-4xl font-medium tracking-[-0.022em] text-balance">Bergabung ke {info.name}</h1>
            <p className="mt-2 mb-6 text-muted-foreground">{info.leader} mengundangmu. Sudah ada {info.members} anggota di project ini.</p>
            {user ? <Button className="h-10 w-full" busy={joining} onClick={() => void join()}>Bergabung sebagai {user.name}</Button> : (
              <div className="flex flex-col gap-2"><Button asChild className="h-10"><Link href={`/signup?next=${next}`}>Buat akun lalu bergabung</Link></Button><Button asChild variant="outline" className="h-10"><Link href={`/login?next=${next}`}>Sudah punya akun, masuk</Link></Button></div>
            )}
          </>
        )}
    </main>
  );
}
