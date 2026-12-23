import type { ReactNode } from "react";

/** Kerangka halaman: judul besar, lalu baris properti. */
export function Page({ title, properties, actions, wide, children }: { title: string; properties?: [string, ReactNode][]; actions?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`page mx-auto px-5 pt-8 pb-24 sm:px-10 md:pt-12 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-medium tracking-[-0.022em] text-balance md:text-4xl">{title}</h1>
        {actions}
      </div>
      {properties && (
        <dl className="mt-4 border-b pb-4 text-sm">
          {properties.map(([label, value]) => (
            <div key={label} className="flex min-h-8 items-baseline gap-2 py-1"><dt className="w-28 shrink-0 text-muted-foreground sm:w-32">{label}</dt><dd className="flex min-w-0 flex-wrap items-center gap-1.5">{value}</dd></div>
          ))}
        </dl>
      )}
      <div className="mt-6">{children}</div>
    </div>
  );
}
