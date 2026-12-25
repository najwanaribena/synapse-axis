import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/** Tautan dibuka di tab baru, supaya pekerjaan di Synapse tidak tertutup. */
export const linked: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
};
/** Teks Markdown dari dokumen atau agent. Gambar dari luar tidak dimuat, karena alamatnya bisa dipakai membocorkan isi project. */
export const Prose = ({ children, className = "" }: { children: string; className?: string }) => (
  <div className={`prose ${className}`}>
    <Markdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]} components={linked}>
      {children}
    </Markdown>
  </div>
);
