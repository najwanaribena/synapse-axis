import { currentContent, type Output } from "@/shared";
import { Download } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Slide } from "./OutputView";
import { Prose } from "./Prose";
import { Button } from "./ui/button";

const DraftTag = ({ className = "" }: { className?: string }) => <span className={`rounded-full bg-tag-blue px-[0.8em] py-[0.2em] font-medium tracking-normal text-tag-blue-ink ${className}`}>Draf</span>;

/** PDF dibuat oleh browser dari `PrintSheet`, jadi teksnya tetap bisa dipilih dan bentuknya sama dengan di layar. */
export function PdfButton() {
  const save = () => { if (typeof window.print === "function") window.print(); else toast.error("Browser ini belum bisa menyimpan PDF. Buka lewat Chrome atau Safari."); };
  return <Button variant="outline" onClick={save}><Download /> <span><span className="max-sm:sr-only">Unduh </span>PDF</span></Button>;
}

/** Isi dokumen yang hanya terlihat saat dicetak, lewat tombol maupun Ctrl+P. Bagian yang belum disetujui tetap ditandai. */
export function PrintSheet({ output }: { output: Output }) {
  const drafts = output.units.filter((u) => u.draft).length, slides = output.type === "slides";
  const name = drafts ? `${output.name} (draf)` : output.name;
  // Browser memakai judul halaman sebagai nama berkas PDF.
  useEffect(() => {
    let title = "";
    const before = () => { title = document.title; document.title = name; }, after = () => { if (title) document.title = title; };
    window.addEventListener("beforeprint", before); window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, [name]);
  return createPortal(
    <div className="print-sheet" aria-hidden>
      <style>{slides ? "@page { size: 1280px 720px; margin: 0; }" : '@page { size: A4; margin: 20mm 20mm 22mm; @top-left { content: " "; } @bottom-right { content: counter(page) " / " counter(pages); font: 9pt sans-serif; color: #66666e; } }'}</style>
      {slides ? output.units.map((u) => <div key={u.id} className="print-page relative"><Slide content={currentContent(u)} />{u.draft && <DraftTag className="absolute top-8 right-8 text-[15pt]" />}</div>) : (
        <>
          <h1>{output.name}</h1>
          {drafts > 0 && <p className="mt-2 text-[10pt] text-muted-foreground">{drafts === output.units.length ? "Dokumen ini masih draf dan belum disetujui Ketua." : `${drafts} dari ${output.units.length} bagian masih draf dan belum disetujui Ketua.`}</p>}
          {output.units.map((u) => { const { heading, body } = currentContent(u); return <section key={u.id}><h2>{heading}{u.draft && <DraftTag className="ml-2 align-middle text-[9pt]" />}</h2><Prose>{body}</Prose></section>; })}
        </>
      )}
    </div>, document.body);
}
