import { type ReactNode } from "react";
import { type FormField, Fields, useFields } from "../FormDialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";

/** Satu bagian pengaturan dengan judul dan penjelasan singkat. */
export function Panel({ id, title, note, children }: { id?: string; title: string; note?: ReactNode; children: ReactNode }) {
  return <section id={id} aria-label={title} className="tile scroll-mt-4 p-5 sm:p-6"><h2 className="text-lg font-semibold">{title}</h2>{note && <p className="mt-0.5 text-[0.9375rem] text-pretty text-muted-foreground">{note}</p>}<div className="mt-5">{children}</div></section>;
}

/** Formulir yang sama dengan dialog, tetapi menetap di halaman. */
export function PanelForm({ fields, onSubmit, locked }: { fields: FormField[]; onSubmit: (values: Record<string, string>) => Promise<boolean> | boolean; locked?: boolean }) {
  const { errors, busy, submit } = useFields(fields, onSubmit);
  return <form noValidate onSubmit={submit}><fieldset disabled={locked} className="grid min-w-0 gap-5"><Fields fields={fields} errors={errors} />{!locked && <Button type="submit" busy={busy} className="w-fit">Simpan</Button>}</fieldset></form>;
}

const icons = ["🏆", "🎤", "🌐", "📄", "🎨", "🎬", "📚", "🚀", "💡", "🎓", "🤝", "🌱", "🤖", "🎵", "⚽", "🧪", "📷", "🏢", "☕", "❤️"];
/** Nama, keterangan, dan ikon: sama untuk project dan organisasi. */
export function identityFields(kind: "project" | "organisasi", v: { name: string; about: string; icon: string }): FormField[] {
  const choices = icons.includes(v.icon) ? icons : [v.icon, ...icons.slice(1)];
  return [
    { name: "name", label: "Nama", validate: (x) => (x.length < 3 ? `Beri nama ${kind}, minimal 3 huruf.` : undefined), render: (p) => <Input {...p} defaultValue={v.name} maxLength={60} autoComplete="off" /> },
    { name: "about", label: kind === "project" ? "Tujuan" : "Keterangan", render: (p) => <Textarea {...p} defaultValue={v.about} rows={2} maxLength={200} placeholder={kind === "project" ? "Apa yang mau dicapai?" : "Organisasi ini mengurus apa?"} /> },
    { name: "icon", label: "Ikon", render: ({ id, name }) => <div id={id} role="radiogroup" aria-label="Ikon" className="flex flex-wrap gap-1.5">{choices.map((icon) => <label key={icon} className="grid size-10 cursor-pointer place-items-center rounded-xl border text-xl hover:bg-accent has-checked:border-primary has-checked:bg-accent has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"><input type="radio" name={name} value={icon} defaultChecked={icon === v.icon} aria-label={icon} className="sr-only" />{icon}</label>)}</div> },
  ];
}
