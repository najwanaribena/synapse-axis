import { useLayoutEffect, useRef } from "react";

/** Judul yang naik baris demi baris dari balik garis. Barisnya diukur dulu, sebab patahannya berbeda di tiap lebar layar. */
export function Headline({ parts, className }: { parts: string[]; className: string }) {
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    let line = -1,
      top = -Infinity;
    for (const part of title.current!.children as HTMLCollectionOf<HTMLElement>) {
      if (part.offsetTop > top + 8) {
        line++;
        top = part.offsetTop;
      }
      part.style.setProperty("--d", `${0.12 + line * 0.1}s`);
    }
  }, []);
  return (
    <h1 ref={title} className={className}>
      {parts.flatMap((part) => [
        <span key={part} className="line">
          <span>{part}</span>
        </span>,
        " ",
      ])}
    </h1>
  );
}
