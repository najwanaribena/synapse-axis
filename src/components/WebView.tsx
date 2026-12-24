import { contentKey, currentContent, MAX_WEB, type Output } from "@/shared";
import { Download, Pencil } from "lucide-react";
import { useState } from "react";
import { downloadWeb } from "@/lib/export";
import { useWorkspace } from "@/state/workspace";
import { DraftBar } from "./OutputView";
import { SaveBar, useLeaveGuard, useSaveUnit } from "./UnitEditor";
import { useWriting } from "@/state/writing";
import { ViewTabs } from "./Page";
import { Button } from "./ui/button";

/**
 * Halaman buatan agent tidak boleh memuat atau mengirim apa pun ke internet, dan tidak bisa menyentuh Synapse:
 * `sandbox` tanpa allow-same-origin memisahkannya, dan aturan ini menutup jaringannya. Pindah alamat ditutup oleh frame-src di index.html.
 */
const RULES = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data:; form-action 'none'; base-uri 'none'">`;
const locked = (html: string) => html.replace(/^\s*(<!doctype[^>]*>)?/i, (doctype) => `${doctype.trim() || "<!doctype html>"}${RULES}`);

const WebFrame = ({ html, title, className }: { html: string; title: string; className: string }) => <iframe title={title} srcDoc={locked(html)} sandbox="allow-scripts" referrerPolicy="no-referrer" className={`block w-full bg-white ${className}`} />;
/** Pratinjau kecil: halaman selebar laptop yang diperkecil, tanpa JavaScript. */
export const WebThumb = ({ html }: { html: string }) => <iframe title="" aria-hidden tabIndex={-1} srcDoc={locked(html)} sandbox="" loading="lazy" className="pointer-events-none block h-[400%] w-[400%] origin-top-left scale-25 border-0" />;

export function WebView({ output }: { output: Output }) {
  const { me, send } = useWorkspace();
  const [view, setView] = useState("hasil"), [compare, setCompare] = useState(false);
  const unit = output.units[0], content = currentContent(unit), comparing = compare && !!unit.draft && !!unit.official;
  const [writing, setWriting] = useWriting(`${output.id}:${unit.id}`), { save, busy } = useSaveUnit(output, writing, () => setWriting(null));
  useLeaveGuard(!!writing);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <ViewTabs label="Tampilan halaman web" items={[["hasil", "Hasil"], ["kode", "Kode"]]} value={view} onView={setView} />
        <div className="flex flex-wrap gap-1.5">
          {!unit.draft && unit.history.length > 0 && me.role === "Ketua" && <Button variant="outline" size="sm" onClick={() => void send({ type: "unit.restore", outputId: output.id, unitId: unit.id })}>Kembalikan versi sebelumnya</Button>}
          {!writing && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => { setWriting({ base: contentKey(unit), content }); setView("kode"); }}><Pencil /> Edit kode</Button>}
          <Button variant="outline" size="sm" onClick={() => downloadWeb(output.name, content.body)}><Download /> Unduh</Button>
        </div>
      </div>
      {writing ? (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-lg border">{view === "kode"
            ? <textarea aria-label="Kode halaman" spellCheck={false} value={writing.content.body} maxLength={MAX_WEB} onChange={(e) => setWriting({ ...writing, content: { ...content, body: e.target.value } })} className="block h-[70dvh] w-full resize-none bg-muted p-4 font-mono text-base leading-relaxed outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset md:text-[0.8125rem]" />
            : <WebFrame title={content.heading} html={writing.content.body} className="h-[70dvh]" />}</div>
          <SaveBar busy={busy} draft={!!unit.draft} onSave={() => void save(unit)} onCancel={() => setWriting(null)} />
        </div>
      ) : <div className={unit.draft ? "rounded-xl border border-ai-ink/30 bg-ai p-3" : ""}>
        {unit.draft && <div className="mb-3"><DraftBar unit={unit} outputId={output.id} comparing={comparing} onToggle={() => setCompare(!compare)} /></div>}
        <div className={comparing ? "grid gap-3 lg:grid-cols-2" : ""}>
          {(comparing ? [["Versi resmi", unit.official!.body], ["Draf", content.body]] : [["", content.body]]).map(([label, html]) => (
            <figure key={label} className="min-w-0">
              <div className="overflow-hidden rounded-lg border">{view === "kode"
                ? <pre tabIndex={0} aria-label="Kode halaman" className="h-[70dvh] overflow-auto bg-muted p-4 font-mono text-[0.8125rem] leading-relaxed outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"><code>{html}</code></pre>
                : <WebFrame title={content.heading} html={html} className="h-[70dvh]" />}</div>
              {label && <figcaption className="mt-1 text-sm">{label}</figcaption>}
            </figure>
          ))}
        </div>
      </div>}
      <p className="mt-3 text-sm text-muted-foreground">Dibuat agent. Halaman ini berjalan terpisah dari Synapse dan tidak tersambung ke internet.</p>
    </div>
  );
}
