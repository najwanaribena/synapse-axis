import { ArrowUp } from "lucide-react";
import { type FormEvent, type ReactNode, type RefObject, useLayoutEffect, useState } from "react";
import { Dictate } from "./agent/Dictate";
import { Button } from "./ui/button";

interface Props {
  input: RefObject<HTMLTextAreaElement | null>;
  label: string;
  placeholder: string;
  sendLabel: string;
  text: string;
  onText: (text: string) => void;
  /** Kalau gagal terkirim, tulisannya dikembalikan ke kotak. */ onSend: (text: string) => Promise<boolean>;
  /** Tombol di sebelah kiri. */ left?: ReactNode;
  /** Keterangan di atas tulisan. */ top?: ReactNode;
  large?: boolean;
  voice?: boolean;
  /** Berkas yang ditempel atau dijatuhkan ke kotak ini. */ onFiles?: (files: File[]) => void;
}

/** Kotak untuk menulis ke agent dan ke tim. Satu baris selama tulisannya pendek, lalu tombolnya turun ke bawah saat tulisannya memanjang. */
export function PromptBox({
  input,
  label,
  placeholder,
  sendLabel,
  text,
  onText,
  onSend,
  left,
  top,
  large,
  voice,
  onFiles,
}: Props) {
  const [long, setLong] = useState(false),
    [listening, setListening] = useState(false),
    tall = large || long;
  // Setelah turun, tombolnya baru naik lagi saat kotaknya kosong, supaya tidak bolak-balik di tengah mengetik.
  useLayoutEffect(() => {
    if (!text) setLong(false);
    else if (input.current!.scrollHeight > 44) setLong(true);
  }, [text, input]);
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value) return;
    onText("");
    if (!(await onSend(value))) onText(value);
  };
  return (
    <form
      onSubmit={submit}
      onPaste={(e) => {
        const files = [...e.clipboardData.files];
        if (onFiles && files.length && !e.clipboardData.getData("text")) {
          e.preventDefault();
          onFiles(files);
        }
      }}
      onDragOver={onFiles && ((e) => e.preventDefault())}
      onDrop={
        onFiles &&
        ((e) => {
          e.preventDefault();
          const files = [...e.dataTransfer.files];
          if (files.length) onFiles(files);
        })
      }
      onMouseDown={(e) => {
        if (!(e.target as HTMLElement).closest("button, textarea")) {
          e.preventDefault();
          input.current?.focus();
        }
      }}
      className="@container cursor-text rounded-[1.75rem] border border-input bg-popover p-2 shadow-[0_2px_10px_#1415180d] transition-colors focus-within:border-foreground/30"
    >
      {top}
      <div
        className={`grid items-end gap-x-1 ${tall ? "grid-cols-[auto_1fr_auto]" : left ? "grid-cols-[auto_1fr_auto]" : "grid-cols-[1fr_auto]"}`}
      >
        <textarea
          ref={input}
          aria-label={label}
          rows={1}
          maxLength={4000}
          value={text}
          placeholder={listening ? "Silakan bicara…" : placeholder}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
          className={`field-sizing-content max-h-52 w-full min-w-0 resize-none bg-transparent text-base leading-6 outline-none placeholder:overflow-hidden placeholder:whitespace-nowrap placeholder:text-muted-foreground ${tall ? "col-span-full px-3 pt-1.5 pb-2" : `px-2 py-1.5 pointer-coarse:py-2 ${left ? "order-1" : "pl-3"}`} ${large ? "min-h-16" : ""}`}
        />
        <div className={`flex min-w-0 items-center ${tall ? "" : left ? "" : "hidden"}`}>{left}</div>
        <div className={`flex items-center gap-1 ${tall ? "col-start-3" : "order-2"}`}>
          {voice && <Dictate text={text} onText={onText} onListen={setListening} />}
          <Button type="submit" size="icon" aria-label={sendLabel} disabled={!text.trim()}>
            <ArrowUp />
          </Button>
        </div>
      </div>
    </form>
  );
}
