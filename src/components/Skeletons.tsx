import { useAppLook, useLightOnly } from "@/lib/theme";
import type { ReactNode } from "react";

/** Satu balok kerangka. Kilaunya memakai satu gerakan untuk seluruh layar, lihat .bone di index.css. */
const Bone = ({ className = "" }: { className?: string }) => (
  <span className={`bone block rounded-md ${className}`} />
);
const Lines = ({ widths, className = "h-3" }: { widths: string[]; className?: string }) => (
  <span className="block space-y-2.5">
    {widths.map((w, i) => (
      <Bone key={i} className={`${className} ${w}`} />
    ))}
  </span>
);

/** Baru terlihat setelah jeda singkat, supaya halaman yang cepat terbuka tidak berkedip. */
export function Loading({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className={`skeleton-in ${className}`}>
      <span className="sr-only">{label}</span>
      <div aria-hidden className="contents">
        {children}
      </div>
    </div>
  );
}

const Paragraph = ({ short }: { short?: boolean }) => (
  <div>
    <Bone className="mb-4 h-6 w-44" />
    <Lines
      widths={short ? ["w-full", "w-3/5"] : ["w-full", "w-[94%]", "w-[97%]", "w-2/3"]}
      className="h-3.5"
    />
  </div>
);
export const DocBones = () => (
  <div className="space-y-10">
    <Paragraph />
    <Paragraph short />
    <Paragraph />
  </div>
);
export const SlideBones = () => (
  <div>
    <div className="flex aspect-video flex-col justify-center gap-5 rounded-md border p-[7%]">
      <Bone className="h-8 w-3/5" />
      <Lines widths={["w-4/5", "w-2/3", "w-3/4"]} className="h-4" />
    </div>
    <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-5">
      {[0, 1, 2, 3, 4].map((i) => (
        <Bone key={i} className={`aspect-video ${i > 2 ? "max-sm:hidden" : ""}`} />
      ))}
    </div>
  </div>
);
export const PreviewBones = () => (
  <span className="block p-4">
    <Bone className="mb-3 h-3.5 w-24" />
    <Lines widths={["w-full", "w-11/12", "w-4/5"]} className="h-2" />
  </span>
);

const Title = () => (
  <>
    <Bone className="h-8 w-36" />
    <Bone className="mt-2.5 h-4 w-64 max-w-full" />
  </>
);
const HomeBones = () => (
  <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-8 md:pt-8">
    <div className="tint-blue rounded-[1.5rem] p-6">
      <Bone className="h-8 w-60" />
      <Bone className="mt-3 h-4 w-72 max-w-full" />
      <div className="mt-6 h-28 rounded-2xl bg-popover" />
      <div className="mt-3 flex gap-2">
        <Bone className="h-8 w-28 rounded-full!" />
        <Bone className="h-8 w-36 rounded-full!" />
      </div>
    </div>
    <div className="mt-8 grid gap-6 lg:grid-cols-[3fr_2fr]">
      <div>
        <Bone className="mb-3 h-5 w-32" />
        <div className="tile divide-y">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex h-16 items-center gap-3 px-4">
              <Bone className="size-8 rounded-full!" />
              <Lines widths={["w-40", "w-24"]} />
            </div>
          ))}
        </div>
      </div>
      <div>
        <Bone className="mb-3 h-5 w-20" />
        <div className="tile p-4">
          <Lines widths={["w-1/2", "w-1/3", "w-full"]} />
        </div>
      </div>
    </div>
  </div>
);
const TaskBones = ({ view }: { view: string }) => (
  <div className="mx-auto max-w-[84rem] px-4 pt-6 sm:px-8 md:pt-8">
    <Title />
    <Bone className="mt-6 mb-4 h-10 w-60 rounded-full!" />
    {view === "tugas" ? (
      <div className="flex gap-3 overflow-hidden">
        {[3, 2, 1, 3].map((n, i) => (
          <div
            key={i}
            className="w-[80vw] max-w-xs shrink-0 space-y-2.5 rounded-2xl bg-muted p-2 pb-8 sm:w-auto sm:max-w-none sm:min-w-52 sm:flex-1"
          >
            <Bone className="m-2 h-4 w-24" />
            {Array.from({ length: n }, (_, j) => (
              <div key={j} className="tile p-3">
                <Lines widths={["w-1/2", "w-4/5", "w-2/5"]} />
              </div>
            ))}
          </div>
        ))}
      </div>
    ) : (
      <div className="tile divide-y">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex h-12 items-center gap-3 px-4">
            <Bone className="size-3 rounded-full!" />
            <Bone className={`h-4 ${["w-48", "w-36", "w-56"][i % 3]}`} />
          </div>
        ))}
      </div>
    )}
  </div>
);
const CardBones = () => (
  <div className="mx-auto max-w-[84rem] px-4 pt-6 sm:px-8 md:pt-8">
    <Title />
    <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="tile p-5">
          <Lines widths={["w-1/2", "w-full", "w-4/5", "w-2/3"]} />
        </div>
      ))}
    </div>
  </div>
);
const PageBones = () => (
  <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-8 md:pt-8">
    <Title />
    <div className="mt-8">
      <DocBones />
    </div>
  </div>
);
const ThreadBones = () => (
  <div className="flex h-full">
    <div className="w-68 shrink-0 space-y-6 border-r p-5 max-lg:hidden">
      {[0, 1, 2, 3].map((i) => (
        <Lines key={i} widths={["w-4/5", "w-1/3"]} />
      ))}
    </div>
    <div className="flex-1 space-y-8 p-6">
      {[0, 1, 2].map((i) => (
        <div key={i} className="mx-auto flex max-w-3xl gap-3">
          <Bone className="size-8 shrink-0 rounded-full!" />
          <span className="flex-1">
            <Lines widths={["w-24", "w-full", "w-2/3"]} />
          </span>
        </div>
      ))}
    </div>
  </div>
);
const cards = ["dokumen", "daftar-agent", "otomatis", "catatan", "laporan"];

export function WorkspaceSkeleton({ view = "beranda", notice }: { view?: string; notice?: string }) {
  useAppLook();
  return (
    <>
      {notice && (
        <p
          role="status"
          className="absolute inset-x-0 top-0 z-10 bg-tag-red px-4 py-1.5 text-center text-sm text-tag-red-ink"
        >
          {notice}
        </p>
      )}
      <Loading label="Membuka project" className="flex h-dvh overflow-hidden md:gap-1 md:p-2 md:pl-0">
        <div className="w-60 shrink-0 p-5 max-md:hidden">
          <div className="flex items-center gap-2.5">
            <Bone className="size-9" />
            <Lines widths={["w-28", "w-20"]} />
          </div>
          <div className="mt-9 space-y-6">
            {["w-20", "w-14", "w-20", "w-14", "w-16", "w-20"].map((w, i) => (
              <div key={i} className="flex gap-3">
                <Bone className="size-4.5" />
                <Bone className={`h-4.5 ${w}`} />
              </div>
            ))}
          </div>
        </div>
        <div className="min-w-0 flex-1 overflow-hidden bg-background md:rounded-[1.25rem] md:border">
          <div className="flex h-14 items-center justify-between border-b px-4">
            <Bone className="h-8 w-44 rounded-full!" />
            <Bone className="h-8 w-28 rounded-full!" />
          </div>
          {view === "beranda" ? (
            <HomeBones />
          ) : ["agent", "obrolan"].includes(view) ? (
            <ThreadBones />
          ) : ["tugas", "rencana", "jadwal"].includes(view) ? (
            <TaskBones view={view} />
          ) : cards.includes(view) ? (
            <CardBones />
          ) : (
            <PageBones />
          )}
        </div>
      </Loading>
    </>
  );
}

export function LandingSkeleton() {
  useLightOnly();
  return (
    <Loading label="Membuka Synapse" className="hero-tint block h-dvh overflow-hidden">
      <div className="gutter">
        <div className="flex h-16 items-center justify-between">
          <Bone className="h-5 w-24" />
          <Bone className="h-9 w-28" />
        </div>
        <div className="grid items-center gap-x-6 gap-y-8 pt-6 lg:min-h-[calc(min(100svh,70rem)-4rem)] lg:grid-cols-[11fr_12fr] lg:pt-2 lg:pb-[clamp(4rem,20svh,14rem)]">
          <div className="flex flex-col max-lg:items-center">
            <Bone className="h-10 w-4/5 md:h-16" />
            <Bone className="mt-3 h-10 w-3/5 md:h-16" />
            <Bone className="mt-7 h-4 w-full max-w-md" />
            <Bone className="mt-2.5 h-4 w-2/3 max-w-sm" />
            <div className="mt-8 flex gap-3">
              <Bone className="h-12 w-32" />
              <Bone className="h-12 w-28" />
            </div>
          </div>
          <div className="mx-auto flex aspect-[5/4] w-full max-w-[42rem] items-center max-lg:order-first">
            <Bone className="h-3/5 w-full rounded-3xl!" />
          </div>
        </div>
      </div>
    </Loading>
  );
}

export const ProjectCardsSkeleton = () => (
  <Loading label="Memuat project" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {[0, 1, 2].map((i) => (
      <div key={i} className={`tile p-5 ${i ? "max-sm:hidden" : ""}`}>
        <Bone className="mb-3 h-5 w-3/5" />
        <Lines widths={["w-full", "w-2/3"]} />
        <Bone className="mt-6 h-2.5 w-24" />
        <div className="mt-6 flex justify-between">
          <Bone className="size-6 rounded-full!" />
          <Bone className="h-3 w-20" />
        </div>
      </div>
    ))}
  </Loading>
);

/** Judul, keterangan, lalu beberapa kotak isian: untuk undangan dan pembuatan project. */
export const FormSkeleton = ({
  label,
  fields = 0,
  className = "",
}: {
  label: string;
  fields?: number;
  className?: string;
}) => (
  <Loading label={label} className={`block ${className}`}>
    <Bone className="h-10 w-4/5" />
    <Bone className="mt-4 h-4 w-3/5" />
    <div className="mt-9 space-y-7">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i}>
          <Bone className="mb-2.5 h-3.5 w-28" />
          <Bone className={i ? "h-24" : "h-10"} />
        </div>
      ))}
      <Bone className="h-10 w-full" />
    </div>
  </Loading>
);
