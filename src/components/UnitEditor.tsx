import { type Content, layouts, type Output, type Unit } from "@/shared";
import { lazy, Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { useWorkspace } from "@/state/workspace";
import type { Writing } from "@/state/writing";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

const RichText = lazy(() => import("./RichText"));
const layoutNames: Record<(typeof layouts)[number], string> = { cover: "Sampul", poin: "Isi", angka: "Angka besar", tabel: "Tabel" };

/** Menyimpan tulisan tangan. Tanpa `unit`, tulisannya menjadi bagian baru sesudah `after`. */
export function useSaveUnit(output: Output, writing: Writing | null, close: () => void) {
  const { me, send } = useWorkspace(), [busy, setBusy] = useState(false);
  const save = async (unit: Unit | null, after?: string) => {
    if (!writing) return false;
    const { content, base } = writing;
    if (!content.heading.trim()) { toast.error("Beri judul dulu."); return false; }
    setBusy(true);
    const saved = await send(unit ? { type: "unit.save", outputId: output.id, unitId: unit.id, base, content } : { type: "unit.add", outputId: output.id, after, content });
    setBusy(false);
    if (saved) { close(); toast.success(me.role === "Ketua" && !unit?.draft ? "Tersimpan" : me.role === "Ketua" ? "Draf diperbarui" : "Terkirim sebagai draf, menunggu Ketua"); }
    return saved;
  };
  return { save, busy };
}

/** Peringatan bawaan browser kalau tab ditutup waktu masih ada tulisan yang belum disimpan. */
export function useLeaveGuard(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [active]);
}

export function SaveBar({ busy, draft, onSave, onCancel }: { busy: boolean; draft: boolean; onSave: () => void; onCancel: () => void }) {
  const { me } = useWorkspace(), leader = me.role === "Ketua";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" busy={busy} onClick={onSave}>{leader ? (draft ? "Simpan draf" : "Simpan") : "Kirim ke Ketua"}</Button>
      <Button size="sm" variant="outline" onClick={onCancel}>Batal</Button>
      {!leader && <p className="text-sm text-muted-foreground">Jadi resmi setelah Ketua setuju.</p>}
    </div>
  );
}

export function UnitEditor({ type, writing, onWriting, busy, draft, onSave }: { type: Output["type"]; writing: Writing; onWriting: (w: Writing | null) => void; busy: boolean; draft: boolean; onSave: () => void }) {
  const { content } = writing, set = (change: Partial<Content>) => onWriting({ ...writing, content: { ...content, ...change } }), noun = type === "slides" ? "slide" : "bagian";
  useLeaveGuard(true);
  return (
    <div className="space-y-3">
      <Input autoFocus aria-label={`Judul ${noun}`} placeholder={`Judul ${noun}`} value={content.heading} maxLength={200} autoComplete="off" onChange={(e) => set({ heading: e.target.value })} className="h-11 text-lg font-semibold md:text-lg" />
      {type === "slides" && (
        <Select value={content.layout ?? "poin"} onValueChange={(v) => set({ layout: v as Content["layout"] })}>
          <SelectTrigger aria-label="Bentuk slide" className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>{layouts.map((l) => <SelectItem key={l} value={l}>{layoutNames[l]}</SelectItem>)}</SelectContent>
        </Select>
      )}
      <Suspense fallback={<div className="bone h-44 rounded-lg" />}><RichText key={writing.base} initial={content.body} label={`Isi ${noun}`} onChange={(body) => set({ body })} /></Suspense>
      <SaveBar busy={busy} draft={draft} onSave={onSave} onCancel={() => onWriting(null)} />
    </div>
  );
}
