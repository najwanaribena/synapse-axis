import { useLightOnly } from "@/lib/theme";
import type { ReactNode } from "react";

/** Satu balok kerangka. Kilaunya memakai satu gerakan untuk seluruh layar, lihat .bone di index.css. */
const Bone = ({ className = "" }: { className?: string }) => <span className={`bone block rounded-md ${className}`} />;
const Lines = ({ widths, className = "h-3" }: { widths: string[]; className?: string }) => <span className="block space-y-2.5">{widths.map((w, i) => <Bone key={i} className={`${className} ${w}`} />)}</span>;

/** Baru terlihat setelah jeda singkat, supaya halaman yang cepat terbuka tidak berkedip. */
export function Loading({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return <div role="status" className={`skeleton-in ${className}`}><span className="sr-only">{label}</span><div aria-hidden className="contents">{children}</div></div>;
}

const Paragraph = ({ short }: { short?: boolean }) => <div><Bone className="mb-4 h-6 w-44" /><Lines widths={short ? ["w-full", "w-3/5"] : ["w-full", "w-[94%]", "w-[97%]", "w-2/3"]} className="h-3.5" /></div>;
export const DocBones = () => <div className="space-y-10"><Paragraph /><Paragraph short /><Paragraph /></div>;
export const SlideBones = () => (
  <div>
    <div className="flex aspect-video flex-col justify-center gap-5 rounded-md border p-[7%]"><Bone className="h-8 w-3/5" /><Lines widths={["w-4/5", "w-2/3", "w-3/4"]} className="h-4" /></div>
    <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <Bone key={i} className={`aspect-video ${i > 2 ? "max-sm:hidden" : ""}`} />)}</div>
  </div>
);
export const PreviewBones = () => <span className="block p-4"><Bone className="mb-3 h-3.5 w-24" /><Lines widths={["w-full", "w-11/12", "w-4/5"]} className="h-2" /></span>;

const HomeBones = () => (
  <div className="mx-auto max-w-3xl px-5 pt-[9vh] sm:px-8">
    <Bone className="mb-6 h-10 w-4/5 sm:w-[28rem]" />
    <div className="flex h-32 flex-col justify-between rounded-2xl border p-4"><Bone className="h-4 w-48" /><div className="flex justify-between"><Bone className="h-7 w-28" /><Bone className="size-8" /></div></div>
    <div className="mt-3 flex gap-2"><Bone className="h-8 w-32" /><Bone className="h-8 w-40" /></div>
    <Bone className="mt-12 mb-3 h-4 w-24" /><div className="grid overflow-hidden rounded-xl border sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className={`h-44 p-4 ${i ? "border-l max-sm:hidden" : ""}`}><Bone className="mb-4 size-6 rounded-full!" /><Lines widths={["w-1/2", "w-full", "w-4/5"]} /></div>)}</div>
    <Bone className="mt-12 mb-3 h-4 w-24" />
    <div className="grid gap-4 sm:grid-cols-2">{[0, 1].map((i) => <div key={i} className="rounded-xl border"><div className="h-36 border-b p-8"><Lines widths={["w-1/2", "w-full", "w-11/12", "w-3/4"]} /></div><div className="p-4"><Bone className="h-4 w-28" /></div></div>)}</div>
  </div>
);
const BoardBones = () => (
  <div className="mx-auto max-w-6xl px-5 pt-8 sm:px-10 md:pt-12">
    <Bone className="h-10 w-36" /><div className="mt-6 flex justify-between"><Bone className="h-9 w-52" /><Bone className="h-9 w-72 max-md:hidden" /></div>
    <div className="mt-4 grid grid-cols-[repeat(4,minmax(16rem,1fr))] gap-3 overflow-hidden md:grid-cols-4">{[3, 1, 2, 2].map((n, i) => <div key={i} className="space-y-2 rounded-xl border p-2 pb-10"><Bone className="m-1 mb-3 h-4 w-24" />{Array.from({ length: n }, (_, j) => <div key={j} className="rounded-md border p-3"><Lines widths={["w-4/5", "w-2/5"]} /></div>)}</div>)}</div>
  </div>
);
const PageBones = () => <div className="mx-auto max-w-3xl px-5 pt-8 sm:px-10 md:pt-12"><Bone className="h-10 w-4/5" /><div className="mt-5 mb-6 space-y-4 border-b pb-5">{["w-32", "w-24", "w-52"].map((w) => <div key={w} className="flex gap-8"><Bone className="h-4 w-20" /><Bone className={`h-4 ${w}`} /></div>)}</div><DocBones /></div>;

export function WorkspaceSkeleton({ view, notice }: { view?: string; notice?: string }) {
  return (
    <>
      {notice && <p role="status" className="absolute inset-x-0 top-0 z-10 bg-tag-red px-4 py-1.5 text-center text-sm text-tag-red-ink">{notice}</p>}
      <Loading label="Membuka project" className="flex h-dvh overflow-hidden">
        <div className="w-60 shrink-0 border-r bg-sidebar p-4 max-md:hidden">
          <div className="flex items-center gap-2.5"><Bone className="size-6 rounded-full!" /><Lines widths={["w-32", "w-20"]} className="h-2.5" /></div>
          <div className="mt-8 space-y-5">{["w-20", "w-14", "w-16", "w-20", "w-28"].map((w, i) => <div key={i} className="flex gap-2.5"><Bone className="size-4 rounded-sm" /><Bone className={`h-4 ${w}`} /></div>)}</div>
          <Bone className="mt-9 h-3 w-12" /><div className="mt-4 space-y-5">{["w-20", "w-28"].map((w) => <div key={w} className="flex gap-2.5"><Bone className="size-4 rounded-sm" /><Bone className={`h-4 ${w}`} /></div>)}</div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden"><div className="flex h-11 items-center justify-between px-4"><Bone className="h-4 w-44" /><Bone className="h-6 w-28" /></div>{!view || view === "beranda" ? <HomeBones /> : view === "tugas" ? <BoardBones /> : <PageBones />}</div>
      </Loading>
    </>
  );
}

export function LandingSkeleton() {
  useLightOnly();
  return (
  <Loading label="Membuka Synapse" className="hero-tint block h-dvh overflow-hidden">
    <div className="gutter"><div className="flex h-16 items-center justify-between"><Bone className="h-5 w-24" /><Bone className="h-9 w-28" /></div>
      <div className="grid items-center gap-x-6 gap-y-8 pt-6 lg:min-h-[calc(min(100svh,70rem)-4rem)] lg:grid-cols-[11fr_12fr] lg:pt-2 lg:pb-[clamp(4rem,20svh,14rem)]"><div className="flex flex-col max-lg:items-center"><Bone className="h-10 w-4/5 md:h-16" /><Bone className="mt-3 h-10 w-3/5 md:h-16" /><Bone className="mt-7 h-4 w-full max-w-md" /><Bone className="mt-2.5 h-4 w-2/3 max-w-sm" /><div className="mt-8 flex gap-3"><Bone className="h-12 w-32" /></div></div><div className="mx-auto flex aspect-[5/4] w-full max-w-[42rem] items-center max-lg:order-first"><Bone className="h-3/5 w-full rounded-3xl!" /></div></div>
    </div>
  </Loading>
  );
}

export const ProjectCardsSkeleton = () => (
  <Loading label="Memuat project" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {[0, 1, 2].map((i) => <div key={i} className={`rounded-xl border bg-card p-5 ${i ? "max-sm:hidden" : ""}`}><Bone className="mb-3 h-5 w-3/5" /><Lines widths={["w-full", "w-2/3"]} /><Bone className="mt-6 h-2.5 w-24" /><div className="mt-6 flex justify-between"><Bone className="size-6 rounded-full!" /><Bone className="h-3 w-20" /></div></div>)}
  </Loading>
);

/** Judul, keterangan, lalu beberapa kotak isian: untuk undangan dan pembuatan project. */
export const FormSkeleton = ({ label, fields = 0, className = "" }: { label: string; fields?: number; className?: string }) => (
  <Loading label={label} className={`block ${className}`}><Bone className="h-10 w-4/5" /><Bone className="mt-4 h-4 w-3/5" /><div className="mt-9 space-y-7">{Array.from({ length: fields }, (_, i) => <div key={i}><Bone className="mb-2.5 h-3.5 w-28" /><Bone className={i ? "h-24" : "h-10"} /></div>)}<Bone className="h-10 w-full" /></div></Loading>
);
