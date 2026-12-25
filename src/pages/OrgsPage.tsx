import { Settings } from "lucide-react";
import { Link, Redirect } from "wouter";
import { Logo } from "@/components/Logo";
import { OrgHome } from "@/components/org/OrgHome";
import { OrgList } from "@/components/org/OrgList";
import { ProjectCardsSkeleton } from "@/components/Skeletons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";
import { useAppLook } from "@/lib/theme";
import { reloadHome, useHome } from "@/state/home";

/** Pintu masuk aplikasi: daftar organisasi, lalu project di dalam organisasi yang dipilih. */
export function OrgsPage({ id, tab }: { id?: string; tab?: string }) {
  useAppLook();
  const { user, loading, askLogout } = useSession(),
    { home, error } = useHome(user?.id);
  if (!loading && !user)
    return (
      <Redirect
        to={`/login?next=${encodeURIComponent(`/app${id ? `/${id}` : ""}${tab ? `/${tab}` : ""}`)}`}
      />
    );
  return (
    <div className="mx-auto max-w-6xl px-5 pb-20">
      <header className="flex items-center gap-1 py-4">
        <Link
          href="/"
          className="mr-auto rounded outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Logo />
        </Link>
        <ThemeToggle />
        <Button asChild variant="ghost" size="icon">
          <Link href="/settings/profil" aria-label="Pengaturan akun">
            <Settings />
          </Link>
        </Button>
        <Button variant="ghost" onClick={() => askLogout()}>
          Keluar
        </Button>
      </header>
      <main className="pt-6">
        {user && home ? (
          id ? (
            <OrgHome key={id} user={user} home={home} id={id} tab={tab} />
          ) : (
            <OrgList user={user} home={home} />
          )
        ) : error ? (
          <div role="alert" className="tile p-6">
            <h1 className="text-lg font-semibold">Belum bisa dibuka</h1>
            <p className="mt-1 mb-4 text-muted-foreground">{error}</p>
            <Button variant="outline" onClick={() => void reloadHome()}>
              Coba lagi
            </Button>
          </div>
        ) : (
          <ProjectCardsSkeleton />
        )}
      </main>
    </div>
  );
}
