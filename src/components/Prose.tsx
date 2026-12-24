import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Teks Markdown dari dokumen atau agent. Gambar dari luar tidak dimuat, karena alamatnya bisa dipakai membocorkan isi project. */
export const Prose = ({ children, className = "" }: { children: string; className?: string }) => <div className={`prose ${className}`}><Markdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]}>{children}</Markdown></div>;
