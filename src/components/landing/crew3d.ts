import type { AgentRole } from "@/shared";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { drawLaptop, drawPhone, fonts } from "./screens";
export { fonts };

const TAU = Math.PI * 2;
const colors: Record<AgentRole, string> = {
  umum: "#1238ff",
  penulis: "#04a45c",
  desainer: "#ff3388",
  reviewer: "#ffc400",
};
export const order: AgentRole[] = ["penulis", "umum", "reviewer", "desainer"];

export const candy = (color: string) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 });
export const ink = new THREE.MeshPhysicalMaterial({ color: "#101018", roughness: 0.15, clearcoat: 1 }),
  white = new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: 0.2, clearcoat: 1 });
export const ball = (r: number, material: THREE.Material, scale: [number, number, number] = [1, 1, 1]) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), material);
  m.scale.set(...scale);
  return m;
};

function bodyOf(role: AgentRole): {
  geometry: THREE.BufferGeometry;
  front: (x: number, y: number) => number;
} {
  if (role === "desainer")
    return { geometry: new RoundedBoxGeometry(1.95, 1.9, 1.35, 10, 0.5), front: () => 0.67 };
  if (role === "reviewer")
    return {
      geometry: new THREE.SphereGeometry(1.05, 64, 48),
      front: (x, y) => Math.sqrt(Math.max(0, 1.1 - x * x - y * y)) - 0.02,
    };
  if (role === "penulis") {
    const points = Array.from({ length: 49 }, (_, i) => {
      const t = i / 48,
        a = Math.PI * t;
      return new THREE.Vector2(
        Math.max(0.0001, Math.sin(a) * (t < 0.5 ? 1 : 1 - 0.62 * ((t - 0.5) * 2) ** 1.25)) * 1.04,
        -Math.cos(a) * (t < 0.5 ? 0.98 : 1.42),
      );
    });
    return {
      geometry: new THREE.LatheGeometry(points, 64),
      front: (x, y) => Math.sqrt(Math.max(0, 1.02 - x * x - Math.min(0.5, y * y))) - 0.03,
    };
  }
  const shape = new THREE.Shape(
    Array.from({ length: 120 }, (_, i) => {
      const a = (i / 120) * TAU,
        r = 0.78 + 0.16 * Math.cos(4 * a);
      return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
    }),
  );
  const raw = new THREE.ExtrudeGeometry(shape, {
    depth: 0.36,
    bevelSize: 0.3,
    bevelThickness: 0.36,
    bevelSegments: 14,
    curveSegments: 24,
  });
  // Titik yang berimpit digabung supaya permukaannya halus, bukan bersudut.
  raw.deleteAttribute("uv");
  raw.deleteAttribute("normal");
  const geometry = mergeVertices(raw, 1e-3);
  raw.dispose();
  geometry.translate(0, 0, -0.18);
  geometry.computeVertexNormals();
  return { geometry, front: () => 0.53 };
}

/** Badan, wajah, tangan, dan kaki satu agent. Titik asalnya di telapak kaki. */
export function build(role: AgentRole) {
  const root = new THREE.Group(),
    skin = candy(colors[role]),
    { geometry, front } = bodyOf(role);
  const torso = new THREE.Group();
  torso.position.y = 1.24;
  root.add(torso);
  torso.add(new THREE.Mesh(geometry, skin));
  const ey = role === "penulis" ? -0.02 : 0.12,
    ex = 0.33,
    eyes: THREE.Group[] = [],
    pupils: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * ex, ey, front(ex, ey));
    eye.add(ball(0.27, white, [1, 1.16, 0.42]));
    const pupil = new THREE.Group();
    pupil.add(ball(0.155, ink, [1, 1.1, 0.5]));
    const spark = ball(0.05, white);
    spark.position.set(0.05, 0.07, 0.07);
    pupil.add(spark);
    pupil.position.z = 0.09;
    eye.add(pupil);
    torso.add(eye);
    eyes.push(eye);
    pupils.push(pupil);
    const cheek = ball(
      0.13,
      new THREE.MeshStandardMaterial({ color: "#ff8fa8", roughness: 0.6, transparent: true, opacity: 0.75 }),
      [1, 0.7, 0.25],
    );
    cheek.position.set(side * 0.62, ey - 0.27, front(0.62, ey - 0.27) + 0.01);
    torso.add(cheek);
    if (role === "reviewer") {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 16, 48), ink);
      rim.position.set(side * 0.38, ey, front(ex, ey) + 0.13);
      torso.add(rim);
    }
  }
  if (role === "reviewer") {
    const bridge = ball(0.06, ink, [1.2, 0.7, 0.7]);
    bridge.position.set(0, ey + 0.05, front(0, ey) + 0.12);
    torso.add(bridge);
  }
  const my = ey - 0.36,
    mz = front(0, my) + 0.02;
  const smile = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-0.15, my, mz),
        new THREE.Vector3(0, my - 0.17, mz + 0.02),
        new THREE.Vector3(0.15, my, mz),
      ),
      20,
      0.036,
      10,
    ),
    ink,
  );
  torso.add(smile);
  const laugh = new THREE.Group();
  laugh.add(ball(0.19, ink, [1, 0.85, 0.3]));
  const tongue = ball(
    0.11,
    new THREE.MeshStandardMaterial({ color: "#ff6b81", roughness: 0.5 }),
    [1.1, 0.6, 0.3],
  );
  tongue.position.set(0, -0.08, 0.04);
  laugh.add(tongue);
  laugh.position.set(0, my - 0.04, mz - 0.01);
  laugh.visible = false;
  torso.add(laugh);
  const hands = [-1, 1].map((side) => {
    const hand = new THREE.Group();
    hand.add(ball(0.25, skin));
    hand.position.set(side * 1.18, 0.95, 0.35);
    root.add(hand);
    return hand;
  });
  for (const side of [-1, 1]) {
    const foot = ball(0.3, skin, [1, 0.62, 1.3]);
    foot.position.set(side * 0.42, 0.18, 0.2);
    root.add(foot);
  }
  if (role === "penulis") {
    const pencil = new THREE.Group(),
      wood = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.8, 24), candy("#ffc93c")),
      tip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 24), candy("#ffe2b8")),
      rubber = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.15, 24), candy("#ff7d9c"));
    tip.position.y = 0.51;
    rubber.position.y = -0.46;
    pencil.add(wood, tip, rubber);
    pencil.rotation.z = -0.45;
    pencil.position.set(0.1, 0.2, 0.2);
    hands[1].add(pencil);
  }
  if (role === "desainer") {
    const brush = new THREE.Group(),
      stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.8, 20), candy("#fff4e2")),
      hair = ball(0.13, candy("#7c5cff"), [0.8, 1.5, 0.8]);
    hair.position.y = 0.5;
    brush.add(stick, hair);
    brush.rotation.z = -0.4;
    brush.position.set(0.1, 0.2, 0.2);
    hands[1].add(brush);
  }
  return { role, root, torso, eyes, pupils, smile, laugh, hands };
}

/** Tempat berdiri di sekitar perangkat: dua di atas layar laptop, dua di lantai. */
const seats: Record<AgentRole, { at: [number, number, number]; size: number }> = {
  penulis: { at: [-1.65, 4.06, -2.62], size: 0.56 },
  desainer: { at: [0.75, 4.06, -2.62], size: 0.56 },
  umum: { at: [-3.35, 0, 2.35], size: 0.68 },
  reviewer: { at: [1.35, 0, 3.05], size: 0.6 },
};

function screen(w: number, h: number, pw: number, ph: number, detail: number, gl: THREE.WebGLRenderer) {
  const canvas = document.createElement("canvas");
  canvas.width = pw * detail;
  canvas.height = ph * detail;
  canvas.getContext("2d")!.scale(detail, detail);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = gl.capabilities.getMaxAnisotropy();
  return {
    mesh: new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }),
    ),
    map,
    pen: canvas.getContext("2d")!,
  };
}

/** Papan bersudut bulat dengan tepi lembut, menghadap ke sumbu z. */
export function board(w: number, h: number, d: number, r: number, edge = 0.07) {
  const x = w / 2 - edge,
    y = h / 2 - edge,
    c = r - edge,
    shape = new THREE.Shape();
  shape
    .moveTo(-x + c, -y)
    .lineTo(x - c, -y)
    .absarc(x - c, -y + c, c, -Math.PI / 2, 0, false)
    .lineTo(x, y - c)
    .absarc(x - c, y - c, c, 0, Math.PI / 2, false)
    .lineTo(-x + c, y)
    .absarc(-x + c, y - c, c, Math.PI / 2, Math.PI, false)
    .lineTo(-x, -y + c)
    .absarc(-x + c, -y + c, c, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: d - edge * 2,
    bevelSize: edge,
    bevelThickness: edge,
    bevelSegments: 8,
    curveSegments: 16,
  });
  g.translate(0, 0, -(d - edge * 2) / 2);
  return g;
}

/** Laptop dan HP bergaya permen, lengkap dengan layar yang bisa digambar ulang. */
function buildDevices(gl: THREE.WebGLRenderer) {
  const desk = new THREE.Group(),
    shell = candy("#eef2ff"),
    dark = new THREE.MeshPhysicalMaterial({ color: "#171922", roughness: 0.35, clearcoat: 0.6 });
  const deck = new THREE.Mesh(board(6.5, 4.3, 0.32, 0.42, 0.12).rotateX(-Math.PI / 2), shell);
  deck.position.set(0, 0.2, 0);
  desk.add(deck);
  const keys = new THREE.InstancedMesh(
      new RoundedBoxGeometry(0.42, 0.14, 0.38, 4, 0.06),
      candy("#ffffff"),
      48,
    ),
    spot = new THREE.Object3D(),
    tint = ["#5f7dff", "#ff7ab5", "#4fd39a", "#ffc545"];
  for (let i = 0; i < 48; i++) {
    const col = i % 12,
      row = Math.floor(i / 12);
    spot.position.set((col - 5.5) * 0.49, 0.4, -1.45 + row * 0.47);
    spot.updateMatrix();
    keys.setMatrixAt(i, spot.matrix);
    keys.setColorAt(
      i,
      new THREE.Color(
        i === 0 ? tint[1] : i === 11 ? tint[2] : i === 47 ? tint[0] : i === 36 ? tint[3] : "#ffffff",
      ),
    );
  }
  desk.add(keys);
  const pad = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.05, 1.05, 4, 0.025), candy("#dbe3ff"));
  pad.position.set(0, 0.365, 1.25);
  desk.add(pad);
  const lid = new THREE.Group();
  lid.position.set(0, 0.3, -2.05);
  lid.rotation.x = -0.15;
  desk.add(lid);
  const back = new THREE.Mesh(board(6.5, 4.15, 0.24, 0.36), shell);
  back.position.y = 1.95;
  lid.add(back);
  const bezel = new THREE.Mesh(board(6.22, 3.9, 0.08, 0.26, 0.03), dark);
  bezel.position.set(0, 1.95, 0.1);
  lid.add(bezel);
  const laptop = screen(5.92, 3.7, 1600, 1000, 0.75, gl);
  laptop.mesh.position.set(0, 1.95, 0.145);
  lid.add(laptop.mesh);
  const hand = new THREE.Group();
  hand.position.set(3.25, 0, 2.5);
  hand.rotation.set(-0.12, -0.24, 0, "YXZ");
  desk.add(hand);
  const body = new THREE.Mesh(board(1.7, 3.2, 0.28, 0.34, 0.09), candy("#2f55ff"));
  body.position.y = 1.62;
  hand.add(body);
  const phone = screen(1.46, 2.92, 600, 1200, 0.7, gl);
  phone.mesh.position.set(0, 1.62, 0.148);
  hand.add(phone.mesh);
  return { desk, laptop, phone };
}

/** Pantulan cahaya studio: kubus 64 px bertingkat empat. Dihitung sekali oleh charms3d.ts, sebab menghitungnya di perangkat pengunjung membuat halaman macet. */
let studio: Promise<THREE.CompressedCubeTexture> | undefined;
export const loadStudio = () =>
  (studio ??= fetch("/studio.bin")
    .then((r) => {
      if (!r.ok) throw new Error("studio.bin");
      return r.arrayBuffer();
    })
    .then((buffer) => {
      const packed = new Uint32Array(buffer),
        half = new Uint16Array(packed.length * 4),
        one = THREE.DataUtils.toHalfFloat(1);
      packed.forEach((v, i) => {
        const scale = 2 ** ((v >>> 27) - 24);
        for (let k = 0; k < 3; k++)
          half[i * 4 + k] = THREE.DataUtils.toHalfFloat(((v >>> (k * 9)) & 511) * scale);
        half[i * 4 + 3] = one;
      });
      let at = 0;
      const faces = Array.from({ length: 6 }, () => ({
        width: 64,
        height: 64,
        mipmaps: [64, 32, 16, 8].map((size) => ({
          width: size,
          height: size,
          data: half.subarray(at, (at += size * size * 4)),
        })),
      }));
      const map = new THREE.CompressedCubeTexture(
        faces as never,
        THREE.RGBAFormat as never,
        THREE.HalfFloatType,
      );
      map.isPMREMTexture = true;
      map.needsUpdate = true;
      return map;
    }));

export async function light(scene: THREE.Scene) {
  scene.environment = await loadStudio();
  scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight("#fff", 1.7);
  key.position.set(-4, 7, 7);
  const rim = new THREE.DirectionalLight("#bcd0ff", 1.4);
  rim.position.set(5, 4, -5);
  scene.add(key, rim);
}
export const makeRenderer = (canvas?: HTMLCanvasElement) => {
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: !canvas });
  r.toneMapping = THREE.NeutralToneMapping;
  r.toneMappingExposure = 1.05;
  r.debug.checkShaderErrors = import.meta.env.DEV && !canvas;
  return r;
};

/** Dipakai sekali untuk membuat gambar di /public/crew, supaya bagian lain tidak perlu WebGL. */
export async function portrait(role: AgentRole, happy: boolean, size: number) {
  const renderer = makeRenderer(),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50),
    c = build(role);
  renderer.setSize(size, size);
  await light(scene);
  scene.add(c.root);
  c.root.rotation.y = -0.18;
  if (happy) {
    c.laugh.visible = true;
    c.smile.visible = false;
    for (const [i, h] of c.hands.entries()) h.position.set(i ? 1.22 : -1.22, 1.75, 0.35);
    c.root.rotation.z = 0.08;
  }
  camera.position.set(0, 1.9, 8.1);
  camera.lookAt(0, 1.33, 0);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL("image/webp", 0.9);
  renderer.dispose();
  return url;
}

type Actor = ReturnType<typeof build> & {
  y: number;
  vy: number;
  squash: number;
  sv: number;
  yaw: number;
  pitch: number;
  spin: number;
  blink: number;
  hop: number;
  shadow: THREE.Mesh;
};
const WRITE = 3.4,
  DRAFT = 5.4,
  DONE = 9.5,
  ROUNDS = 3;

/** Memberi browser giliran menggambar di antara pekerjaan berat, supaya halaman tidak macet. */
const breathe = () => new Promise<void>((done) => setTimeout(done, 16));

/** Memutar cerita di layar: agent menulis, drafnya jadi, tim menyetujui. Berhenti setelah tiga putaran. */
export async function startCrew(area: HTMLElement, { falling = false, empty = false } = {}) {
  await fonts();
  // Kanvasnya dibuat di sini, sebab dua adegan yang berbagi satu kanvas saling merusak warnanya.
  const canvas = document.createElement("canvas");
  canvas.className = "absolute inset-0 size-full";
  const calm = empty || matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Kanvasnya diperpanjang sampai melewati ujung atas halaman, supaya karakter benar-benar jatuh dari luar layar.
  let room = 0;
  const stretch = () => {
    const b = area.getBoundingClientRect();
    room = calm || !b.height ? 0 : Math.max(0.35, (b.top + scrollY + 60) / b.height);
    canvas.style.top = `${-room * 100}%`;
    canvas.style.height = `${(1 + room) * 100}%`;
  };
  stretch();
  const renderer = makeRenderer(canvas);
  await breathe();
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(20, 1, 0.1, 200),
    { desk, laptop, phone } = buildDevices(renderer);
  await breathe();
  await light(scene);
  scene.add(desk);
  await breathe();
  const disc = document.createElement("canvas");
  disc.width = disc.height = 128;
  const pen = disc.getContext("2d")!,
    fade = pen.createRadialGradient(64, 64, 4, 64, 64, 62);
  fade.addColorStop(0, "rgba(20,30,90,.55)");
  fade.addColorStop(1, "rgba(20,30,90,0)");
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 128, 128);
  const shade = new THREE.CanvasTexture(disc);
  const blob = (w: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    desk.add(m);
    return m;
  };
  blob(9.6, 6.4, 0, 0.005, 0.5);
  blob(3, 1.6, 3.25, 0.01, 2.5);
  const actors: Actor[] = [];
  for (const [i, role] of order.entries()) {
    const c = build(role),
      { at, size } = seats[role];
    c.root.scale.setScalar(size);
    desk.add(c.root);
    actors.push({
      ...c,
      shadow: blob(3 * size, (at[1] ? 0.5 : 1.7) * size, at[0], at[1] + 0.015, at[2]),
      y: falling && !calm ? (7 + room * 8.4 - at[1]) / size + i * 1.6 : 0,
      vy: falling && !calm ? -15 : 0,
      squash: 1,
      sv: 0,
      yaw: 0,
      pitch: 0,
      spin: 0,
      blink: 1 + i * 0.9,
      hop: 2.5 + i * 1.7,
    });
    await breathe();
  }
  if (empty) for (const a of actors) a.root.visible = a.shadow.visible = false;
  const bits = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.05, 0.12, 4, 10),
    new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1 }),
    80,
  );
  bits.frustumCulled = false;
  bits.visible = false;
  scene.add(bits);
  const flying = Array.from({ length: 80 }, (_, i) => {
    bits.setColorAt(i, new THREE.Color(["#ffd34d", "#ff7ab5", "#5fe0a5", "#6f8dff"][i % 4]));
    return { p: new THREE.Vector3(), v: new THREE.Vector3(), r: Math.random() * TAU };
  });

  let sharp = 2,
    slow = 0; // ketajaman diturunkan kalau perangkatnya kewalahan
  let clock = 0,
    round = 0,
    party = 0,
    drawn = "",
    mouse: { x: number; y: number } | null = null,
    hover: Actor | null = null,
    visible = true,
    frame = 0,
    last = 0;
  const show = (written: number, approved: boolean, step: number) => {
    const key = `${Math.round(written * 40)}${approved}${step}`;
    if (key === drawn) return;
    drawn = key;
    drawLaptop(laptop.pen, written, approved);
    laptop.map.needsUpdate = true;
    drawPhone(phone.pen, step);
    phone.map.needsUpdate = true;
  };
  const size = () => {
    stretch();
    const w = canvas.clientWidth,
      all = canvas.clientHeight,
      h = all / (1 + room);
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(sharp, devicePixelRatio));
    renderer.setSize(w, all, false);
    camera.aspect = w / h;
    camera.position.set(0, 6.6, 23);
    camera.lookAt(0.22, 2.45, 0);
    camera.setViewOffset(w, h, 0, h - all, w, all);
    if (calm) tick(performance.now());
  };
  const ray = new THREE.Raycaster(),
    at = new THREE.Vector2(),
    head = new THREE.Vector3(),
    dummy = new THREE.Object3D();
  const under = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    at.set(((e.clientX - b.x) / b.width) * 2 - 1, 1 - ((e.clientY - b.y) / b.height) * 2);
    ray.setFromCamera(at, camera);
    return actors.find((a) => ray.intersectObject(a.torso, true).length > 0) ?? null;
  };
  const jump = (a: Actor, power: number) => {
    if (a.y < 0.05) {
      a.vy = power;
      a.sv = 5;
    }
  };
  const move = (e: PointerEvent) => {
    mouse = { x: e.clientX, y: e.clientY };
    if (!visible || calm || e.pointerType === "touch") return;
    const hit = under(e);
    if (hit && hit !== hover) jump(hit, 5);
    hover = hit;
    area.style.cursor = hit ? "pointer" : "";
  };
  const poke = (e: PointerEvent) => {
    const hit = under(e);
    if (hit && !calm) {
      jump(hit, 8);
      hit.spin = TAU;
    }
  };
  const cheer = () => {
    party = 1.6;
    bits.visible = true;
    flying.forEach((f, i) => {
      const a = (i / 80) * TAU;
      f.p.set(0, 3, 0.5);
      f.v.set(Math.cos(a) * (1 + Math.random() * 3.6), 3.5 + Math.random() * 4, 1 + Math.sin(a) * 1.5);
    });
  };

  function tick(now: number) {
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016),
      t = now / 1000,
      before = clock;
    last = now;
    party = Math.max(0, party - dt);
    if (calm) show(empty ? 0 : 1, !empty, empty ? 0 : 2);
    else {
      clock += dt;
      if (before < DRAFT && clock >= DRAFT) cheer();
      if (clock > DONE) {
        if (round + 1 < ROUNDS) {
          round++;
          clock = 0;
        } else clock = DONE;
      }
      show(Math.min(1, clock / WRITE), clock >= DRAFT, clock < WRITE ? 0 : clock < DRAFT ? 1 : 2);
    }
    const writing = !calm && clock < WRITE,
      b = canvas.getBoundingClientRect();
    const mx = mouse ? Math.max(-1, Math.min(1, (mouse.x - b.x - b.width / 2) / 700)) : 0,
      my = mouse ? Math.max(-1, Math.min(1, (mouse.y - b.bottom + b.height / (2 + 2 * room)) / 500)) : 0;
    if (!calm) {
      desk.rotation.y += (0.2 + mx * 0.12 - desk.rotation.y) * Math.min(1, dt * 4);
      desk.rotation.x += (my * 0.035 - desk.rotation.x) * Math.min(1, dt * 4);
    } else desk.rotation.y = 0.2;
    for (const [i, a] of actors.entries()) {
      const {
          at: [x, y, z],
          size: g,
        } = seats[a.role],
        working = writing && a.role === "penulis",
        glad = party > 0 || hover === a || calm;
      if (!calm) {
        a.hop -= dt;
        if (a.hop < 0) {
          a.hop = working ? 0.8 : 4 + Math.random() * 5;
          jump(a, working ? 3 : 3.6);
        }
        if (party > 0) jump(a, 5 + ((i * 1.3) % 2));
        a.vy -= 24 * dt;
        a.y += a.vy * dt;
        if (a.y <= 0) {
          if (a.vy < -1.5) a.sv += Math.max(-9, a.vy * 0.75);
          a.y = 0;
          a.vy = a.vy < -7 ? Math.min(5, -a.vy * 0.3) : 0;
        }
        a.sv += (-190 * (a.squash - 1) - 13 * a.sv) * dt;
        a.squash = Math.min(1.3, Math.max(0.76, a.squash + a.sv * dt));
        a.spin = Math.max(0, a.spin - dt * 9.5);
        a.blink -= dt;
        if (a.blink < -0.14) a.blink = 2 + Math.random() * 3.5;
      }
      const s = a.squash + (calm ? 0 : Math.sin(t * 2.3 + i) * 0.012),
        side = g / Math.sqrt(s);
      a.root.position.set(x, y + a.y * g, z);
      a.root.scale.set(side, g * s, side);
      let lx = 0,
        ly = 0;
      if (mouse) {
        head
          .set(x, y + 1.4 * g, z)
          .applyMatrix4(desk.matrixWorld)
          .project(camera);
        lx = Math.max(-1, Math.min(1, (mouse.x - b.x - ((head.x + 1) / 2) * b.width) / 380));
        ly = Math.max(-1, Math.min(1, (mouse.y - b.y - ((1 - head.y) / 2) * b.height) / 300));
      }
      if (working) {
        lx = 0.3;
        ly = 0.9;
      }
      a.yaw += (lx * 0.55 - a.yaw) * (calm ? 1 : Math.min(1, dt * 7));
      a.pitch += (ly * 0.22 - a.pitch) * (calm ? 1 : Math.min(1, dt * 7));
      a.root.rotation.y = a.yaw + a.spin - 0.15;
      a.torso.rotation.x = a.pitch;
      a.root.rotation.z = party > 0 ? Math.sin(t * 11 + i) * 0.1 : 0;
      for (const p of a.pupils) p.position.set(lx * 0.075, -ly * 0.085, 0.09);
      const lid = a.blink < 0 && !calm ? 0.08 : 1;
      for (const e of a.eyes) e.scale.y = lid;
      a.laugh.visible = glad;
      a.smile.visible = !glad;
      a.hands.forEach((h, k) => {
        h.position.y +=
          (0.95 +
            (glad ? 0.8 : 0) +
            (working ? 0.15 + Math.sin(t * 24 + k * 2) * 0.13 : Math.sin(t * 2.3 + i + k) * 0.05) -
            h.position.y) *
          (calm ? 1 : 0.25);
        h.position.x = (k ? 1 : -1) * (1.18 + (glad ? Math.sin(t * 13) * 0.08 : 0));
        h.position.z = working ? 0.85 : 0.35;
      });
      (a.shadow.material as THREE.MeshBasicMaterial).opacity = 1 / (1 + a.y);
    }
    if (bits.visible) {
      let alive = false;
      flying.forEach((f, i) => {
        f.v.y -= 9 * dt;
        f.v.multiplyScalar(1 - dt * 0.7);
        f.p.addScaledVector(f.v, dt);
        f.r += dt * 7;
        if (f.p.y > -4) alive = true;
        dummy.position.copy(f.p);
        dummy.rotation.set(f.r, f.r * 0.7, i);
        dummy.updateMatrix();
        bits.setMatrixAt(i, dummy.matrix);
      });
      bits.instanceMatrix.needsUpdate = true;
      bits.visible = alive;
    }
    renderer.render(scene, camera);
  }
  const loop = (now: number) => {
    frame = 0;
    if (!visible) return;
    slow = now - last > 24 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 12 && sharp > 1) {
      sharp = sharp > 1.5 ? 1.5 : 1;
      slow = 0;
      size();
    }
    tick(now);
    frame = requestAnimationFrame(loop);
  };
  const wake = () => {
    if (visible && !frame && !calm) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  };
  const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      wake();
    }),
    sized = new ResizeObserver(size);
  desk.rotation.y = 0.2;
  show(0, false, 0);
  area.append(canvas);
  canvas.style.visibility = "hidden";
  size();
  for (const map of [laptop.map, phone.map, shade]) {
    renderer.initTexture(map);
    await breathe();
  }
  await renderer.compileAsync(scene, camera);
  await breathe();
  last = performance.now();
  tick(last);
  canvas.style.visibility = "";
  seen.observe(canvas);
  sized.observe(canvas);
  addEventListener("pointermove", move, { passive: true });
  area.addEventListener("pointerdown", poke);
  return () => {
    cancelAnimationFrame(frame);
    seen.disconnect();
    sized.disconnect();
    removeEventListener("pointermove", move);
    area.removeEventListener("pointerdown", poke);
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    for (const m of [laptop.map, phone.map, shade]) m.dispose();
    renderer.dispose();
    canvas.remove();
  };
}
