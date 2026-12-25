/** Isi layar laptop dan HP, digambar ke kanvas lalu ditempel sebagai tekstur. Sengaja hanya berisi yang terbaca dari jauh. */
const serif = '"Hedvig Letters Serif Variable", Georgia, serif',
  sans = '"Funnel Sans Variable", sans-serif';
const ink = "#141518",
  soft = "#6a6f80",
  line = "#e4e8f2",
  blue = "#1f3df0";
const logo = new Image();
logo.src = "/logo.png";
export const fonts = () =>
  Promise.all([
    logo.decode().catch(() => {}),
    document.fonts.load(`40px ${serif}`),
    document.fonts.load(`500 40px ${sans}`),
  ]);

type Pen = CanvasRenderingContext2D;
const box = (c: Pen, x: number, y: number, w: number, h: number, r: number, fill: string) => {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};
const text = (
  c: Pen,
  value: string,
  x: number,
  y: number,
  font: string,
  fill = ink,
  align: CanvasTextAlign = "left",
) => {
  c.font = font;
  c.fillStyle = fill;
  c.textAlign = align;
  c.fillText(value, x, y);
};
const tick = (c: Pen, x: number, y: number, s: number, color: string) => {
  c.strokeStyle = color;
  c.lineWidth = s * 0.24;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + s * 0.35, y + s * 0.36);
  c.lineTo(x + s, y - s * 0.42);
  c.stroke();
};
const people: [string, string][] = [
  ["R", "#2a6f9e"],
  ["B", "#b0542a"],
  ["S", "#7d4a9c"],
];

/** `written` 0 sampai 1: seberapa banyak dokumen sudah ditulis agent. */
export function drawLaptop(c: Pen, written: number, approved: boolean) {
  c.clearRect(0, 0, 1600, 1000);
  c.save();
  c.beginPath();
  c.roundRect(0, 0, 1600, 1000, 44);
  c.clip();
  box(c, 0, 0, 1600, 1000, 0, "#fff");
  box(c, 0, 0, 400, 1000, 0, "#f1f4fd");
  if (logo.naturalWidth) c.drawImage(logo, 36, 38, 82, 82);
  text(c, "Synapse", 128, 95, `600 48px ${sans}`);
  for (const [i, [name, color]] of (
    [
      ["Proposal", "#17b36f"],
      ["Slides", "#ff5fa2"],
      ["Tugas", "#ffb020"],
    ] as const
  ).entries()) {
    const y = 170 + i * 104;
    if (!i) box(c, 28, y, 344, 86, 43, "#fff");
    box(c, 62, y + 27, 32, 32, 10, color);
    text(c, name, 122, y + 58, `500 42px ${sans}`, i ? soft : ink);
  }
  for (const [i, [name, color]] of people.entries()) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(84 + i * 74, 916, 40, 0, Math.PI * 2);
    c.fill();
    text(c, name, 84 + i * 74, 932, `600 42px ${sans}`, "#fff", "center");
  }
  const chip = approved
    ? ["Disetujui", "#d9f5e6", "#0b7a47"]
    : written < 1
      ? ["Menulis", "#e6ebff", blue]
      : ["Draf", "#ffeec4", "#8a5a00"];
  const wide = approved ? 310 : 230;
  box(c, 1540 - wide, 62, wide, 82, 41, chip[1]);
  text(
    c,
    chip[0],
    approved ? 1326 : 1540 - wide / 2,
    117,
    `600 42px ${sans}`,
    chip[2],
    approved ? "left" : "center",
  );
  if (approved) tick(c, 1262, 105, 36, chip[2]);
  const rows = [
    ["Hadiah juara", "Rp18 juta"],
    ["Konsumsi 24 jam", "Rp12 juta"],
    ["Publikasi", "Rp3,5 juta"],
  ];
  const reveal = (i: number, y: number, h: number, draw: () => void, bar: number) => {
    const p = Math.max(0, Math.min(1, written * 5 - i));
    if (p < 1) box(c, 470, y + h * 0.3, bar, h * 0.42, h * 0.21, "#edf0f8");
    if (p > 0) {
      c.save();
      c.beginPath();
      c.rect(460, y, 1090 * p, h + 12);
      c.clip();
      if (p < 1) box(c, 460, y, 1090 * p, h + 12, 0, "#fff");
      else box(c, 460, y, 1090, h + 12, 0, "#fff");
      draw();
      c.restore();
    }
  };
  reveal(0, 210, 130, () => text(c, "Proposal hackathon", 466, 316, `112px ${serif}`), 700);
  reveal(1, 370, 70, () => text(c, "Lomba 24 jam untuk 200 mahasiswa", 470, 424, `46px ${sans}`, soft), 820);
  for (const [i, [a, b]] of rows.entries()) {
    const y = 510 + i * 132;
    reveal(
      i + 2,
      y,
      110,
      () => {
        text(c, a, 470, y + 76, `500 50px ${sans}`);
        text(c, b, 1540, y + 76, `500 50px ${sans}`, ink, "right");
      },
      560,
    );
    if (i) box(c, 470, y - 12, 1070, 3, 0, line);
  }
  c.restore();
}

export function drawPhone(c: Pen, step: number) {
  c.clearRect(0, 0, 600, 1200);
  c.save();
  c.beginPath();
  c.roundRect(0, 0, 600, 1200, 92);
  c.clip();
  box(c, 0, 0, 600, 1200, 0, "#f1f4fd");
  box(c, 0, 0, 600, 190, 0, "#fff");
  box(c, 215, 34, 170, 34, 17, ink);
  text(c, "Tim", 300, 156, `600 66px ${sans}`, ink, "center");
  const said: [string[], boolean][] = [
    [["Buatkan", "proposal"], true],
    [["Drafnya", "siap!"], false],
    [["Setuju"], true],
  ];
  let y = 240;
  for (const [lines, mine] of said.slice(0, step + 1)) {
    const last = lines[0] === "Setuju",
      w = last ? 390 : mine ? 410 : 360,
      h = 60 + lines.length * 82,
      x = mine ? 560 - w : 40;
    box(c, x, y, w, h, 62, mine ? blue : "#fff");
    lines.forEach((t, i) => text(c, t, x + 46, y + 92 + i * 80, `500 74px ${sans}`, mine ? "#fff" : ink));
    if (last) tick(c, x + 290, y + 72, 44, "#fff");
    y += h + 34;
  }
  c.restore();
}
