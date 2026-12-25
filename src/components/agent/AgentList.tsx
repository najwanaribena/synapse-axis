import type { AgentRole } from "@/shared";
import { MessageSquarePlus, Plus, Trash2 } from "lucide-react";
import { useWorkspace } from "@/state/workspace";
import { agentTabs } from "../AutomationPage";
import { FormDialog } from "../FormDialog";
import { Face } from "../landing/Face";
import { Page, ViewTabs } from "../Page";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";

const tints: Record<AgentRole, string> = {
  umum: "tint-blue",
  penulis: "tint-green",
  desainer: "tint-pink",
  reviewer: "tint-amber",
};
const roleText: Record<AgentRole, { label: string; does: string }> = {
  umum: { label: "Serbabisa", does: "Bisa membantu apa saja" },
  penulis: { label: "Penulis", does: "Menulis dokumen" },
  desainer: { label: "Desainer slide", does: "Menyusun slides" },
  reviewer: { label: "Pemeriksa", does: "Memeriksa hasil" },
};

/** Siapa saja agent di project ini. Bicaranya tetap lewat thread. */
export function AgentList({ onView }: { onView: (id: string) => void }) {
  const { project, me, send, agent: desk } = useWorkspace();
  return (
    <Page
      wide
      title="Agent"
      note="Synapse bisa mengerjakan semuanya. Tambahkan agent lain kalau tim butuh gaya atau keahlian khusus."
      actions={
        <FormDialog
          trigger={
            <Button variant="outline">
              <Plus /> Agent baru
            </Button>
          }
          title="Agent baru"
          description="Agent baru langsung bisa dipakai seluruh tim dan disebut di obrolan."
          submitLabel="Buat agent"
          onSubmit={(v) =>
            send({ type: "agent.add", name: v.name, role: v.role as AgentRole, instruction: v.instruction })
          }
          fields={[
            {
              name: "name",
              label: "Nama",
              validate: (v) => (v.length < 2 ? "Beri nama, minimal 2 huruf." : undefined),
              render: (p) => (
                <Input {...p} maxLength={30} autoComplete="off" placeholder="Misalnya: Peneliti pasar" />
              ),
            },
            {
              name: "role",
              label: "Kemampuan",
              render: ({ id, name }) => (
                <Select name={name} defaultValue="penulis">
                  <SelectTrigger id={id}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(roleText) as AgentRole[]).map((r) => (
                      <SelectItem key={r} value={r}>
                        {roleText[r].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ),
            },
            {
              name: "instruction",
              label: "Arahan",
              validate: (v) => (v ? undefined : "Tulis cara kerja yang kamu mau dari agent ini."),
              render: (p) => (
                <Textarea
                  {...p}
                  rows={4}
                  maxLength={1000}
                  placeholder="Misalnya: selalu tulis dari sudut pandang pelanggan"
                />
              ),
            },
          ]}
        />
      }
    >
      <div className="mb-5">
        <ViewTabs label="Bagian halaman Agent" items={agentTabs} value="daftar-agent" onView={onView} />
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {project.agents.map((a, i) => (
          <li key={a.id} className={`flex flex-col rounded-2xl p-4 ${tints[a.role]}`}>
            <div className="flex items-start justify-between gap-2">
              <Face
                role={a.role}
                happy={project.runs.some((r) => r.agentId === a.id && r.state === "jalan")}
                className="size-20"
              />
              {i > 0 && me.role === "Ketua" && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Hapus agent ${a.name}`}
                  onClick={() => void send({ type: "agent.delete", agentId: a.id })}
                >
                  <Trash2 />
                </Button>
              )}
            </div>
            <h2 className="mt-2 font-semibold">{a.name}</h2>
            <p className="text-sm text-foreground/75">{roleText[a.role].does}</p>
            <p className="mt-2 mb-4 line-clamp-4 flex-1 text-sm">{a.instruction}</p>
            <Button
              variant="outline"
              size="sm"
              className="w-fit"
              onClick={() => {
                onView("agent");
                desk.open("", { agentId: a.id });
              }}
            >
              <MessageSquarePlus /> Mulai thread
            </Button>
          </li>
        ))}
      </ul>
    </Page>
  );
}
