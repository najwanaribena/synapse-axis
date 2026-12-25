import type { AgentRole } from "@/shared";
import { useId } from "react";

/** Setiap peran agent punya bentuk dan warna sendiri, dari yang terang ke yang gelap. */
const looks: Record<AgentRole, { body: string; light: string; deep: string; eyes: number }> = {
  umum: {
    body: "M32 3c7 0 10 6 11 10 1 5 3 7 8 8 4 1 10 4 10 11s-6 10-10 11c-5 1-7 3-8 8-1 4-4 10-11 10s-10-6-11-10c-1-5-3-7-8-8-4-1-10-4-10-11s6-10 10-11c5-1 7-3 8-8 1-4 4-10 11-10Z",
    light: "#7f9bff",
    deep: "#1f3df0",
    eyes: 30,
  },
  penulis: {
    body: "M32 3c3 0 5 3 7 6 6 8 17 19 17 31a24 21 0 0 1-48 0C8 28 19 17 25 9c2-3 4-6 7-6Z",
    light: "#7be0ae",
    deep: "#149a62",
    eyes: 36,
  },
  desainer: {
    body: "M18 6h28c9 0 13 4 13 13v26c0 9-4 13-13 13H18C9 58 5 54 5 45V19C5 10 9 6 18 6Z",
    light: "#ffb0d2",
    deep: "#e04a8d",
    eyes: 30,
  },
  reviewer: { body: "M32 4a28 28 0 1 1 0 56 28 28 0 0 1 0-56Z", light: "#ffdc7a", deep: "#ee9a16", eyes: 30 },
};

/** Versi kecil karakter agent, dipakai sebagai avatar. */
export function Mascot({ role, className = "" }: { role: AgentRole; className?: string }) {
  const { body, light, deep, eyes } = looks[role];
  const id = useId();
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={className}>
      <defs>
        <radialGradient id={id} cx="0.34" cy="0.22" r="0.85">
          <stop stopColor={light} />
          <stop offset="1" stopColor={deep} />
        </radialGradient>
      </defs>
      <path d={body} fill={`url(#${id})`} />
      <ellipse
        cx="23"
        cy={eyes - 15}
        rx="7"
        ry="3"
        fill="#fff"
        opacity="0.45"
        transform={`rotate(-28 23 ${eyes - 15})`}
      />
      <g>
        <ellipse cx="23.5" cy={eyes} rx="6.3" ry="7.3" fill="#fff" />
        <ellipse cx="40.5" cy={eyes} rx="6.3" ry="7.3" fill="#fff" />
        <circle cx="24.3" cy={eyes + 0.6} r="3.5" fill="#0e0e10" />
        <circle cx="39.7" cy={eyes + 0.6} r="3.5" fill="#0e0e10" />
      </g>
      {role === "reviewer" && (
        <g fill="none" stroke="#0e0e10" strokeWidth="2.4" strokeLinecap="round">
          <circle cx="22.5" cy={eyes} r="9" />
          <circle cx="41.5" cy={eyes} r="9" />
          <path d="M31.4 29.4h1.2" />
        </g>
      )}
      <path
        d={`M28 ${eyes + 12.5}q4 3.8 8 0`}
        fill="none"
        stroke="#0e0e10"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
