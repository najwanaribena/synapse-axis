import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { AgentRole } from "@/shared";
import { ball, build, candy, ink, light, makeRenderer } from "../landing/crew3d";

/** Bahan untuk /public/scenes dan scenes.json. Tidak ikut dikirim ke pengunjung, hanya dipakai saat gambarnya dibuat ulang. */
type V3 = [number, number, number];
type Actor = ReturnType<typeof build>;
interface Layer {
  name: string;
  group: THREE.Group;
  move: string;
  actor?: Actor;
  /** Benda yang menutupi lapisan ini walau digambar lebih dulu. */ behind?: THREE.Group;
}
const blue = "#1f45ff",
  green = "#0aa65f",
  pink = "#ff3f8f",
  yellow = "#ffc21a",
  violet = "#7a55ff",
  orange = "#ff8a1f";
const TAU = Math.PI * 2;
const add = (
  g: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  at: V3 = [0, 0, 0],
  turn: V3 = [0, 0, 0],
) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at);
  m.rotation.set(...turn);
  g.add(m);
  return m;
};
const box = (w: number, h: number, d: number, r = 0.08) =>
  new RoundedBoxGeometry(w, h, d, 6, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const rod = (g: THREE.Object3D, a: V3, b: V3, r: number, material: THREE.Material) => {
  const from = new THREE.Vector3(...a),
    to = new THREE.Vector3(...b),
    m = add(g, new THREE.CapsuleGeometry(r, from.distanceTo(to), 8, 20), material);
  m.position.copy(from).lerp(to, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  return m;
};
const rope = (g: THREE.Object3D, points: V3[], r: number, material: THREE.Material) =>
  add(
    g,
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 80, r, 12),
    material,
  );
const wobble = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

let shade: THREE.Texture | undefined;
function shadow(g: THREE.Object3D, w: number, d: number, at: V3, strength = 0.8) {
  if (!shade) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const pen = c.getContext("2d")!,
      f = pen.createRadialGradient(64, 64, 4, 64, 64, 62);
    f.addColorStop(0, "rgba(20,30,90,.6)");
    f.addColorStop(1, "rgba(20,30,90,0)");
    pen.fillStyle = f;
    pen.fillRect(0, 0, 128, 128);
    shade = new THREE.CanvasTexture(c);
  }
  add(
    g,
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, opacity: strength }),
    at,
    [-Math.PI / 2, 0, 0],
  );
}

/** Satu agent dengan posisi, arah, dan tangan yang diatur. `bare` melepas pensil atau kuas bawaannya. */
function pose(
  role: AgentRole,
  at: V3,
  {
    size = 1,
    yaw = 0,
    tilt = 0,
    hands,
    bare = false,
  }: { size?: number; yaw?: number; tilt?: number; hands?: [V3, V3]; bare?: boolean },
) {
  const actor = build(role),
    group = new THREE.Group();
  group.add(actor.root);
  group.position.set(...at);
  group.scale.setScalar(size);
  group.rotation.set(0, yaw, tilt, "YXZ");
  if (bare) for (const extra of actor.hands[1].children.slice(1)) actor.hands[1].remove(extra);
  hands?.forEach((p, i) => actor.hands[i].position.set(...p));
  return { actor, group };
}
function pencil(length: number, r = 0.1) {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(r, r, length, 24), candy("#ffc93c"));
  add(
    g,
    new THREE.ConeGeometry(r, r * 2.6, 24),
    candy("#ffe2b8"),
    [0, -length / 2 - r * 1.3, 0],
    [Math.PI, 0, 0],
  );
  add(g, new THREE.ConeGeometry(r * 0.42, r * 1.1, 16), ink, [0, -length / 2 - r * 2.15, 0], [Math.PI, 0, 0]);
  add(g, new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.12, 24), candy("#dfe4f2"), [0, length / 2, 0]);
  add(g, new THREE.CapsuleGeometry(r, 0.1, 8, 24), candy("#ff7d9c"), [0, length / 2 + 0.12, 0]);
  return g;
}
function backpack(color: string, roll: string) {
  const g = new THREE.Group();
  add(g, box(1.45, 1.55, 0.75, 0.3), candy(color), [0, 1.2, -1.12]);
  add(g, box(1, 0.6, 0.3, 0.14), candy(color), [0, 0.92, -1.55]);
  add(g, new THREE.CapsuleGeometry(0.27, 1.5, 12, 28), candy(roll), [0, 2.2, -1.1], [0, 0, Math.PI / 2]);
  for (const x of [-0.45, 0.45])
    add(g, new THREE.TorusGeometry(0.285, 0.05, 12, 32), ink, [x, 2.2, -1.1], [0, Math.PI / 2, 0]);
  return g;
}
function beanie(color: string, y: number, r = 0.78) {
  const g = new THREE.Group(),
    cap = add(g, new THREE.SphereGeometry(r, 40, 24, 0, TAU, 0, Math.PI / 2), candy(color), [0, y, 0]);
  cap.scale.y = 0.85;
  add(g, new THREE.TorusGeometry(r * 0.98, 0.13, 16, 48), candy("#fff"), [0, y, 0], [Math.PI / 2, 0, 0]);
  const pom = ball(0.2, candy("#fff"));
  pom.position.set(0, y + r * 0.92, 0);
  g.add(pom);
  return g;
}
const cloud = (at: V3, s: number) => {
  const g = new THREE.Group(),
    fluff = new THREE.MeshPhysicalMaterial({
      color: "#fff",
      roughness: 0.55,
      clearcoat: 0.4,
      emissive: "#dfe6ff",
      emissiveIntensity: 0.22,
    });
  for (const [x, y, r] of [
    [-1, 0, 0.55],
    [-0.3, 0.32, 0.75],
    [0.55, 0.15, 0.62],
    [1.15, -0.06, 0.42],
  ]) {
    const m = ball(r, fluff, [1, 0.86, 0.8]);
    m.position.set(x, y, 0);
    g.add(m);
  }
  g.position.set(...at);
  g.scale.setScalar(s);
  return g;
};

/** Daftar: mendaki gunung. Puncaknya sudah dicapai Synapse, yang lain menyusul. */
function climb(): Layer[] {
  const back = new THREE.Group(),
    rock = candy("#7088ff"),
    pale = candy("#9db0ff"),
    snow = new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: 0.42, clearcoat: 0.6 });
  const H = 7.4,
    ridge = (a: number, t: number) => 1 + 0.13 * Math.cos(3 * a + 0.6 + t) + 0.06 * Math.cos(5 * a - t * 2.4);
  /** t = 0 di puncak, 1 di kaki. */
  const mountain = (
    g: THREE.Object3D,
    material: THREE.Material,
    height: number,
    wide: number,
    at: V3,
    to: (a: number) => number,
    puff = 0,
  ) => {
    const N = 120,
      M = 48,
      p: number[] = [],
      index: number[] = [];
    for (let j = 0; j <= M; j++)
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * TAU,
          k = j / M,
          t = k * to(a),
          r =
            (0.55 * Math.min(1, t * 14) + wide * t ** 1.12) * ridge(a, t * 2) +
            puff * Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 0.35;
        p.push(Math.cos(a) * r, height * (1 - t) + puff * (1 - k) * 0.8 + (j ? 0 : 0), Math.sin(a) * r);
      }
    for (let j = 0; j < M; j++)
      for (let i = 0; i < N; i++) {
        const q = j * (N + 1) + i;
        index.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return add(g, geo, material, at);
  };
  const line = (depth: number) => (a: number) => depth + 0.07 * Math.sin(5 * a) + 0.05 * Math.sin(9 * a + 1);
  mountain(back, pale, 4.6, 2, [-2.95, 0, -2.2], () => 1);
  mountain(back, snow, 4.6, 2, [-2.95, 0, -2.2], line(0.3), 0.12);
  mountain(back, pale, 3.7, 1.75, [3.25, 0, -1.7], () => 1);
  mountain(back, snow, 3.7, 1.75, [3.25, 0, -1.7], line(0.28), 0.12);
  mountain(back, rock, H, 3.5, [0, 0, 0], () => 1);
  mountain(back, snow, H, 3.5, [0, 0, 0], line(0.33), 0.14);
  // Tanah berumput dan pijakan batu.
  const land = add(back, new THREE.CylinderGeometry(5.7, 5.35, 0.55, 96), candy("#35c987"), [0, -0.3, 0]);
  land.scale.z = 0.84;
  const rim = add(
    back,
    new THREE.TorusGeometry(5.62, 0.2, 20, 120),
    candy("#35c987"),
    [0, -0.13, 0],
    [Math.PI / 2, 0, 0],
  );
  rim.scale.y = 0.84;
  shadow(back, 12.9, 10, [0, -0.62, 0.3]);
  const ledge = (x: number, y: number, z: number, r: number) => {
    const m = add(back, new THREE.SphereGeometry(r, 48, 24), pale, [x, y - 0.24, z]);
    m.scale.set(1, 0.3, 0.82);
    const top = add(back, new THREE.SphereGeometry(r * 0.94, 48, 24), snow, [x, y - 0.16, z]);
    top.scale.set(1, 0.2, 0.82);
  };
  ledge(-1.6, 3.75, 1.5, 1.25);
  for (const [x, z, s] of [
    [-4.5, 1.5, 1],
    [-3.75, 2.6, 0.72],
    [4.55, 1.3, 1.1],
    [3.8, 2.6, 0.78],
    [4.9, 0, 0.8],
  ]) {
    const tree = new THREE.Group();
    add(tree, new THREE.CylinderGeometry(0.13, 0.16, 0.5, 16), candy("#b8754a"), [0, 0.2, 0]);
    for (const [y, r] of [
      [0.75, 0.62],
      [1.2, 0.48],
      [1.62, 0.33],
    ])
      add(tree, new THREE.ConeGeometry(r, 0.85, 32), candy("#0aa65f"), [0, y, 0]);
    tree.position.set(x, 0, z);
    tree.scale.setScalar(s);
    back.add(tree);
  }
  for (const [x, z, r] of [
    [2.4, 3.6, 0.34],
    [2.95, 3.4, 0.22],
    [-3, 3.5, 0.24],
  ]) {
    const stone = ball(r, pale, [1.2, 0.8, 1]);
    stone.position.set(x, 0.12, z);
    back.add(stone);
  }

  // Bendera di puncak menjadi lapisan sendiri supaya bisa berkibar.
  const flag = new THREE.Group();
  rod(flag, [0.98, H - 0.3, 0.1], [0.98, H + 2.75, 0.1], 0.065, candy("#fff"));
  const cloth = new THREE.PlaneGeometry(1.75, 1.05, 60, 10),
    cp = cloth.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const k = (cp.getX(i) + 0.875) / 1.75;
    cp.setZ(i, Math.sin(k * 7) * 0.24 * k);
    cp.setY(i, cp.getY(i) * (1 - 0.12 * k) - k * 0.06);
  }
  cloth.computeVertexNormals();
  add(
    flag,
    cloth,
    new THREE.MeshPhysicalMaterial({ color: yellow, roughness: 0.35, clearcoat: 1, side: THREE.DoubleSide }),
    [1.88, H + 2.16, 0.1],
  );
  const knob = ball(0.13, candy(orange));
  knob.position.set(0.98, H + 2.85, 0.1);
  flag.add(knob);

  const top = pose("umum", [0.02, H - 0.1, 0.25], {
    size: 0.72,
    yaw: -0.12,
    hands: [
      [-1.2, 1.85, 0.35],
      [1.24, 1.25, 0.3],
    ],
  });
  top.actor.torso.add(beanie(pink, 0.76, 0.74));
  const writer = pose("penulis", [-1.72, 3.74, 1.75], {
    size: 0.78,
    yaw: 0.5,
    tilt: -0.05,
    bare: true,
    hands: [
      [-1.12, 1.15, 0.45],
      [1.22, 1.3, 0.55],
    ],
  });
  writer.actor.root.add(backpack(orange, violet));
  const stick = pencil(2.5, 0.12);
  stick.position.set(0.05, -0.05, 0.12);
  stick.rotation.z = 0.1;
  writer.actor.hands[1].add(stick);
  const hang = pose("desainer", [2.05, 2.5, 2.3], {
    size: 0.76,
    yaw: -0.42,
    tilt: 0.26,
    bare: true,
    hands: [
      [-0.8, 1.72, 0.85],
      [-0.42, 2.5, 0.8],
    ],
  });
  const helmet = add(
    hang.actor.torso,
    new THREE.SphereGeometry(0.9, 40, 24, 0, TAU, 0, Math.PI / 2),
    candy(yellow),
    [0, 0.7, 0],
  );
  helmet.scale.set(1, 0.66, 0.86);
  add(
    hang.actor.torso,
    new THREE.TorusGeometry(0.9, 0.09, 16, 48),
    candy(yellow),
    [0, 0.72, 0],
    [Math.PI / 2, 0, 0],
  ).scale.y = 0.88;
  const lineUp = new THREE.Group();
  rope(
    lineUp,
    [
      [0.75, H - 0.05, 0.75],
      [1, 6.4, 1.5],
      [1.12, 5.4, 2.1],
      [1.13, 4.62, 2.85],
      [1.12, 3.9, 3.05],
      [1.2, 2.9, 3.1],
      [1.55, 1.9, 3.3],
      [1.45, 1.1, 3.6],
      [1.8, 0.2, 4.1],
    ],
    0.055,
    candy("#fff1cf"),
  );
  const guide = pose("reviewer", [-0.55, 0, 4.1], {
    size: 0.84,
    yaw: 0.18,
    hands: [
      [-0.98, 0.62, 1.05],
      [0.98, 0.62, 1.05],
    ],
  });
  guide.actor.root.add(backpack(green, pink));
  const map = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    add(
      map,
      box(0.5, 0.82, 0.03, 0.014),
      new THREE.MeshPhysicalMaterial({ color: i % 2 ? "#e9f0ff" : "#fff", roughness: 0.5 }),
      [(i - 1.5) * 0.47, 0, 0],
      [0, i % 2 ? 0.35 : -0.35, 0],
    );
  }
  for (const [x, y] of [
    [-0.6, -0.2],
    [-0.35, 0],
    [-0.1, -0.1],
    [0.15, 0.1],
  ]) {
    const dot = ball(0.045, candy(blue));
    dot.position.set(x, y, 0.13);
    map.add(dot);
  }
  add(map, box(0.2, 0.06, 0.04), candy(pink), [0.52, 0.18, 0.13], [0, 0, 0.8]);
  add(map, box(0.2, 0.06, 0.04), candy(pink), [0.52, 0.18, 0.13], [0, 0, -0.8]);
  map.position.set(0, 0.56, 1.28);
  map.rotation.x = -0.35;
  guide.actor.root.add(map);
  shadow(back, 2.8, 1.8, [-0.55, 0.02, 4.1]);
  const single = (o: THREE.Object3D) => {
    const g = new THREE.Group();
    g.add(o);
    return g;
  };
  return [
    { name: "awan-1", group: single(cloud([-3.7, 7, -1], 1)), move: "drift" },
    { name: "awan-2", group: single(cloud([4.3, 5.9, -1.5], 0.85)), move: "drift" },
    { name: "latar", group: back, move: "" },
    { name: "bendera", group: flag, move: "wave" },
    { name: "umum", ...top, move: "breathe" },
    { name: "penulis", ...writer, move: "breathe" },
    { name: "tali", group: lineUp, move: "" },
    { name: "desainer", ...hang, move: "swing" },
    { name: "reviewer", ...guide, move: "breathe" },
    { name: "awan-3", group: single(cloud([4.1, 2.9, 3.2], 0.72)), move: "drift" },
  ];
}

function sheet(tint: string, w = 1.15, h = 1.5) {
  const g = new THREE.Group();
  add(
    g,
    box(w, h, 0.035, 0.016),
    new THREE.MeshPhysicalMaterial({
      color: "#fff",
      roughness: 0.5,
      emissive: "#fff",
      emissiveIntensity: 0.16,
    }),
  );
  add(g, box(w * 0.42, 0.13, 0.03, 0.014), candy(tint), [-w * 0.2, h * 0.34, 0.025]);
  for (const [k, y] of [
    [0.72, 0.15],
    [0.72, 0],
    [0.5, -0.15],
  ])
    add(g, box(w * k, 0.065, 0.03, 0.014), candy("#c3cfff"), [(w * (k - 0.72)) / 2, h * y, 0.022]);
  return g;
}
/** Tumpukan berkas: kertas putih diselingi map berwarna, sedikit miring supaya terlihat hampir roboh. */
function pile(count: number, seed: number, w = 1.7, d = 1.35) {
  const g = new THREE.Group(),
    next = wobble(seed),
    tints = [blue, "#fff", pink, "#fff", yellow, "#fff", green, "#fff", violet, "#fff"];
  let y = 0;
  for (let i = 0; i < count; i++) {
    const color = tints[(i + seed) % tints.length],
      tall = color === "#fff" ? 0.2 + next() * 0.12 : 0.15;
    const m = add(
      g,
      box(w * (color === "#fff" ? 0.93 : 1), tall, d * (color === "#fff" ? 0.93 : 1), 0.05),
      candy(color),
      [(next() - 0.5) * 0.2, y + tall / 2, (next() - 0.5) * 0.12],
      [0, (next() - 0.5) * 0.35, 0],
    );
    void m;
    y += tall;
  }
  return { g, y };
}

/** Masuk: kantor yang sibuk dengan berkas. */
function office(): Layer[] {
  const back = new THREE.Group(),
    front = new THREE.Group();
  const rug = add(back, new THREE.CylinderGeometry(5.35, 5.35, 0.16, 96), candy("#b9c7ff"), [0, -0.1, 0]);
  rug.scale.z = 0.72;
  const inner = add(back, new THREE.CylinderGeometry(4.75, 4.75, 0.16, 96), candy("#dbe3ff"), [0, -0.085, 0]);
  inner.scale.z = 0.7;
  shadow(back, 11.6, 9, [0, -0.2, 0.2]);
  // Lemari berkas dengan satu laci terbuka.
  const steel = candy("#a9b9ff"),
    face = candy("#cdd7ff"),
    knob = candy("#fff");
  add(back, box(2.1, 4.2, 1.7, 0.18), steel, [3.45, 2.1, -2.1]);
  for (const [i, y] of [0.78, 2.1, 3.42].entries()) {
    const open = i === 2 ? 0.95 : 0;
    add(back, box(1.8, 1.12, open ? 1.1 : 0.12, 0.05), face, [3.45, y, -1.24 + open / 2]);
    add(
      back,
      new THREE.CapsuleGeometry(0.07, 0.5, 8, 20),
      knob,
      [3.45, y + 0.1, -1.12 + open],
      [0, 0, Math.PI / 2],
    );
  }
  for (const [i, c] of [pink, "#fff", yellow, "#fff", green].entries())
    add(
      back,
      box(1.45, 0.95, 0.08, 0.03),
      candy(c),
      [3.45 + (i % 2 ? 0.06 : -0.05), 3.98 + (i % 3) * 0.06, -1.05 + i * 0.17],
      [-0.06, 0, (i % 2 ? 1 : -1) * 0.02],
    );
  add(back, box(1.2, 0.16, 0.9), candy("#fff"), [3.4, 4.3, -2.35]);
  const tower = pile(14, 3, 2.3, 1.8);
  tower.g.position.set(-3.35, 0, -1.7);
  back.add(tower.g);
  const low = pile(5, 6, 1.8, 1.4);
  low.g.position.set(-4, 0, 0.8);
  low.g.rotation.y = 0.4;
  back.add(low.g);
  shadow(back, 4, 3, [-3.35, 0.012, -1.6]);
  shadow(back, 3.4, 3, [3.45, 0.012, -1.7]);
  shadow(back, 2.8, 2.2, [-4, 0.012, 0.85]);

  const painter = pose("desainer", [-3.3, tower.y, -1.5], {
    size: 0.8,
    yaw: 0.35,
    hands: [
      [-1.16, 0.95, 0.4],
      [1.28, 1.7, 0.55],
    ],
  });
  // Meja rendah dengan kertas, cangkir, dan lampu.
  const wood = candy("#fff"),
    Y = 1.02,
    Z = 0.85;
  shadow(front, 7.4, 3.6, [0, 0.015, Z]);
  add(front, box(5.7, 0.26, 2.1, 0.12), wood, [-0.25, Y, Z]);
  add(front, box(5.1, 0.95, 0.22, 0.1), candy("#7f97ff"), [-0.25, 0.56, Z + 0.62]);
  for (const x of [-2.72, 2.22]) add(front, box(0.3, 1, 1.8, 0.12), candy(blue), [x, 0.5, Z]);
  const lay = (s: THREE.Group, x: number, z: number, turn: number, y = Y + 0.15) => {
    s.rotation.set(-Math.PI / 2, 0, turn);
    s.position.set(x, y, z);
    front.add(s);
  };
  lay(sheet(green, 1.25, 1.35), -1.5, Z + 0.2, 0.08);
  lay(sheet(pink, 1.05, 1.3), 0.35, Z + 0.25, -0.2);
  lay(sheet(blue, 1.05, 1.3), 0.95, Z + 0.15, 0.15, Y + 0.18);
  const mini = pile(4, 9, 1, 0.85);
  mini.g.position.set(2, Y + 0.13, Z - 0.05);
  front.add(mini.g);
  add(front, new THREE.CylinderGeometry(0.26, 0.22, 0.48, 32), candy(pink), [-2.65, Y + 0.37, Z + 0.35]);
  add(front, new THREE.TorusGeometry(0.15, 0.05, 12, 28), candy(pink), [-2.93, Y + 0.38, Z + 0.35]);
  add(front, new THREE.CylinderGeometry(0.21, 0.21, 0.03, 32), candy("#7a4a2c"), [-2.65, Y + 0.6, Z + 0.35]);

  const writer = pose("penulis", [-1.75, 0.62, -0.95], {
    size: 0.98,
    yaw: 0.1,
    bare: true,
    hands: [
      [-0.95, 0.86, 1.25],
      [0.72, 0.95, 1.6],
    ],
  });
  const pen = pencil(1.05, 0.1);
  pen.position.set(0.02, 0.18, 0.18);
  pen.rotation.set(0.35, 0, -0.35);
  writer.actor.hands[1].add(pen);
  const checker = pose("reviewer", [0.8, 0.62, -0.95], {
    size: 0.98,
    yaw: -0.08,
    hands: [
      [-1.2, 1.95, 0.6],
      [0.85, 0.86, 1.3],
    ],
  });
  const stamp = new THREE.Group();
  add(stamp, box(0.72, 0.24, 0.5, 0.08), candy(blue), [0, -0.55, 0]);
  add(stamp, new THREE.CylinderGeometry(0.1, 0.16, 0.5, 24), candy(blue), [0, -0.25, 0]);
  const grip = ball(0.2, candy(blue));
  grip.position.y = 0.24;
  stamp.add(grip);
  stamp.rotation.z = 0.22;
  checker.actor.hands[0].add(stamp);
  const carrier = pose("umum", [3, 0, 2.45], {
    size: 0.92,
    yaw: -0.32,
    tilt: 0.05,
    hands: [
      [-1.02, 2.35, 0.2],
      [1.02, 2.35, 0.2],
    ],
  });
  const load = pile(9, 5, 1.75, 1.35);
  load.g.position.set(0, 2.4, 0);
  load.g.rotation.z = -0.03;
  carrier.actor.root.add(load.g);
  const rug2 = new THREE.Group();
  shadow(rug2, 3, 2, [3, 0.02, 2.45]);

  const fly = (tint: string, at: V3, turn: V3) => {
    const g = new THREE.Group(),
      s = sheet(tint);
    s.position.set(...at);
    s.rotation.set(...turn);
    g.add(s);
    return g;
  };
  const plane = new THREE.Group(),
    fold = new THREE.BufferGeometry();
  fold.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        0, 0, 1.1, -0.72, 0.1, -0.7, -0.07, 0, -0.7, 0, 0, 1.1, 0.07, 0, -0.7, 0.72, 0.1, -0.7, 0, 0, 1.1,
        -0.07, 0, -0.7, 0, -0.36, -0.7, 0, 0, 1.1, 0, -0.36, -0.7, 0.07, 0, -0.7,
      ],
      3,
    ),
  );
  fold.computeVertexNormals();
  const kite = add(
    plane,
    fold,
    new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: 0.5, side: THREE.DoubleSide }),
    [2.0, 6.9, 0],
  );
  kite.rotation.set(-0.5, -1.05, -0.35, "YXZ");
  const last = new THREE.Group();
  last.add(rug2);
  return [
    { name: "latar", group: back, move: "" },
    { name: "kertas-1", group: fly(blue, [-0.75, 6.35, -1], [0.3, 0.45, 0.35]), move: "drift" },
    { name: "kertas-2", group: fly(yellow, [1, 5.1, -1.4], [-0.25, -0.5, -0.3]), move: "drift" },
    { name: "pesawat", group: plane, move: "fly" },
    { name: "desainer", ...painter, move: "breathe" },
    { name: "meja", group: front, move: "" },
    { name: "penulis", ...writer, move: "write", behind: front },
    { name: "reviewer", ...checker, move: "stamp", behind: front },
    { name: "bayang", group: last, move: "" },
    { name: "umum", ...carrier, move: "totter" },
  ];
}

const scenes = {
  daftar: { make: climb, look: [0, 4.7, 0] as V3, from: [0, 9.2, 33] as V3 },
  masuk: { make: office, look: [0, 3.15, 0] as V3, from: [0, 8.6, 32] as V3 },
};
export type SceneName = keyof typeof scenes;

/** Merender setiap lapisan sendiri-sendiri. Pupil tidak ikut digambar, sebab Scene.tsx yang menggerakkannya. */
export async function renderScene(name: SceneName, size: number, fov: number) {
  const { make, look, from } = scenes[name],
    renderer = makeRenderer(),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  renderer.setSize(size, size);
  await light(scene);
  camera.position.set(...from);
  camera.lookAt(...look);
  camera.updateMatrixWorld();
  const layers = make();
  for (const l of layers) scene.add(l.group);
  for (const { actor } of layers) if (actor) for (const p of actor.pupils) p.visible = false;
  const flat = document.createElement("canvas");
  flat.width = flat.height = size;
  const pen = flat.getContext("2d", { willReadFrequently: true })!;
  const draw = () => {
    renderer.render(scene, camera);
    pen.clearRect(0, 0, size, size);
    pen.drawImage(renderer.domElement, 0, 0);
  };
  const bounds = () => {
    const d = pen.getImageData(0, 0, size, size).data;
    let x0 = size,
      y0 = size,
      x1 = 0,
      y1 = 0;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        if (d[(y * size + x) * 4 + 3] > 3) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    return [x0, y0, x1 + 1, y1 + 1];
  };
  const cut = ([x0, y0, x1, y1]: number[]) => {
    const c = document.createElement("canvas");
    c.width = x1 - x0;
    c.height = y1 - y0;
    c.getContext("2d")!.drawImage(flat, -x0, -y0);
    return c.toDataURL("image/webp", 0.88);
  };
  const out = [];
  for (const layer of layers) {
    for (const l of layers) l.group.visible = l === layer || l.group === layer.behind;
    const cover = (hidden: boolean) =>
      layer.behind?.traverse((o) => {
        if (o instanceof THREE.Mesh) (o.material as THREE.Material).colorWrite = !hidden;
      });
    cover(true);
    const { actor } = layer,
      images: Record<string, string> = {},
      eyes: number[][] = [];
    if (!actor) {
      draw();
      const b = bounds();
      images[""] = cut(b);
      out.push({ name: layer.name, move: layer.move, box: b, eyes, images });
      continue;
    }
    const skin = (actor.torso.children[0] as THREE.Mesh).material as THREE.Material,
      lids: THREE.Object3D[] = [];
    for (const eye of actor.eyes) {
      const lid = new THREE.Group();
      lid.add(ball(0.275, skin, [1, 1.16, 0.44]));
      add(
        lid,
        new THREE.TubeGeometry(
          new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(-0.17, 0.02, 0.115),
            new THREE.Vector3(0, -0.13, 0.16),
            new THREE.Vector3(0.17, 0.02, 0.115),
          ),
          20,
          0.034,
          10,
        ),
        ink,
      );
      lid.visible = false;
      eye.add(lid);
      lids.push(lid);
    }
    const mood = (hide: boolean, glad: boolean) => {
      for (const l of lids) l.visible = hide;
      for (const e of actor.eyes) e.children[0].visible = !hide;
      for (const p of actor.pupils) p.visible = glad;
      actor.laugh.visible = glad;
      actor.smile.visible = !glad;
      draw();
    };
    mood(false, false);
    const b = bounds();
    images[""] = cut(b);
    mood(true, false);
    images["-merem"] = cut(b);
    mood(false, true);
    images["-senang"] = cut(b);
    const project = (o: THREE.Object3D, x: number, y: number) => {
      const v = o.localToWorld(new THREE.Vector3(x, y, 0.1)).project(camera);
      return [((v.x + 1) / 2) * size - b[0], ((1 - v.y) / 2) * size - b[1]];
    };
    for (const eye of actor.eyes) {
      const [cx, cy] = project(eye, 0, 0),
        [rx] = project(eye, 0.27, 0),
        [, ty] = project(eye, 0, 0.31);
      eyes.push([cx, cy, Math.abs(rx - cx), Math.abs(ty - cy)].map((n) => Math.round(n * 10) / 10));
    }
    cover(false);
    out.push({ name: layer.name, move: layer.move, box: b, eyes, images });
  }
  renderer.dispose();
  return out;
}
