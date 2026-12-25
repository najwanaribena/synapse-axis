import { Image as ImageIcon } from "lucide-react";
import { useId, useState } from "react";
import { initials } from "../Emblem";
import { PictureField } from "./PictureField";

const emojis = [
  "📄",
  "🏆",
  "🎤",
  "🌐",
  "🎨",
  "🎬",
  "📚",
  "🚀",
  "💡",
  "🎓",
  "🤝",
  "🌱",
  "🤖",
  "🎵",
  "⚽",
  "🧪",
  "📷",
  "🏢",
  "☕",
  "❤️",
];
export interface Icon {
  icon: string;
  picture: string;
}

/** Project memakai emoji lebih dulu dan organisasi memakai logo lebih dulu, tetapi keduanya boleh memilih yang lain. */
export function IconPicker({
  kind,
  value,
  name = "",
  note,
  onChange,
}: {
  kind: "project" | "organisasi";
  value: Icon;
  name?: string;
  note?: string;
  onChange: (value: Icon) => void;
}) {
  const group = useId(),
    org = kind === "organisasi",
    noun = org ? "logo" : "gambar";
  const [mode, setMode] = useState<"emoji" | "picture">(
    value.picture || (org && !value.icon) ? "picture" : "emoji",
  );
  // Pilihan yang satunya diingat, supaya berpindah-pindah tidak menghapus apa pun sebelum disimpan.
  const [kept, setKept] = useState({ icon: value.icon || emojis[org ? 11 : 0], picture: value.picture });
  const give = (next: typeof mode, all: typeof kept) => {
    setMode(next);
    setKept(all);
    onChange(
      next === "emoji"
        ? { icon: all.icon, picture: "" }
        : { icon: org ? "" : all.icon, picture: all.picture },
    );
  };
  const choices = emojis.includes(kept.icon) ? emojis : [kept.icon, ...emojis.slice(1)];
  const modes = [
    ["emoji", "Emoji"],
    ["picture", org ? "Logo" : "Gambar"],
  ] as const;
  const pill =
    "flex h-8 cursor-pointer items-center rounded-full px-4 text-sm font-medium text-muted-foreground hover:text-foreground has-checked:bg-card has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50 pointer-coarse:h-10";
  return (
    <div>
      <div
        role="radiogroup"
        aria-label={org ? "Jenis logo" : "Jenis ikon"}
        className="mb-3 flex w-fit gap-1 rounded-full bg-muted p-1"
      >
        {(org ? [...modes].reverse() : modes).map(([id, label]) => (
          <label key={id} className={pill}>
            <input
              type="radio"
              name={`${group}-mode`}
              className="sr-only"
              checked={mode === id}
              onChange={() => give(id, kept)}
            />
            {label}
          </label>
        ))}
      </div>
      {mode === "emoji" ? (
        <div role="radiogroup" aria-label="Emoji" className="flex flex-wrap gap-1.5">
          {choices.map((icon) => (
            <label
              key={icon}
              className="grid size-10 cursor-pointer place-items-center rounded-xl border bg-card text-xl hover:bg-accent has-checked:border-primary has-checked:bg-accent has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <input
                type="radio"
                name={`${group}-emoji`}
                checked={icon === kept.icon}
                onChange={() => give("emoji", { ...kept, icon })}
                aria-label={icon}
                className="sr-only"
              />
              {icon}
            </label>
          ))}
        </div>
      ) : (
        <PictureField
          shape="icon"
          noun={noun}
          label={org ? "Logo organisasi" : "Gambar project"}
          value={kept.picture}
          onChange={(picture) => give("picture", { ...kept, picture })}
          fallback={
            org ? (
              name ? (
                <span className="text-xl font-semibold text-ai-ink">{initials(name)}</span>
              ) : (
                <ImageIcon className="size-6 text-muted-foreground" />
              )
            ) : (
              kept.icon
            )
          }
          note={
            kept.picture
              ? note
              : org
                ? "Selama belum ada logo, huruf depan namanya yang tampil."
                : "Selama belum ada gambar, emojinya yang tampil."
          }
        />
      )}
    </div>
  );
}

/** Untuk formulir: hasilnya terkirim sebagai isian `icon` dan `picture`. */
export function IconInput({
  kind,
  start,
  name,
}: {
  kind: "project" | "organisasi";
  start: Icon;
  name: string;
}) {
  const [value, setValue] = useState(start);
  return (
    <>
      <input type="hidden" name="icon" value={value.icon} />
      <input type="hidden" name="picture" value={value.picture} />
      <IconPicker
        kind={kind}
        value={value}
        name={name}
        onChange={setValue}
        note={name && value.picture !== start.picture ? "Tekan Simpan untuk memakainya." : undefined}
      />
    </>
  );
}
