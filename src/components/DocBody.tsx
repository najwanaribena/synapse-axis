import type { Content } from "@/shared";
import { useContext } from "react";
import { WorkspaceContext } from "@/state/workspace";
import { Prose } from "./Prose";

/** Bagian yang judulnya sudah menjadi isinya, atau tidak dicetak. Nama ini hanya tampil di layar. */
export const partNames: Partial<Record<NonNullable<Content["layout"]>, string>> = {
  sampul: "Sampul",
  kop: "Kop surat",
  judul: "Judul",
  info: "Keterangan",
  surat: "Isi",
  ttd: "Tanda tangan",
};
const lines = (body: string) =>
  body
    .split("\n")
    .map((l) =>
      l
        .replace(/\s\s+$/, "")
        .replace(/\*\*/g, "")
        .replace(/^[-*]\s+/, "")
        .trim(),
    )
    .filter(Boolean);

/** Isi satu bagian dokumen, sama di layar dan di PDF. */
export function DocBody({
  content: { layout, heading, body },
  logo: given,
}: {
  content: Content;
  /** Untuk dipakai di luar project. */ logo?: string;
}) {
  const logo = given ?? useContext(WorkspaceContext)?.logo;
  if (layout === "kop")
    return (
      <div className="doc-kop">
        {logo && <img src={logo} alt="" />}
        <div>
          <p className="name">{heading}</p>
          {lines(body).map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      </div>
    );
  if (layout === "sampul")
    return (
      <div className="doc-sampul">
        {logo && <img src={logo} alt="" />}
        <p className="name">{heading}</p>
        <Prose>{body}</Prose>
      </div>
    );
  if (layout === "judul")
    return (
      <div className="doc-judul">
        <p className="name">{heading}</p>
        {lines(body).map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </div>
    );
  if (layout === "info") {
    const rows = lines(body).map((l) => {
      const at = l.indexOf(":");
      return at > 0 ? [l.slice(0, at).trim(), l.slice(at + 1).trim()] : ["", l];
    });
    // Tempat dan tanggal surat ditulis di kanan, sejajar dengan nomor surat.
    const date = rows.find(([k]) => /^tanggal( surat)?$/i.test(k)),
      letter = rows.some(([k]) => /^nomor/i.test(k)),
      right = letter ? date : undefined;
    return (
      <div className="doc-info">
        <dl>
          {rows
            .filter((r) => r !== right)
            .map(([k, v], i) => (
              <div key={i}>
                {k && <dt>{k}</dt>}
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
        {right && <p>{right[1]}</p>}
      </div>
    );
  }
  if (layout === "ttd") {
    const [intro, ...people] = body.split(/^###+ /m),
      signers = people.map((part) => {
        const [role, ...rest] = lines(part);
        return { role, name: rest[0] ?? "", more: rest.slice(1) };
      });
    return (
      <div className="doc-ttd">
        {intro.trim() && signers.length !== 1 && <Prose>{intro.trim()}</Prose>}
        <ul className={signers.length === 1 ? "one" : ""}>
          {signers.map((s, i) => (
            <li key={i}>
              {signers.length === 1 && intro.trim() && <p>{intro.trim()}</p>}
              <p>{s.role}</p>
              <p className="space" />
              <p className="name">{s.name}</p>
              {s.more.map((m, j) => (
                <p key={j}>{m}</p>
              ))}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  // Di surat, tiap baris tetap menjadi baris sendiri, misalnya alamat tujuan dan "Telah terima dari".
  return (
    <Prose>{layout === "surat" ? body.replace(/([^\n|])\n(?=[^\n|#>*\d-]|\*\*)/g, "$1  \n") : body}</Prose>
  );
}
