import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { AuthLayout, press } from "@/components/auth/AuthLayout";
import { FormSkeleton } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

/** Link undangan organisasi. */
export function JoinPage({ code }: { code: string }) {
  const { user, loading } = useSession(),
    [, navigate] = useLocation();
  const [info, setInfo] = useState<{ name: string; people: number; owner: string } | null>(null),
    [error, setError] = useState(""),
    [joining, setJoining] = useState(false);
  useEffect(() => {
    api<NonNullable<typeof info>>(`/join/${code}`).then(setInfo, (e: Error) => setError(e.message));
  }, [code]);
  const join = () => {
    setJoining(true);
    return api<{ id: string }>(`/join/${code}`, { method: "POST" }).then(
      ({ id }) => navigate(`/app/${id}`),
      (e: Error) => setError(e.message),
    );
  };
  const next = encodeURIComponent(`/join/${code}`);
  if (error)
    return (
      <AuthLayout
        title="Undangan tidak bisa dibuka"
        text={<span role="alert">{error}</span>}
        say="Yah, link-nya bermasalah"
      >
        <Button asChild className={`${press} press-white`}>
          <Link href="/">Kembali ke beranda</Link>
        </Button>
      </AuthLayout>
    );
  if (!info || loading)
    return (
      <AuthLayout title="Membuka undangan" say="Sebentar, ya">
        <FormSkeleton label="Membuka undangan" />
      </AuthLayout>
    );
  return (
    <AuthLayout
      scene="daftar"
      title={`Bergabung ke ${info.name}`}
      text={`Kamu diundang ke organisasi milik ${info.owner}. Sudah ada ${info.people} orang di dalamnya.`}
      say="Hore, ada teman baru!"
      mood="glad"
    >
      {user ? (
        <Button className={`${press} press-blue`} busy={joining} onClick={() => void join()}>
          Bergabung sebagai {user.name}
        </Button>
      ) : (
        <div className="flex flex-col gap-4">
          <Button asChild className={`${press} press-blue`}>
            <Link href={`/signup?next=${next}`}>Buat akun lalu bergabung</Link>
          </Button>
          <Button asChild className={`${press} press-white`}>
            <Link href={`/login?next=${next}`}>Sudah punya akun, masuk</Link>
          </Button>
        </div>
      )}
    </AuthLayout>
  );
}
