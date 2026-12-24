import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";
import { type Editor, EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading, Italic, List, ListOrdered, Table2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./ui/button";

const extensions = [StarterKit.configure({ underline: false, heading: { levels: [3, 4] }, link: { openOnClick: false } }), TableKit, TaskList, TaskItem.configure({ nested: true }), Markdown];
/** Tanda yang tidak perlu dilindungi dikembalikan seperti semula, supaya teksnya tetap enak dibaca agent dan di perbandingan. */
const clean = (text: string) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&nbsp;/g, "").replace(/(\w)\\_(?=\w)/g, "$1_").replace(/ \\\*(?= )/g, " *").replace(/\n{3,}/g, "\n\n").trim();

function Tool({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  // Fokus tetap di tulisan, jadi pilihan teksnya tidak hilang waktu tombol ditekan.
  return <Button type="button" variant="ghost" size="icon-sm" aria-label={label} title={label} aria-pressed={active} className={active ? "bg-muted" : "text-muted-foreground"} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>{children}</Button>;
}

function Tools({ editor }: { editor: Editor }) {
  const on = useEditorState({ editor, selector: ({ editor: e }) => ({ bold: e.isActive("bold"), italic: e.isActive("italic"), heading: e.isActive("heading"), list: e.isActive("bulletList"), ordered: e.isActive("orderedList"), table: e.isActive("table") }) });
  const run = () => editor.chain().focus();
  return (
    <div role="group" aria-label="Gaya tulisan" className="flex flex-wrap items-center gap-0.5 border-b px-1.5 py-1">
      <Tool label="Tebal" active={on.bold} onClick={() => run().toggleBold().run()}><Bold /></Tool>
      <Tool label="Miring" active={on.italic} onClick={() => run().toggleItalic().run()}><Italic /></Tool>
      <Tool label="Judul kecil" active={on.heading} onClick={() => run().toggleHeading({ level: 3 }).run()}><Heading /></Tool>
      <Tool label="Daftar" active={on.list} onClick={() => run().toggleBulletList().run()}><List /></Tool>
      <Tool label="Daftar bernomor" active={on.ordered} onClick={() => run().toggleOrderedList().run()}><ListOrdered /></Tool>
      {!on.table ? <Tool label="Tabel" onClick={() => run().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()}><Table2 /></Tool> : (
        <div className="flex flex-wrap items-center gap-0.5 border-l pl-1.5">
          {([["+ Baris", () => run().addRowAfter().run()], ["+ Kolom", () => run().addColumnAfter().run()], ["Hapus baris", () => run().deleteRow().run()], ["Hapus kolom", () => run().deleteColumn().run()], ["Hapus tabel", () => run().deleteTable().run()]] as const)
            .map(([label, act]) => <Button key={label} type="button" variant="ghost" size="xs" className="text-muted-foreground" onMouseDown={(e) => e.preventDefault()} onClick={act}>{label}</Button>)}
        </div>
      )}
    </div>
  );
}

/** Menulis seperti di pengolah kata. Yang disimpan tetap Markdown, bentuk yang juga dibaca dan ditulis agent. */
export default function RichText({ initial, onChange, label }: { initial: string; onChange: (text: string) => void; label: string }) {
  const editor = useEditor({
    extensions, content: initial, contentType: "markdown",
    editorProps: { attributes: { class: "prose min-h-32 px-3 py-2.5 outline-none", role: "textbox", "aria-multiline": "true", "aria-label": label } },
    onUpdate: ({ editor: e }) => onChange(clean(e.getMarkdown())),
  });
  if (!editor) return null;
  return <div className="rounded-lg border bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"><Tools editor={editor} /><EditorContent editor={editor} /></div>;
}
