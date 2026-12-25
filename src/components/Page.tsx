import type { ReactNode } from "react";

/** Kerangka halaman: judul, satu kalimat penjelas, lalu tombol utama di kanan. */
export function Page({
  title,
  note,
  properties,
  actions,
  wide,
  children,
}: {
  title: string;
  note?: ReactNode;
  properties?: [string, ReactNode][];
  actions?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`page mx-auto px-4 pt-6 pb-16 sm:px-8 md:pt-8 ${wide ? "max-w-[84rem]" : "max-w-3xl"}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] leading-tight text-balance">{title}</h1>
          {note && <p className="mt-1 text-[0.9375rem] text-pretty text-muted-foreground">{note}</p>}
        </div>
        {actions}
      </div>
      {properties && (
        <dl className="mt-4 border-b pb-4 text-sm">
          {properties.map(([label, value]) => (
            <div key={label} className="flex min-h-8 items-baseline gap-2 py-1">
              <dt className="w-28 shrink-0 text-muted-foreground sm:w-32">{label}</dt>
              <dd className="flex min-w-0 flex-wrap items-center gap-1.5">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-5">{children}</div>
    </div>
  );
}

/** Pindah antar tampilan dari data yang sama. Tiap tampilan punya alamat sendiri, jadi tombol kembali di browser tetap bekerja. */
export function ViewTabs({
  label,
  items,
  value,
  onView,
}: {
  label: string;
  items: [string, string][];
  value: string;
  onView: (id: string) => void;
}) {
  return (
    <nav aria-label={label} className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-muted p-1">
      {items.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-current={value === id ? "page" : undefined}
          onClick={() => onView(id)}
          className="h-8 shrink-0 rounded-full px-4 text-sm font-medium text-muted-foreground max-sm:px-2.5 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-sm pointer-coarse:h-10"
        >
          {name}
        </button>
      ))}
    </nav>
  );
}

/** Halaman kosong selalu menjelaskan isinya dan menawarkan satu langkah pertama. */
export function Empty({
  title,
  text,
  face,
  children,
}: {
  title: string;
  text: string;
  face?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed px-6 py-10 text-center">
      {face}
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 mb-4 max-w-sm text-[0.9375rem] text-pretty text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}
