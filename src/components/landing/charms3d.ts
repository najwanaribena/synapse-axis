import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ball, board, candy, ink, light, makeRenderer, white } from "./crew3d";

/** Bahan untuk /public/logo.png dan /public/charms. Tidak ikut dikirim ke pengunjung, hanya dipakai saat gambarnya dibuat ulang. */
type Point = [number, number];
const blue = "#1f45ff",
  green = "#0aa65f",
  pink = "#ff3f8f",
  yellow = "#ffc21a",
  violet = "#7a55ff";
const add = (
  g: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  g.add(m);
  return m;
};
const slab = (
  g: THREE.Group,
  w: number,
  h: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  d = 0.16,
  r = Math.min(w, h) / 2.05,
) => add(g, board(w, h, d, r, Math.min(0.06, r * 0.7)), material, x, y, z);
const line = (g: THREE.Group, points: Point[], r: number, material: THREE.Material, z = 0) =>
  points.slice(1).forEach(([x, y], i) => {
    const [a, b] = points[i],
      m = add(
        g,
        new THREE.CapsuleGeometry(r, Math.hypot(x - a, y - b), 12, 24),
        material,
        (a + x) / 2,
        (b + y) / 2,
        z,
      );
    m.rotation.z = Math.atan2(y - b, x - a) - Math.PI / 2;
  });

/** Satu sel saraf dengan ujung berwarna agent, dan satu sinyal yang sedang menyeberang celah sinapsis. */
function mark(g: THREE.Group) {
  const skin = candy(blue);
  g.add(ball(1.12, skin));
  for (const [angle, length, color] of [
    [0.62, 1.5, blue],
    [1.8, 1.95, "#04a45c"],
    [3, 1.95, "#ffb400"],
    [4.2, 1.95, "#ff3388"],
    [5.4, 1.95, blue],
  ] as const) {
    const arm = new THREE.Group(),
      points = Array.from({ length: 25 }, (_, i) => {
        const t = i / 24;
        return new THREE.Vector2(0.4 + 0.66 * (1 - t) ** 3 + 0.06 * t ** 4, 0.35 + (length - 0.35) * t);
      });
    add(arm, new THREE.LatheGeometry(points, 40), skin);
    const tip = ball(0.66, color === blue ? skin : candy(color));
    tip.position.y = length;
    arm.add(tip);
    arm.rotation.z = angle - Math.PI / 2;
    g.add(arm);
  }
  const signal = ball(0.46, candy("#ffb400"));
  signal.position.set(Math.cos(0.62) * 2.82, Math.sin(0.62) * 2.82, 0);
  g.add(signal);
}

const charms: Record<string, (g: THREE.Group) => void> = {
  logo: mark,
  obrolan: (g) => {
    slab(g, 2.3, 1.7, candy(blue), 0, 0, 0, 0.6, 0.6);
    const tail = add(g, new THREE.ConeGeometry(0.34, 0.8, 32), candy(blue), -0.6, -1, 0);
    tail.rotation.z = 2.75;
    for (const x of [-0.55, 0, 0.55]) {
      const dot = ball(0.19, white, [1, 1, 0.6]);
      dot.position.set(x, 0, 0.32);
      g.add(dot);
    }
  },
  dokumen: (g) => {
    slab(g, 1.8, 2.3, white, 0, 0, 0, 0.42, 0.3);
    slab(g, 0.85, 0.24, candy(blue), -0.25, 0.7, 0.24);
    for (const [w, y] of [
      [1.3, 0.22],
      [1.3, -0.18],
      [0.9, -0.58],
    ])
      slab(g, w, 0.17, candy("#b9c6ff"), (w - 1.3) / 2, y, 0.22);
  },
  pensil: (g) => {
    const p = new THREE.Group();
    add(p, new THREE.CylinderGeometry(0.36, 0.36, 1.5, 6), candy(yellow));
    add(p, new THREE.CylinderGeometry(0.36, 0.07, 0.62, 6), candy("#ffe0b5"), 0, -1.06);
    const tip = ball(0.13, ink);
    tip.position.y = -1.34;
    p.add(tip);
    add(p, new THREE.CylinderGeometry(0.38, 0.38, 0.16, 32), candy("#dfe4f2"), 0, 0.8);
    add(p, new THREE.CapsuleGeometry(0.33, 0.14, 12, 32), candy(pink), 0, 1);
    p.rotation.z = -0.35;
    g.add(p);
  },
  slides: (g) => {
    slab(g, 2.5, 1.75, candy(pink), 0, 0, 0, 0.46, 0.36);
    for (const [x, h] of [
      [-0.6, 0.55],
      [0, 0.85],
      [0.6, 1.15],
    ])
      slab(g, 0.36, h, white, x, h / 2 - 0.58, 0.26, 0.2, 0.12);
  },
  setuju: (g) => {
    const coin = add(g, new THREE.CapsuleGeometry(0.01, 0.01, 4, 8), white);
    g.remove(coin);
    slab(g, 2.5, 2.5, candy(green), 0, 0, 0, 0.55, 1.22);
    line(
      g,
      [
        [-0.58, -0.02],
        [-0.16, -0.46],
        [0.62, 0.44],
      ],
      0.17,
      white,
      0.32,
    );
  },
  papan: (g) => {
    slab(g, 2.35, 2, candy(violet), 0, 0, 0, 0.46, 0.36);
    for (const [x, h] of [
      [-0.68, 1.35],
      [0, 0.85],
      [0.68, 1.1],
    ])
      slab(g, 0.5, h, white, x, 0.68 - h / 2, 0.26, 0.18, 0.14);
  },
  jadwal: (g) => {
    slab(g, 2.1, 2.1, white, 0, 0, 0, 0.44, 0.36);
    slab(g, 2.12, 0.66, candy("#ff4b3e"), 0, 0.74, 0.03, 0.46, 0.3);
    for (let i = 0; i < 6; i++)
      slab(
        g,
        0.36,
        0.36,
        candy(i === 4 ? "#ff4b3e" : "#cfd6e6"),
        ((i % 3) - 1) * 0.56,
        i < 3 ? 0.06 : -0.52,
        0.23,
        0.14,
        0.1,
      );
  },
  suara: (g) => {
    const band = add(g, new THREE.TorusGeometry(1.02, 0.17, 24, 64, Math.PI), candy(green));
    band.scale.y = 1.08;
    for (const x of [-1.02, 1.02]) {
      const cup = ball(0.62, candy(green), [0.62, 1, 0.9]);
      cup.position.set(x, -0.3, 0);
      g.add(cup);
      const pad = ball(0.5, white, [0.5, 1, 0.9]);
      pad.position.set(x * 0.76, -0.3, 0);
      g.add(pad);
    }
  },
  cari: (g) => {
    add(g, new THREE.TorusGeometry(0.8, 0.2, 24, 64), candy(yellow), -0.3, 0.35, 0);
    const glass = ball(0.74, candy("#cfe0ff"), [1, 1, 0.22]);
    glass.position.set(-0.3, 0.35, 0);
    g.add(glass);
    line(
      g,
      [
        [0.36, -0.31],
        [1.05, -1],
      ],
      0.24,
      candy(yellow),
    );
  },
  kunci: (g) => {
    add(g, new THREE.TorusGeometry(0.52, 0.16, 24, 48, Math.PI), candy("#dfe4f2"), 0, 0.62, 0);
    for (const x of [-0.52, 0.52])
      add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.4, 24), candy("#dfe4f2"), x, 0.45, 0);
    slab(g, 1.85, 1.45, candy("#ff8a1f"), 0, -0.4, 0, 0.6, 0.36);
    const hole = ball(0.2, ink, [1, 1, 0.5]);
    hole.position.set(0, -0.28, 0.3);
    g.add(hole);
    slab(g, 0.17, 0.5, ink, 0, -0.52, 0.29, 0.1);
  },
};
/** Isi /public/studio.bin: enam sisi, masing-masing 64, 32, 16, dan 8 px, dengan format RGB9E5. */
export function bakeStudio() {
  const renderer = makeRenderer(),
    maker = new THREE.PMREMGenerator(renderer),
    gl = renderer.getContext() as WebGL2RenderingContext;
  (maker as unknown as { _setSize(): void; _cubeSize: number })._setSize = function () {
    this._cubeSize = 64;
  };
  const target = maker.fromScene(new RoomEnvironment(), 0.04),
    texture = (renderer.properties.get(target.texture) as { __webglTexture: WebGLTexture }).__webglTexture,
    out: number[] = [];
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  for (let face = 0; face < 6; face++)
    for (const [level, size] of [64, 32, 16, 8].entries()) {
      const px = new Float32Array(size * size * 4);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_CUBE_MAP_POSITIVE_X + face,
        texture,
        level,
      );
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.FLOAT, px);
      if (gl.getError()) throw new Error("gagal membaca pantulan");
      for (let i = 0; i < px.length; i += 4) {
        const c = [px[i], px[i + 1], px[i + 2]],
          top = Math.max(...c, 2 ** -16);
        let e = Math.floor(Math.log2(top)) + 16;
        if (Math.round(top / 2 ** (e - 24)) > 511) e++;
        const [r, g, b] = c.map((v) => Math.round(v / 2 ** (e - 24)));
        out.push(((e << 27) | (b << 18) | (g << 9) | r) >>> 0);
      }
    }
  renderer.dispose();
  return Array.from(new Uint8Array(new Uint32Array(out).buffer));
}
export const names = Object.keys(charms);

/** `hung` menambahkan cincin perak di atasnya supaya bisa digantung di rantai. */
export async function charm(name: string, size: number, hung: boolean) {
  const renderer = makeRenderer(),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(18, 1, 0.1, 60),
    root = new THREE.Group(),
    g = new THREE.Group();
  renderer.setSize(size, size);
  await light(scene);
  charms[name](g);
  root.add(g);
  scene.add(root);
  const box = new THREE.Box3().setFromObject(g),
    middle = box.getCenter(new THREE.Vector3()),
    extent = box.getSize(new THREE.Vector3()),
    fit = (hung ? 2.3 : 2.75) / Math.max(extent.x, extent.y);
  g.scale.setScalar(fit);
  g.position.set(-middle.x * fit, hung ? 1.02 - box.max.y * fit : -middle.y * fit, 0);
  if (hung) {
    const silver = new THREE.MeshStandardMaterial({ color: "#eef1f8", metalness: 1, roughness: 0.18 });
    add(
      root,
      new THREE.TorusGeometry(0.17, 0.045, 16, 40),
      silver,
      name === "pensil" ? 0.36 * fit : name === "logo" ? -0.2 : 0,
      1.17,
      0,
    );
  }
  root.rotation.set(0.1, name === "logo" ? -0.2 : -0.32, 0);
  camera.position.set(0, 0, 9.6);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL(hung ? "image/webp" : "image/png", 0.9);
  renderer.dispose();
  return url;
}
