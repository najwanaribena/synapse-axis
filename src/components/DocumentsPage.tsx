import { currentContent, isActive, type Output, sheetsOf } from "@/shared";
import { Plus } from "lucide-react";
import { useWorkspace } from "@/state/workspace";
import { FormDialog } from "./FormDialog";
import { OutputIcon } from "./OutputIcon";
import { DocBody } from "./DocBody";
import { Slide } from "./Slide";
import { Grid } from "./SheetView";
import { Page } from "./Page";
import { PreviewBones } from "./Skeletons";
import { WebThumb } from "./WebView";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

export function DocumentsPage({ onView }: { onView: (id: string) => void }) {
  const { project, send } = useWorkspace();
  return (
    <Page
      wide
      title="Dokumen"
      note="Agent menulis drafnya, Ketua yang memutuskan."
      actions={
        <FormDialog
          trigger={
            <Button>
              <Plus /> Dokumen baru
            </Button>
          }
          title="Dokumen baru"
          description="Dimulai kosong. Setelah itu, ceritakan isinya dan agent menulis drafnya."
          submitLabel="Buat"
          onSubmit={(v) => send({ type: "output.add", name: v.name, kind: v.kind as Output["type"] })}
          fields={[
            {
              name: "name",
              label: "Nama",
              validate: (v) => (v ? undefined : "Beri nama dokumen ini."),
              render: (p) => (
                <Input {...p} maxLength={60} autoComplete="off" placeholder="Misalnya: Laporan akhir" />
              ),
            },
            {
              name: "kind",
              label: "Bentuk",
              render: ({ id, name }) => (
                <Select name={name} defaultValue="doc">
                  <SelectTrigger id={id} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="doc">
                      <OutputIcon type="doc" /> Tulisan
                    </SelectItem>
                    <SelectItem value="slides">
                      <OutputIcon type="slides" /> Slides
                    </SelectItem>
                    <SelectItem value="sheet">
                      <OutputIcon type="sheet" /> Tabel
                    </SelectItem>
                    <SelectItem value="web">
                      <OutputIcon type="web" /> Halaman web
                    </SelectItem>
                  </SelectContent>
                </Select>
              ),
            },
          ]}
        />
      }
    >
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {project.outputs.map((o) => {
          const drafts = o.units.filter((u) => u.draft).length,
            first = o.units[0] && currentContent(o.units[0]);
          return (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => onView(o.id)}
                className="tile tile-open block w-full overflow-hidden text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span
                  aria-hidden
                  className={`${{ doc: "tint-green", slides: "tint-pink", sheet: "tint-amber", web: "tint-blue" }[o.type]} block h-44 overflow-hidden px-8 pt-7`}
                >
                  <span className="block h-full overflow-hidden rounded-t-lg bg-white text-[#0e0e10] shadow-md">
                    {first && o.type === "slides" ? (
                      <Slide content={first} />
                    ) : first && o.type === "web" ? (
                      <WebThumb html={first.body} />
                    ) : first && o.type === "sheet" ? (
                      <span className="block origin-top-left scale-75 [--border:#e4e6ee] [--muted:#f1f3fa]">
                        <Grid plain sheets={sheetsOf(o)} index={0} limit={9} />
                      </span>
                    ) : first?.layout === "kop" ? (
                      <div className="p-4 text-[0.5625rem] leading-normal">
                        {o.units.slice(0, 4).map((u) => (
                          <div key={u.id} className="mb-2">
                            <DocBody content={currentContent(u)} />
                          </div>
                        ))}
                      </div>
                    ) : first ? (
                      <span className="block p-4 text-[0.6875rem] leading-relaxed">
                        <span className="mb-1 block text-sm font-semibold tracking-tight">
                          {first.heading}
                        </span>
                        {first.body.replace(/[*#|]/g, "")}
                      </span>
                    ) : project.runs.some((r) => r.outputId === o.id && isActive(r)) ? (
                      <PreviewBones />
                    ) : (
                      <span className="block p-4 text-xs text-[#66666e]">Belum ada isi</span>
                    )}
                  </span>
                </span>
                <span className="flex items-center gap-3 border-t px-4 py-3.5">
                  <OutputIcon type={o.type} className="size-5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{o.name}</span>
                    <span
                      className={`block text-sm ${drafts ? "font-medium text-ai-ink" : "text-muted-foreground"}`}
                    >
                      {drafts
                        ? `${drafts} draf perlu diperiksa`
                        : o.units.length
                          ? "Semua sudah disetujui"
                          : "Masih kosong"}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
