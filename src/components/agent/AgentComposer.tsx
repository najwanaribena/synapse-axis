import { currentContent } from "@/shared";
import { FileText, LoaderCircle, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ACCEPT } from "@/lib/files";
import { useUpload } from "@/state/upload";
import { useWorkspace } from "@/state/workspace";
import { ActorAvatar } from "../ActorAvatar";
import { PromptBox } from "../PromptBox";
import { Button } from "../ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

/** Permintaan fokus terakhir yang sudah dilayani, juga oleh kotak yang baru muncul bersama panelnya. */
let served = 0;
const chip =
    "flex w-fit max-w-full items-center gap-1 rounded-full bg-ai py-0.5 pr-1 pl-3 text-[0.8125rem] text-ai-ink",
  chipButton =
    "grid size-6 shrink-0 place-items-center rounded-full outline-none hover:bg-ai-strong focus-visible:ring-3 focus-visible:ring-ring/50";
/** Satu-satunya kotak untuk bicara dengan agent. Dipakai di Beranda, halaman Agent, dan panel samping. */
export function AgentComposer({ large }: { large?: boolean }) {
  const { project, agent: desk } = useWorkspace();
  const [text, setText] = useState("");
  const { upload, busy } = useUpload(),
    [files, setFiles] = useState<string[]>([]),
    picker = useRef<HTMLInputElement>(null);
  const attach = async (list: File[]) => {
    const added = await upload(list);
    setFiles((now) => [...now, ...added]);
    if (added.length) input.current?.focus();
  };
  // Berkasnya sudah ada di Catatan. Namanya ikut ditulis supaya agent tahu berkas mana yang dimaksud.
  const ask = async (value: string) => {
    const sent = files;
    setFiles([]);
    const ok = await desk.ask(sent.length ? `${value}\n\nBerkas: ${sent.join(", ")}` : value);
    if (!ok) setFiles(sent);
    return ok;
  };
  const input = useRef<HTMLTextAreaElement>(null);
  // Di layar sentuh kotaknya tidak difokuskan sendiri, supaya papan ketik tidak menutupi isinya.
  useEffect(() => {
    if (desk.focus && served !== desk.focus && matchMedia("(pointer: fine)").matches)
      requestAnimationFrame(() => input.current?.focus());
    served = desk.focus;
  }, [desk.focus]);
  const thread = large ? undefined : project.threads.find((t) => t.id === desk.thread);
  const agent = project.agents.find((a) => a.id === (desk.agentId || thread?.agentId)) ?? project.agents[0];
  const output = project.outputs.find((o) => o.id === desk.about?.outputId),
    unit = output?.units.find((u) => u.id === desk.about?.unitId);
  return (
    <PromptBox
      input={input}
      label="Permintaan untuk agent"
      placeholder={thread ? "Lanjutkan di sini" : "Tanya apa saja"}
      sendLabel="Kirim ke agent"
      text={text}
      onText={setText}
      onSend={ask}
      onFiles={(list) => void attach(list)}
      large={large}
      voice
      top={
        <>
          {files.length > 0 && (
            <ul className="mb-1 ml-1 flex flex-wrap gap-1">
              {files.map((name, i) => (
                <li key={i} className={chip}>
                  <FileText className="mr-0.5 size-3.5 shrink-0" />
                  <span className="truncate">{name}</span>
                  <button
                    type="button"
                    aria-label={`Jangan sebut ${name}`}
                    onClick={() => setFiles(files.filter((_, at) => at !== i))}
                    className={chipButton}
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {output && (
            <p className={`mb-1 ml-1 ${chip}`}>
              <span className="truncate">
                {unit ? `${currentContent(unit).heading}, ${output.name}` : output.name}
              </span>
              <button
                type="button"
                aria-label="Jangan kaitkan dengan dokumen ini"
                onClick={() => desk.setAbout(null)}
                className={chipButton}
              >
                <X className="size-3.5" />
              </button>
            </p>
          )}
        </>
      }
      left={
        <>
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            accept={ACCEPT}
            onChange={(e) => {
              void attach([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Lampirkan berkas"
            title="PDF, Word, Excel, CSV, PowerPoint, atau foto"
            disabled={busy}
            onClick={() => picker.current?.click()}
          >
            {busy ? <LoaderCircle className="animate-spin" /> : <Plus />}
          </Button>
          <Select value={agent.id} onValueChange={desk.setAgentId}>
            <SelectTrigger
              aria-label={`Agent yang mengerjakan: ${agent.name}`}
              className="h-9 border-transparent bg-transparent px-2 shadow-none hover:bg-accent dark:bg-transparent"
            >
              <SelectValue>
                <ActorAvatar project={project} id={agent.id} />
                <span className={large ? "" : "hidden @sm:inline"}>{agent.name}</span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {project.agents.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  <ActorAvatar project={project} id={a.id} /> {a.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
    />
  );
}
