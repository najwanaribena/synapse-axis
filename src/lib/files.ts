import { MAX_NOTE } from "@/shared";

/** Pembaca berkas untuk Catatan. Semuanya dibaca di browser; hanya gambar dan PDF hasil pindaian yang isinya dibacakan server. */
export const ACCEPT = ".pdf,.docx,.pptx,.xlsx,.xls,.csv,.txt,.md,.json,.jpg,.jpeg,.png,.webp";
const MAX_FILE = 20_000_000,
  MAX_PICTURE = 1_000_000,
  SIDE = 1600,
  MAX_SCANNED = 5;
/** Kesalahan yang pesannya boleh ditampilkan apa adanya. */
export class FileError extends Error {}
/** Mengirim gambar untuk dibaca. `keep` juga menyimpannya, supaya bisa dilihat dan dipakai di slides. */
export type ReadPicture = (picture: Blob, keep: boolean) => Promise<{ text: string; picture?: string }>;
export interface FileText {
  text: string;
  picture?: string;
  /** Tidak semua isinya terbaca. */ note?: string;
}

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((ok, no) =>
    canvas.toBlob((b) => (b ? ok(b) : no(new Error("kanvas kosong"))), "image/jpeg", quality),
  );
async function shrink(canvas: HTMLCanvasElement): Promise<Blob> {
  for (const quality of [0.86, 0.7, 0.5]) {
    const blob = await toJpeg(canvas, quality);
    if (blob.size <= MAX_PICTURE) return blob;
  }
  throw new FileError("Gambarnya terlalu besar.");
}
const canvasOf = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, pen };
};
async function picture(file: File): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw new FileError("Gambar ini tidak bisa dibuka. Coba JPG, PNG, atau WebP.");
  });
  const scale = Math.min(1, SIDE / Math.max(image.width, image.height)),
    { canvas, pen } = canvasOf(image.width * scale, image.height * scale);
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return shrink(canvas);
}

async function pdf(file: File, read: ReadPicture): Promise<FileText> {
  // Versi "legacy" juga jalan di browser yang belum terbaru.
  const [lib, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  lib.GlobalWorkerOptions.workerSrc = worker.default;
  const task = lib.getDocument({ data: await file.arrayBuffer() });
  try {
    const doc = await task.promise,
      pages: string[] = [];
    for (let no = 1, size = 0; no <= doc.numPages && size < MAX_NOTE; no++) {
      const { items } = await (await doc.getPage(no)).getTextContent();
      pages.push(
        items
          .map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : ""))
          .join("")
          .trim(),
      );
      size += pages.at(-1)!.length;
    }
    if (pages.join("").length > 20 * pages.length) return { text: pages.join("\n\n") };
    // Hampir tidak ada tulisannya, berarti PDF ini hasil pindaian atau foto.
    const seen = await Promise.all(
      pages.slice(0, MAX_SCANNED).map(async (_, i) => {
        const page = await doc.getPage(i + 1),
          plain = page.getViewport({ scale: 1 }),
          viewport = page.getViewport({ scale: SIDE / Math.max(plain.width, plain.height) }),
          { canvas } = canvasOf(viewport.width, viewport.height);
        await page.render({ canvas, viewport }).promise;
        return (await read(await shrink(canvas), false)).text;
      }),
    );
    return {
      text: seen.join("\n\n"),
      note:
        doc.numPages > MAX_SCANNED
          ? `PDF ini hasil pindaian, jadi hanya ${MAX_SCANNED} halaman pertama yang dibaca.`
          : undefined,
    };
  } catch (error) {
    if ((error as Error)?.name === "PasswordException") throw new FileError("PDF ini dikunci kata sandi.");
    if ((error as Error)?.name === "InvalidPDFException")
      throw new FileError("PDF ini rusak atau bukan PDF.");
    throw error;
  } finally {
    void task.destroy();
  }
}

async function workbook(file: File): Promise<string> {
  const { read, utils } = await import("xlsx"),
    book = read(await file.arrayBuffer(), { cellDates: true, dateNF: "yyyy-mm-dd" });
  return book.SheetNames.map((name) => ({
    name,
    rows: utils
      .sheet_to_csv(book.Sheets[name], { blankrows: false, rawNumbers: true, dateNF: "yyyy-mm-dd" })
      .trim(),
  }))
    .filter((s) => s.rows)
    .map((s) => `## ${s.name}\n${s.rows}`)
    .join("\n\n");
}

const tags = (from: Element | Document, name: string) => [...from.getElementsByTagName(name)];
async function office(file: File, kind: "docx" | "pptx"): Promise<string> {
  const { strFromU8, unzipSync } = await import("fflate"),
    wanted = kind === "docx" ? /^word\/document\.xml$/ : /^ppt\/slides\/slide(\d+)\.xml$/;
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (f) => wanted.test(f.name) && f.originalSize < 30_000_000,
    }),
    names = Object.keys(files).sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]));
  if (!names.length) throw new FileError("Berkas ini tidak bisa dibuka.");
  const parts = names.map((name) => new DOMParser().parseFromString(strFromU8(files[name]), "text/xml"));
  if (kind === "pptx")
    return parts
      .map(
        (xml, i) =>
          `## Slide ${i + 1}\n${tags(xml, "a:p")
            .map((p) =>
              tags(p, "a:t")
                .map((t) => t.textContent)
                .join(""),
            )
            .filter(Boolean)
            .join("\n")}`,
      )
      .join("\n\n");
  const textOf = (p: Element) =>
    tags(p, "*")
      .map((x) =>
        x.nodeName === "w:t"
          ? x.textContent
          : x.nodeName === "w:tab"
            ? " "
            : x.nodeName === "w:br"
              ? "\n"
              : "",
      )
      .join("");
  const blocks = (within: Element): string[] =>
    [...within.children].flatMap((x) =>
      x.nodeName === "w:p"
        ? [textOf(x)]
        : x.nodeName === "w:tbl"
          ? [
              tags(x, "w:tr")
                .map(
                  (r) =>
                    `| ${tags(r, "w:tc")
                      .map((c) => tags(c, "w:p").map(textOf).join(" ").trim())
                      .join(" | ")} |`,
                )
                .join("\n"),
            ]
          : x.children.length && x.nodeName !== "w:sectPr"
            ? blocks(x)
            : [],
    );
  return blocks(tags(parts[0], "w:body")[0]).join("\n");
}
/** Excel lama di Windows menyimpan CSV tanpa UTF-8. */
const plain = async (file: File) => {
  const data = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("windows-1252").decode(data);
  }
};

/** Isi berkas dalam bentuk teks yang bisa dibaca tim dan agent. */
export async function readFile(file: File, read: ReadPicture): Promise<FileText> {
  const kind = file.name.split(".").at(-1)!.toLowerCase();
  if (file.size > MAX_FILE) throw new FileError("Ukurannya lebih dari 20 MB.");
  if (kind === "doc" || kind === "ppt")
    throw new FileError(`Simpan dulu sebagai .${kind}x, lalu unggah lagi.`);
  let result: FileText;
  try {
    result =
      ["jpg", "jpeg", "png", "webp"].includes(kind) || (file.type.startsWith("image/") && kind !== "svg")
        ? await read(await picture(file), true)
        : kind === "pdf"
          ? await pdf(file, read)
          : kind === "xlsx" || kind === "xls"
            ? { text: await workbook(file) }
            : kind === "docx" || kind === "pptx"
              ? { text: await office(file, kind) }
              : ["csv", "txt", "md", "json"].includes(kind)
                ? { text: await plain(file) }
                : { text: "", note: "jenis" };
  } catch (error) {
    if (error instanceof FileError || (error as Error)?.name === "ApiError" || "status" in (error as object))
      throw error;
    console.error(error);
    throw new FileError("Berkas ini tidak bisa dibuka.");
  }
  if (result.note === "jenis") throw new FileError("Jenis berkas ini belum didukung.");
  const text = result.text
    .replace(/\0/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!text) throw new FileError("Tidak ada isi yang bisa dibaca.");
  return text.length > MAX_NOTE
    ? {
        ...result,
        text: text.slice(0, MAX_NOTE),
        note: "Berkasnya panjang, jadi hanya bagian awalnya yang disimpan.",
      }
    : { ...result, text };
}
