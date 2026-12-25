import { nameOf, type Project, type Rule, type RuleThen, type RuleWhen } from "@/shared";
import { Plus, Trash2 } from "lucide-react";
import { Switch } from "radix-ui";
import { useState } from "react";
import { toast } from "sonner";
import { timeAgo } from "@/lib/dates";
import { useWorkspace } from "@/state/workspace";
import { FormDialog } from "./FormDialog";
import { Face } from "./landing/Face";
import { Empty, Page, ViewTabs } from "./Page";
import { Button } from "./ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Textarea } from "./ui/textarea";

export const agentTabs: [string, string][] = [
  ["agent", "Thread"],
  ["daftar-agent", "Daftar agent"],
  ["otomatis", "Otomatis"],
];

/** Pilihan disimpan sebagai teks "jenis:isi" supaya muat di satu kolom formulir. */
const whens: Record<string, [string, RuleWhen]> = {
  masalah: ["ada masalah baru", { event: "dibuat", type: "bug" }],
  tugas: ["ada tugas baru", { event: "dibuat", type: "semua" }],
  tertahan: ["ada tugas yang tertahan", { event: "tertahan" }],
  review: ["tugas perlu diperiksa", { event: "status", status: "review" }],
  selesai: ["tugas selesai", { event: "status", status: "selesai" }],
};
const whenText = (w: RuleWhen) =>
  Object.values(whens).find(([, x]) => JSON.stringify(x) === JSON.stringify(w))?.[0] ??
  (w.event === "status" ? "status tugas berubah" : "ada tugas baru");
const thenText = (p: Project, t: RuleThen) =>
  t.do === "periksa"
    ? `minta ${nameOf(p, t.agentId)} memeriksanya`
    : t.do === "tugaskan"
      ? `berikan ke ${nameOf(p, t.owner)}`
      : t.do === "prioritas"
        ? t.priority === "tinggi"
          ? "tandai sebagai penting"
          : "ubah prioritasnya"
        : t.do === "sprint"
          ? "masukkan ke sprint yang berjalan"
          : `tulis komentar "${t.text}"`;
const toThen = (choice: string, text: string): RuleThen => {
  const [kind, id] = choice.split(":");
  return kind === "periksa"
    ? { do: "periksa", agentId: id }
    : kind === "tugaskan"
      ? { do: "tugaskan", owner: id }
      : kind === "komentar"
        ? { do: "komentar", text }
        : kind === "sprint"
          ? { do: "sprint" }
          : { do: "prioritas", priority: "tinggi" };
};

function NewRule() {
  const { project, send } = useWorkspace();
  const checker = project.agents.find((a) => a.role === "reviewer") ?? project.agents[0],
    first = `periksa:${checker.id}`;
  const [choice, setChoice] = useState(first);
  const actions: RuleThen[] = [
    { do: "periksa", agentId: checker.id },
    { do: "prioritas", priority: "tinggi" },
    { do: "sprint" },
    ...project.members.map((m): RuleThen => ({ do: "tugaskan", owner: m.id })),
  ];
  const valueOf = (t: RuleThen) =>
    t.do === "periksa" ? `periksa:${t.agentId}` : t.do === "tugaskan" ? `tugaskan:${t.owner}` : t.do;
  const upper = (s: string) => s[0].toUpperCase() + s.slice(1);
  return (
    <FormDialog
      trigger={
        <Button onClick={() => setChoice(first)}>
          <Plus /> Aturan baru
        </Button>
      }
      title="Aturan baru"
      description="Pilih kejadiannya, lalu pilih yang harus dilakukan."
      submitLabel="Aktifkan"
      onSubmit={async (v) => {
        const ok = await send({
          type: "rule.add",
          when: whens[v.when][1],
          then: toThen(v.then, v.text ?? ""),
        });
        if (ok) toast.success("Aturan aktif");
        return ok;
      }}
      fields={[
        {
          name: "when",
          label: "Kalau",
          render: ({ id, name }) => (
            <Select name={name} defaultValue="masalah">
              <SelectTrigger id={id} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(whens).map(([k, [label]]) => (
                  <SelectItem key={k} value={k}>
                    {upper(label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ),
        },
        {
          name: "then",
          label: "Maka",
          render: ({ id, name }) => (
            <Select name={name} value={choice} onValueChange={setChoice}>
              <SelectTrigger id={id} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {actions.map((t) => (
                  <SelectItem key={valueOf(t)} value={valueOf(t)}>
                    {upper(thenText(project, t))}
                  </SelectItem>
                ))}
                <SelectItem value="komentar">Tulis komentar</SelectItem>
              </SelectContent>
            </Select>
          ),
        },
        ...(choice === "komentar"
          ? [
              {
                name: "text",
                label: "Isi komentar",
                validate: (v: string) => (v ? undefined : "Tulis isi komentarnya."),
                render: (p: object) => <Textarea {...p} rows={2} maxLength={500} />,
              },
            ]
          : []),
      ]}
    />
  );
}

function RuleRow({ rule }: { rule: Rule }) {
  const { project, send } = useWorkspace();
  const sentence = `Kalau ${whenText(rule.when)}, ${thenText(project, rule.then)}`;
  return (
    <li className="tile flex items-center gap-4 p-4">
      <Switch.Root
        checked={rule.enabled}
        onCheckedChange={(enabled) => void send({ type: "rule.toggle", ruleId: rule.id, enabled })}
        aria-label={sentence}
        className="relative h-7 w-12 shrink-0 cursor-pointer rounded-full bg-[#c5cbdc] outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=checked]:bg-[#2542f5] dark:bg-[#565a69] dark:data-[state=checked]:bg-[#5b76ff]"
      >
        <Switch.Thumb className="block size-5.5 translate-x-0.75 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-5.75" />
      </Switch.Root>
      <div className={`min-w-0 flex-1 ${rule.enabled ? "" : "text-muted-foreground"}`}>
        <p className="font-medium text-pretty">
          <span className="font-normal text-muted-foreground">Kalau</span> {whenText(rule.when)},{" "}
          <span className="font-normal text-muted-foreground">maka</span> {thenText(project, rule.then)}
        </p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {!rule.enabled
            ? "Sedang dimatikan"
            : rule.count
              ? `Sudah jalan ${rule.count} kali, terakhir ${timeAgo(rule.lastAt ?? 0)}`
              : "Belum pernah jalan"}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Hapus aturan: ${sentence}`}
        onClick={() => void send({ type: "rule.delete", ruleId: rule.id })}
      >
        <Trash2 />
      </Button>
    </li>
  );
}

export function AutomationPage({ onView }: { onView: (id: string) => void }) {
  const { project } = useWorkspace();
  return (
    <Page
      wide
      title="Agent"
      note="Aturan sederhana yang jalan sendiri, tanpa perlu diminta."
      actions={project.rules.length > 0 && <NewRule />}
    >
      <div className="mb-5">
        <ViewTabs label="Bagian halaman Agent" items={agentTabs} value="otomatis" onView={onView} />
      </div>
      {project.rules.length ? (
        <ul className="max-w-3xl space-y-3">
          {project.rules.map((r) => (
            <RuleRow key={r.id} rule={r} />
          ))}
        </ul>
      ) : (
        <Empty
          face={<Face role="reviewer" className="mb-2 size-24" />}
          title="Belum ada aturan"
          text="Misalnya, setiap masalah baru langsung diperiksa agent sebelum dikerjakan tim."
        >
          <NewRule />
        </Empty>
      )}
    </Page>
  );
}
