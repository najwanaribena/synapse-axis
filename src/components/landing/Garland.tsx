import type { PointerEvent } from "react";

const items = ["suara", "obrolan", "dokumen", "slides", "setuju", "papan", "jadwal", "kunci", "cari"];
/** Lengkung rantai: 0 di kedua ujung, 1 di tengah. */
const sag = (x: number) => 1 - (2 * x - 1) ** 2;

/** Ayunan yang mereda, seperti gantungan yang tersenggol. */
const swing = (charm: Element | null | undefined, push: number, delay = 0) =>
  charm?.animate(
    Array.from({ length: 41 }, (_, i) => {
      const t = i / 40;
      return { rotate: `${push * Math.sin(t * Math.PI * 6) * (1 - t) ** 2}deg` };
    }),
    { duration: 2200, delay, composite: "add" },
  );

/** Terdorong searah gerakan mouse, dan tetangganya ikut goyang sedikit. */
function nudge({ currentTarget: charm, movementX }: PointerEvent<HTMLElement>) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Gantungan yang didorong ke kanan berputar berlawanan arah jarum jam, sebab porosnya di atas.
  const side = movementX < 0 ? 1 : -1,
    push = side * Math.min(38, 24 + Math.abs(movementX));
  swing(charm, push);
  swing(charm.previousElementSibling?.matches("span") ? charm.previousElementSibling : null, push * 0.35, 90);
  swing(charm.nextElementSibling, push * 0.35, 90);
}

/** Kalung berisi semua yang ada di Synapse, dengan tanda setuju di tengahnya. */
export const Garland = () => (
  <div
    aria-hidden
    className="garland relative left-1/2 aspect-[1100/330] w-full min-w-[52rem] max-w-[74rem] -translate-x-1/2"
  >
    <svg viewBox="0 0 1100 330" className="absolute inset-0 size-full">
      <path
        d="M0 16Q550 236 1100 16"
        fill="none"
        stroke="#c9cfdd"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray="0 7.5"
      />
    </svg>
    {items.map((name, i) => {
      const x = 0.075 + (i / (items.length - 1)) * 0.85;
      return (
        <span
          key={name}
          onPointerEnter={nudge}
          className="hang absolute w-[11.5%]"
          style={{ left: `${(x - 0.0575) * 100}%`, top: `${((16 + 110 * sag(x)) / 330) * 100}%` }}
        >
          <img
            src={`/charms/${name}.webp`}
            alt=""
            width="288"
            height="288"
            loading="lazy"
            className="charm -mt-[5%] w-full"
            style={{ animationDelay: `${i * -0.7}s` }}
          />
        </span>
      );
    })}
  </div>
);
