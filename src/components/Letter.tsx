/** Huruf depan nama di lingkaran berwarna, untuk orang di luar data project. */
export const Letter = ({ name, color }: { name: string; color: string }) => <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full text-sm font-medium text-white" style={{ background: color }}>{name[0]?.toUpperCase()}</span>;
