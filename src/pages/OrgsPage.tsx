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

/** Pintu masuk aplikasi: daftar organisasi, lalu project di dalam organisasi yang dipilih. */
export function OrgsPage({ id, tab }: { id?: string; tab?: string }) {
  useAppLook();
  const { user, loading, askLogout } = useSession();
  if (!loading && !user) return <Redirect to="/login?next=/app" />;
  return (
    <div className="mx-auto max-w-6xl px-5 pb-20">
      <header className="flex items-center gap-1 py-4"><Link href="/" className="mr-auto rounded outline-none focus-visible:ring-3 focus-visible:ring-ring/50"><Logo /></Link><ThemeToggle /><Button asChild variant="ghost" size="icon"><Link href="/settings/profil" aria-label="Pengaturan akun"><Settings /></Link></Button><Button variant="ghost" onClick={() => askLogout()}>Keluar</Button></header>
      <main className="pt-6">{!user ? <ProjectCardsSkeleton /> : id ? <OrgHome key={id} user={user} id={id} tab={tab} /> : <OrgList user={user} />}</main>
    </div>
  );
}
