import { ArrowLeft } from "lucide-react";
import { Link, Redirect, useLocation } from "wouter";
import { Appearance, NoticeSettings, Profile } from "@/components/settings/Personal";
import { groupIcons, Settings, type SettingsGroup } from "@/components/settings/Settings";
import { FormSkeleton } from "@/components/Skeletons";
import { Button } from "@/components/ui/button";
import type { User } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useAppLook } from "@/lib/theme";
import { useTitle } from "@/lib/useTitle";

export const personalGroup = (user: User): SettingsGroup => ({
  title: "Akun",
  items: [
    { id: "profil", label: "Profil", Icon: groupIcons.profile, panel: <Profile user={user} /> },
    { id: "tampilan", label: "Tampilan", Icon: groupIcons.look, panel: <Appearance /> },
    { id: "pemberitahuan", label: "Pemberitahuan", Icon: groupIcons.notices, panel: <NoticeSettings /> },
  ],
});

/** Pengaturan akun yang dibuka dari luar project. */
export function SettingsPage({ tab }: { tab: string }) {
  useAppLook();
  const { user, loading } = useSession(),
    [, navigate] = useLocation();
  useTitle("Pengaturan", user ? personalGroup(user).items.find((i) => i.id === tab)?.label : undefined);
  if (loading) return <FormSkeleton label="Memuat" fields={2} className="mx-auto max-w-xl px-5 pt-32" />;
  if (!user) return <Redirect to="/login?next=/settings" />;
  return (
    <div className="mx-auto max-w-5xl">
      <header className="px-4 pt-4 sm:px-8">
        <Button asChild variant="ghost" className="-ml-2">
          <Link href="/app">
            <ArrowLeft /> Organisasimu
          </Link>
        </Button>
      </header>
      <main>
        <Settings view={tab} groups={[personalGroup(user)]} onView={(id) => navigate(`/settings/${id}`)} />
      </main>
    </div>
  );
}
