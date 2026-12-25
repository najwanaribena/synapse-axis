import { PhotoInput } from "./PictureField";
import { memberColors, type NoticeKind } from "@/shared";
import { Monitor, Moon, Sun } from "lucide-react";
import { toast } from "sonner";
import { Link } from "wouter";
import { errorText, type User } from "@/lib/api";
import { updatePhoto, updateProfile } from "@/lib/profile";
import { useSession } from "@/lib/session";
import { setTheme, type ThemeChoice, useThemeChoice } from "@/lib/theme";
import { reloadHome } from "@/state/home";
import { usePrefs } from "@/state/prefs";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Panel, PanelForm } from "./parts";

export function Profile({ user }: { user: User }) {
  const { setUser, askLogout } = useSession();
  const { color, photo } = user;
  const save = async (v: Record<string, string>) => {
    let latest = user;
    try {
      if (v.photo !== photo) latest = await updatePhoto(v.photo);
      latest = await updateProfile({ name: v.name, color: v.color });
      toast.success("Profil disimpan");
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    } finally {
      // Foto bisa sudah tersimpan walau namanya gagal, jadi yang tampil selalu mengikuti jawaban terakhir.
      if (latest !== user) {
        setUser(latest);
        void reloadHome();
      }
    }
  };
  return (
    <div className="space-y-4">
      <Panel title="Profil" note="Foto, nama, dan warna ini dilihat anggota lain di semua project.">
        <PanelForm
          onSubmit={save}
          fields={[
            {
              name: "photo",
              label: "Foto profil",
              render: ({ name }) => (
                <PhotoInput
                  key={photo}
                  name={name}
                  start={photo}
                  fallback={
                    <span
                      className="grid size-full place-items-center font-medium text-white"
                      style={{ background: color }}
                    >
                      {user.name[0]?.toUpperCase()}
                    </span>
                  }
                />
              ),
            },
            {
              name: "name",
              label: "Nama",
              validate: (v) => (v.length < 2 ? "Tulis namamu, minimal 2 huruf." : undefined),
              render: (p) => <Input {...p} defaultValue={user.name} maxLength={40} autoComplete="name" />,
            },
            {
              name: "email",
              label: "Email",
              render: (p) => <Input {...p} value={user.email} readOnly className="text-muted-foreground" />,
            },
            {
              name: "color",
              label: "Warna",
              render: ({ id, name }) => (
                <div id={id} role="radiogroup" aria-label="Warna" className="flex flex-wrap gap-2">
                  {memberColors.map((c, i) => (
                    <label
                      key={c}
                      className="grid size-10 cursor-pointer place-items-center rounded-full ring-offset-2 ring-offset-card has-checked:ring-2 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                    >
                      <input
                        type="radio"
                        name={name}
                        value={c}
                        defaultChecked={c === color}
                        aria-label={`Warna ${i + 1}`}
                        className="sr-only"
                      />
                      <span
                        aria-hidden
                        className="grid size-9 place-items-center rounded-full font-medium text-white"
                        style={{ background: c }}
                      >
                        {user.name[0]?.toUpperCase()}
                      </span>
                    </label>
                  ))}
                </div>
              ),
            },
          ]}
        />
      </Panel>
      <Panel title="Akun">
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/forgot">Ganti kata sandi</Link>
          </Button>
          <Button variant="outline" onClick={() => askLogout()}>
            Keluar dari akun
          </Button>
        </div>
      </Panel>
    </div>
  );
}

const themes: [ThemeChoice, string, typeof Sun][] = [
  ["system", "Ikuti perangkat", Monitor],
  ["light", "Terang", Sun],
  ["dark", "Gelap", Moon],
];
const kinds: [NoticeKind, string, string][] = [
  ["tugas", "Tugas", "Saat kamu diberi tugas atau ada tugas yang tertahan"],
  ["komentar", "Komentar", "Saat tugasmu dikomentari"],
  ["draf", "Draf agent", "Saat ada draf baru atau drafmu diputuskan"],
  ["obrolan", "Obrolan dan room", "Saat kamu disebut, dibalas, atau ada yang masuk ke room kosong"],
  ["sprint", "Sprint", "Saat sprint dimulai atau selesai"],
];

export function Appearance() {
  const theme = useThemeChoice();
  return (
    <Panel title="Tampilan" note="Berlaku di browser ini.">
      <div role="radiogroup" aria-label="Tema" className="grid gap-2 sm:grid-cols-3">
        {themes.map(([id, label, Icon]) => (
          <label
            key={id}
            className="flex cursor-pointer items-center gap-3 rounded-2xl border p-4 text-[0.9375rem] font-medium hover:bg-muted has-checked:border-primary has-checked:bg-accent has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name="tema"
              className="sr-only"
              checked={theme === id}
              onChange={() => setTheme(id)}
            />
            <Icon aria-hidden className="size-5" />
            {label}
          </label>
        ))}
      </div>
    </Panel>
  );
}

export function NoticeSettings() {
  const { muted, save } = usePrefs();
  return (
    <Panel title="Pemberitahuan" note="Pilih kabar yang muncul di lonceng.">
      <ul className="divide-y">
        {kinds.map(([id, label, text]) => (
          <li key={id}>
            <label className="flex cursor-pointer items-center gap-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{label}</span>
                <span className="block text-sm text-muted-foreground">{text}</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={!muted.includes(id)}
                onChange={(e) =>
                  save({ muted: e.target.checked ? muted.filter((k) => k !== id) : [...muted, id] })
                }
                className="switch"
              />
            </label>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
