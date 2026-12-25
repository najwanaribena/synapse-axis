import type { AgentRole } from "@/shared";
import type { CSSProperties } from "react";
import { useGaze } from "./useGaze";

export type Mood = "calm" | "hide" | "glad";
type Eye = [x: number, y: number, rx: number, ry: number];

/** Letak mata pada gambar di public/crew (360 x 360), dan warna badan untuk kelopaknya. */
const crew: { role: AgentRole; lid: [string, string]; eyes: [Eye, Eye] }[] = [
  {
    role: "penulis",
    lid: ["#1abb6b", "#119755"],
    eyes: [
      [118, 198, 26, 36],
      [200, 199.5, 30, 36.5],
    ],
  },
  {
    role: "desainer",
    lid: ["#f64a8c", "#f43f84"],
    eyes: [
      [129.5, 180.5, 29.5, 34.5],
      [203.5, 181, 30.5, 35],
    ],
  },
  {
    role: "umum",
    lid: ["#394bf4", "#394bf4"],
    eyes: [
      [133, 179, 29, 34],
      [205.5, 180, 29.5, 34],
    ],
  },
  {
    role: "reviewer",
    lid: ["#f6be45", "#f0b42a"],
    eyes: [
      [118, 184, 29, 35],
      [196, 185, 32, 37],
    ],
  },
];

/** Para agent melirik ke kursor atau kolom yang sedang diisi, dan menutup mata saat kata sandi diketik. */
export function Watchers({ mood, className = "" }: { mood: Mood; className?: string }) {
  const root = useGaze<HTMLDivElement>();
  return (
    <div ref={root} aria-hidden data-mood={mood} className={`watchers ${className}`}>
      {crew.map(({ role, lid, eyes }, i) => (
        <div key={role} data-gaze className="watcher" style={{ "--i": i } as CSSProperties}>
          <img src={`/crew/${role}.webp`} alt="" width="360" height="360" className="face-open" />
          <svg viewBox="0 0 360 360" className="face-open">
            <defs>
              <linearGradient id={`lid-${role}`} x2="0" y2="1">
                <stop stopColor={lid[0]} />
                <stop offset="1" stopColor={lid[1]} />
              </linearGradient>
            </defs>
            {eyes.map(([x, y, rx, ry]) => (
              <g key={x}>
                <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#fdfdff" />
                <g className="pupil" style={{ "--px": "9px", "--py": "12px" } as CSSProperties}>
                  <ellipse cx={x} cy={y} rx={rx * 0.62} ry={ry * 0.56} fill="#0b0b0f" />
                  <circle cx={x + 5} cy={y - 8} r="5.5" fill="#fff" />
                </g>
                <g className="face-lid">
                  <ellipse cx={x} cy={y} rx={rx + 3} ry={ry + 2.5} fill={`url(#lid-${role})`} />
                  <path
                    d={`M${x - rx * 0.7} ${y + 4}q${rx * 0.7} 15 ${rx * 1.4} 0`}
                    fill="none"
                    stroke="#0b0b0f"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                </g>
              </g>
            ))}
          </svg>
          <img src={`/crew/${role}-senang.webp`} alt="" width="360" height="360" className="face-cheer" />
        </div>
      ))}
    </div>
  );
}
