import {
  type Content,
  isPicture,
  type Output,
  currentContent,
  parseCsv,
  showValue,
  type Theme,
  valueOf,
} from "@/shared";
import type { ReactNode } from "react";
import { Prose } from "./Prose";

const artOf = (name: string) => (isPicture(name) ? name : `/art/${name}.webp`);
/** Warna slides ditentukan slide pertamanya. */
export const themeOf = (o: Output): Theme | undefined => o.units[0] && currentContent(o.units[0]).theme;

interface Block {
  title: string;
  text: string;
}
const inline = (text: string) => text.replace(/\*\*|__|`/g, "").trim();
/** Kartu, langkah, dan perbandingan ditulis sebagai "### Judul" dan isinya. Daftar biasa juga diterima. */
function blocksOf(body: string): Block[] {
  if (/^###+ /m.test(body))
    return body
      .split(/^###+ /m)
      .slice(1)
      .map((part) => {
        const [title, ...rest] = part.split("\n");
        return { title: inline(title), text: rest.join("\n").trim() };
      });
  return body
    .split("\n")
    .filter((l) => /^\s*([-*]|\d+[.)])\s/.test(l))
    .map((l) => {
      const text = l.replace(/^\s*([-*]|\d+[.)])\s+/, ""),
        m = text.match(/^\*\*(.+?):?\*\*:?\s*(.*)$/) ?? text.match(/^([^:]{2,40}):\s+(.+)$/);
      return m ? { title: inline(m[1]), text: m[2] } : { title: inline(text), text: "" };
    });
}
const tableOf = (body: string) =>
  body
    .split("\n")
    .filter((l) => l.trim().startsWith("|") && !/^\s*\|[\s:|-]+\|?\s*$/.test(l))
    .map(
      (l) =>
        parseCsv(
          l
            .trim()
            .replace(/^\||\|$/g, "")
            .replace(/"/g, ""),
          "|",
        )[0]?.map(inline) ?? [],
    );

/** Satu gambar besar dengan dua yang kecil melayang di sekitarnya. */
const Scene = ({ art = [] }: { art?: string[] }) => (
  <div className={`s-scene s-scene-${Math.min(3, art.length)}`}>
    {art.slice(0, 3).map((name, i) => (
      <img key={i} src={artOf(name)} alt="" className={isPicture(name) ? "photo" : ""} />
    ))}
  </div>
);
const Heading = ({ children }: { children: string }) => (
  <h3 className={children.length > 62 ? "long" : ""}>{children}</h3>
);

function Chart({ body }: { body: string }) {
  const rows = tableOf(body)
    .slice(1)
    .map((r) => ({
      label: r[0] ?? "",
      raw: r[1] ?? "",
      value:
        Number(
          typeof valueOf(r[1] ?? "") === "number"
            ? valueOf(r[1])
            : (r[1] ?? "").replace(/[^\d,-]/g, "").replace(",", "."),
        ) || 0,
    }))
    .filter((r) => !/^total\b/i.test(r.label))
    .slice(0, 8);
  const top = Math.max(1, ...rows.map((r) => r.value)),
    columns = rows.length > 2 && rows.every((r) => r.label.length <= 10);
  const show = (r: (typeof rows)[number]) => (/[^\d.]/.test(r.raw) ? r.raw : showValue(r.value, "uang"));
  return (
    <ul className={columns ? "chart columns" : "chart"}>
      {rows.map((r) => (
        <li key={r.label} className={r.value === top ? "top" : ""}>
          <span className="label">{r.label}</span>
          <span className="track">
            <span
              className="s-bar"
              style={{ [columns ? "height" : "width"]: `${Math.max(2, (r.value / top) * 100)}%` }}
            />
          </span>
          <span className="value">{show(r)}</span>
        </li>
      ))}
    </ul>
  );
}

function Body({ content: { heading, body, layout = "poin", art = [] } }: { content: Content }): ReactNode {
  const blocks = blocksOf(body),
    text = body
      .split("\n")
      .filter((l) => !l.trim().startsWith("|"))
      .join("\n")
      .trim(),
    title = <Heading>{heading}</Heading>;
  if (layout === "cover" || layout === "bagian" || layout === "penutup")
    return (
      <>
        <div className="words">
          {title}
          {body && <Prose className="body">{body}</Prose>}
        </div>
        {art.length > 0 && <Scene art={art} />}
      </>
    );
  if (layout === "foto")
    return (
      <>
        <div className="words">
          {title}
          {body && <Prose className="body">{body}</Prose>}
        </div>
        {art[0] && (
          <div className="frame">
            <img src={artOf(art[0])} alt="" />
          </div>
        )}
      </>
    );
  if (layout === "kutipan")
    return (
      <>
        <div className="words">
          <span aria-hidden className="mark">
            “
          </span>
          {title}
          {body && <Prose className="body">{body}</Prose>}
        </div>
        {art.length > 0 && <Scene art={art} />}
      </>
    );
  if (layout === "kartu" && blocks.length)
    return (
      <>
        {title}
        <ul className={`cards cards-${Math.min(6, blocks.length)}`}>
          {blocks.slice(0, 6).map((b, i) => (
            <li key={i}>
              {art[i] && <img src={artOf(art[i])} alt="" />}
              <strong>{b.title}</strong>
              {b.text && <Prose>{b.text}</Prose>}
            </li>
          ))}
        </ul>
      </>
    );
  if (layout === "langkah" && blocks.length)
    return (
      <>
        {title}
        <ol className="steps">
          {blocks.slice(0, 5).map((b, i) => (
            <li key={i}>
              <span className="dot">{art[i] ? <img src={artOf(art[i])} alt="" /> : i + 1}</span>
              <strong>{b.title}</strong>
              {b.text && <Prose>{b.text}</Prose>}
            </li>
          ))}
        </ol>
      </>
    );
  if (layout === "banding" && blocks.length > 1)
    return (
      <>
        {title}
        <div className="versus">
          {blocks.slice(0, 2).map((b, i) => (
            <div key={i}>
              {art[i] && <img src={artOf(art[i])} alt="" />}
              <strong>{b.title}</strong>
              <Prose>{b.text}</Prose>
            </div>
          ))}
        </div>
      </>
    );
  if (layout === "angka" && /^### /m.test(body))
    return (
      <>
        {title}
        <ul className={`stats cards-${Math.min(4, blocks.length)}`}>
          {blocks.slice(0, 4).map((b, i) => (
            <li key={i}>
              {art[i] && <img src={artOf(art[i])} alt="" />}
              <strong className={b.title.length > 6 ? "wide" : ""}>{b.title}</strong>
              {b.text && <Prose>{b.text}</Prose>}
            </li>
          ))}
        </ul>
      </>
    );
  if (layout === "grafik" && tableOf(body).length > 1)
    return (
      <>
        {title}
        <div className="split">
          <Chart body={body} />
          {text && <Prose className="aside">{text}</Prose>}
        </div>
      </>
    );
  return (
    <>
      <div className="words">
        {title}
        <Prose className="body">{body}</Prose>
      </div>
      {art.length > 0 && <Scene art={art} />}
    </>
  );
}

/** Semua ukurannya memakai lebar slide, jadi gambar kecil, layar penuh, dan PDF memakai markup yang sama. */
export function Slide({ content, theme, no }: { content: Content; theme?: Theme; no?: number }) {
  const layout = content.layout ?? "poin",
    size = content.body.replace(/[|*#-]/g, "").length;
  const dense = ["poin", "kartu", "langkah", "banding", "tabel"].includes(layout)
    ? size > 560
      ? "tiny"
      : size > 340
        ? "dense"
        : ""
    : "";
  return (
    <div className="slide" data-theme={theme ?? content.theme ?? "biru"}>
      <div className={`slide-in slide-${layout} ${content.art?.length ? "with-art" : ""} ${dense}`}>
        <Body content={{ ...content, layout }} />
        {no && !["cover", "bagian", "penutup"].includes(layout) ? (
          <span aria-hidden className="page-no">
            {no}
          </span>
        ) : null}
      </div>
    </div>
  );
}
