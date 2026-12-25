import type { CSSProperties } from "react";
import scenes from "./scenes.json";
import type { Mood } from "./Watchers";
import { useGaze } from "./useGaze";

export type SceneName = keyof typeof scenes;
interface Layer {
  name: string;
  move: string;
  box: number[];
  eyes: number[][];
}

/** Adegan 3D yang sudah dirender per lapisan oleh scenes3d.ts, jadi tiap agent bisa bergerak, melirik, dan menutup mata tanpa WebGL. */
export function Scene({ name, mood }: { name: SceneName; mood: Mood }) {
  const root = useGaze<HTMLDivElement>();
  const { size, layers } = scenes[name] as { size: number; layers: Layer[] };
  return (
    <div ref={root} aria-hidden data-mood={mood} className={`scene scene-${name}`}>
      {layers.map(({ name: part, move, box: [x0, y0, x1, y1], eyes }, i) => {
        const w = x1 - x0,
          h = y1 - y0,
          src = `/scenes/${name}/${part}`,
          image = (mood = "", className = "") => (
            <img
              src={`${src}${mood}.webp`}
              alt=""
              width={w}
              height={h}
              draggable={false}
              className={className}
            />
          );
        const place = {
          left: `${(x0 / size) * 100}%`,
          top: `${(y0 / size) * 100}%`,
          width: `${(w / size) * 100}%`,
          "--i": i,
        } as CSSProperties;
        return eyes.length ? (
          <div key={part} data-gaze className="scene-layer scene-actor" style={place}>
            <div className={`move-${move}`}>
              {image("", "face-open")}
              <svg viewBox={`0 0 ${w} ${h}`} className="face-open">
                {eyes.map(([x, y, rx, ry]) => (
                  <g
                    key={x}
                    className="pupil"
                    style={{ "--px": `${rx * 0.3}px`, "--py": `${ry * 0.34}px` } as CSSProperties}
                  >
                    <ellipse cx={x} cy={y} rx={rx * 0.6} ry={ry * 0.56} fill="#0b0b0f" />
                    <circle cx={x + rx * 0.2} cy={y - ry * 0.24} r={rx * 0.2} fill="#fff" />
                  </g>
                ))}
              </svg>
              {image("-merem", "face-shut")}
              {image("-senang", "face-cheer")}
            </div>
          </div>
        ) : (
          <div key={part} className="scene-layer" style={place}>
            <div className={move && `move-${move}`}>{image()}</div>
          </div>
        );
      })}
    </div>
  );
}
