import { OwnCover } from "./PictureField";
import { type Block, blocks, hues, lookOf, mascots, type Org, type OrgLook, patterns } from "@/shared";
import type { ReactNode } from "react";
import { sendOrg } from "@/state/home";
import { Mascot } from "../Mascot";
import { hueNames } from "../tasks/meta";
import { Panel } from "./parts";

const patternNames = {
  titik: "Titik",
  garis: "Garis",
  lingkaran: "Lingkaran",
  kotak: "Kotak",
  polos: "Polos",
};
const mascotNames = { umum: "Synapse", penulis: "Penulis", desainer: "Desainer", reviewer: "Reviewer" };
const blockText: Record<Block, [string, string]> = {
  pengumuman: ["Pengumuman", "Kabar penting untuk semua orang"],
  grafik: ["Grafik", "Keadaan tugas dan yang selesai tiap minggu"],
  tenggat: ["Tenggat terdekat", "Tugas dari semua project yang segera jatuh tempo"],
  tautan: ["Tautan penting", "Halaman yang sering dibuka"],
  kegiatan: ["Kegiatan terbaru", "Yang baru dikerjakan tim"],
};

function Choices<T extends string>({
  label,
  name,
  value,
  items,
  onChange,
}: {
  label: string;
  name: string;
  value: T;
  items: { id: T; label: string; look: ReactNode }[];
  onChange: (id: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {items.map((i) => (
          <label
            key={i.id}
            className="cursor-pointer rounded-2xl border p-1.5 text-center text-sm hover:bg-muted has-checked:border-primary has-checked:bg-accent has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={value === i.id}
              onChange={() => onChange(i.id)}
            />
            {i.look}
            <span className="block pt-1">{i.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const Switch = ({
  label,
  text,
  checked,
  onChange,
}: {
  label: string;
  text: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) => (
  <li>
    <label className="flex cursor-pointer items-center gap-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        <span className="block text-sm text-muted-foreground">{text}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  </li>
);

/** Perubahannya langsung terlihat di sampul, jadi tidak ada tombol simpan. */
export function OrgLookPanels({ org }: { org: Org }) {
  const { cover } = org,
    look = lookOf(org),
    set = (patch: Partial<OrgLook>) =>
      void sendOrg(org.id, { type: "org.look", look: { ...look, ...patch } });
  const swatch = "block h-12 w-18 rounded-xl";
  return (
    <>
      <Panel id="sampul" title="Sampul" note="Pilihanmu langsung tersimpan dan terlihat oleh semua orang.">
        <OwnCover
          owner="orgs"
          of={org}
          label="Sampul organisasi"
          note={
            cover
              ? "Hapus gambarnya kalau mau memakai warna dan pola lagi."
              : "Pakai foto sendiri, atau pilih warna dan pola di bawah."
          }
        />
        {!cover && (
          <div className="mt-6 space-y-5">
            <Choices
              label="Warna"
              name="warna"
              value={look.hue}
              onChange={(hue) => set({ hue })}
              items={hues.map((id) => ({
                id,
                label: hueNames[id],
                look: <span className={`cover cover-polos hue-${id} ${swatch}`} />,
              }))}
            />
            <Choices
              label="Pola"
              name="pola"
              value={look.pattern}
              onChange={(pattern) => set({ pattern })}
              items={patterns.map((id) => ({
                id,
                label: patternNames[id],
                look: <span className={`cover cover-${id} hue-${look.hue} ${swatch}`} />,
              }))}
            />
            <Choices
              label="Karakter"
              name="karakter"
              value={look.mascot}
              onChange={(mascot) => set({ mascot })}
              items={[
                ...mascots.map((id) => ({
                  id: id as OrgLook["mascot"],
                  label: mascotNames[id],
                  look: <Mascot role={id} className="mx-auto size-12" />,
                })),
                {
                  id: "",
                  label: "Tidak ada",
                  look: <span className="grid h-12 w-18 place-items-center text-muted-foreground">–</span>,
                },
              ]}
            />
          </div>
        )}
      </Panel>
      <Panel id="bagian" title="Isi Ringkasan" note="Mengatur isi tab Ringkasan.">
        <ul className="-my-3 divide-y">
          {blocks.map((id) => (
            <Switch
              key={id}
              label={blockText[id][0]}
              text={blockText[id][1]}
              checked={!org.hidden?.includes(id)}
              onChange={(on) => void sendOrg(org.id, { type: "org.block", block: id, shown: on })}
            />
          ))}
        </ul>
      </Panel>
      <Panel id="izin" title="Izin">
        <ul className="-my-3 divide-y">
          <Switch
            label="Semua orang boleh membuat project"
            text="Kalau dimatikan, hanya Pemilik dan Admin yang boleh"
            checked={!!org.anyCreate}
            onChange={(anyCreate) => void sendOrg(org.id, { type: "org.rights", anyCreate })}
          />
          <Switch
            label="Semua orang boleh mengundang"
            text="Kalau dimatikan, hanya Pemilik dan Admin yang boleh"
            checked={!!org.anyInvite}
            onChange={(anyInvite) => void sendOrg(org.id, { type: "org.rights", anyInvite })}
          />
          <Switch
            label="Project baru terbuka untuk semua orang"
            text="Pilihan awal saat membuat project, dan masih bisa diganti"
            checked={!!org.openFirst}
            onChange={(openFirst) => void sendOrg(org.id, { type: "org.rights", openFirst })}
          />
        </ul>
      </Panel>
    </>
  );
}
