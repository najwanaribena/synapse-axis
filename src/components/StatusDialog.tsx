import { useState } from "react";
import { toast } from "sonner";
import { api, errorText } from "@/lib/api";
import { usePresence } from "@/state/presence";
import { useWorkspace } from "@/state/workspace";
import { FormDialog } from "./FormDialog";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

/** Lamanya status bertahan. `keep` berarti waktu status yang sekarang tidak diubah. */
const times = {
  "30": "30 menit lagi",
  "60": "1 jam lagi",
  "240": "4 jam lagi",
  hari: "Akhir hari ini",
  tetap: "Sampai kuhapus",
};
type Time = keyof typeof times | "keep";
const presets: [emoji: string, text: string, time: Time][] = [
  ["📅", "Lagi rapat", "60"],
  ["🍜", "Lagi makan", "60"],
  ["☕", "Istirahat sebentar", "30"],
  ["🎧", "Lagi fokus", "240"],
  ["🚗", "Di jalan", "60"],
  ["🤒", "Sakit", "hari"],
  ["🏖️", "Cuti", "tetap"],
  ["🚪", "Tidak di tempat", "tetap"],
];
const untilOf = (time: string) => {
  if (time === "tetap") return 0;
  if (time === "hari") return new Date().setHours(23, 59, 59, 0);
  return Date.now() + Number(time) * 60_000;
};
const clock = (at: number) =>
  new Date(at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

async function save(path: string, options: Parameters<typeof api>[1], done: string) {
  try {
    await api(path, options);
    toast.success(done);
    return true;
  } catch (e) {
    toast.error(errorText(e));
    return false;
  }
}

/** Status singkat yang dilihat semua rekan tim di samping namanya. */
export function StatusDialog({ onClose }: { onClose: () => void }) {
  const { me } = useWorkspace(),
    now = usePresence()(me.id).status;
  const [emoji, setEmoji] = useState(now?.emoji ?? "💬"),
    [text, setText] = useState(now?.text ?? ""),
    [time, setTime] = useState<Time>(now ? "keep" : "60");
  const [kept] = useState(now?.until ?? 0);
  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Atur status"
      description="Terlihat di samping namamu di semua project yang kamu ikuti."
      submitLabel="Simpan"
      onSubmit={() =>
        save(
          "/me/status",
          {
            method: "PATCH",
            body: { emoji, text: text.trim(), until: time === "keep" ? kept : untilOf(time) },
          },
          "Status disimpan",
        )
      }
      danger={
        now
          ? { label: "Hapus status", run: () => save("/me/status", { method: "DELETE" }, "Status dihapus") }
          : undefined
      }
      fields={[
        {
          name: "text",
          label: "Lagi apa?",
          validate: () => (text.trim() ? undefined : "Pilih salah satu, atau tulis sendiri."),
          render: (p) => (
            <div>
              <div className="relative">
                <span aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-base">
                  {emoji}
                </span>
                <Input
                  {...p}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    if (!e.target.value) setEmoji("💬");
                  }}
                  maxLength={40}
                  autoComplete="off"
                  placeholder="Tulis statusmu"
                  className="pl-10"
                />
              </div>
              <div role="group" aria-label="Pilihan status" className="mt-3 grid grid-cols-2 gap-1.5">
                {presets.map(([e, t, d]) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={emoji === e && text === t}
                    onClick={() => {
                      setEmoji(e);
                      setText(t);
                      setTime(d);
                    }}
                    className="flex min-h-10 items-center gap-2.5 rounded-xl border px-3 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-accent"
                  >
                    <span aria-hidden className="text-base">
                      {e}
                    </span>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          ),
        },
        {
          name: "until",
          label: "Hapus otomatis",
          render: ({ id, name }) => (
            <Select name={name} value={time} onValueChange={(v) => setTime(v as Time)}>
              <SelectTrigger id={id} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {now && (
                  <SelectItem value="keep">
                    {kept ? `Tetap jam ${clock(kept)}` : "Tetap sampai kuhapus"}
                  </SelectItem>
                )}
                {Object.entries(times).map(([k, label]) => (
                  <SelectItem key={k} value={k}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ),
        },
      ]}
    />
  );
}
