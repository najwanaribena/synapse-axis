import { activeSprint, codeOf, type Content, currentContent, nameOf, type Output, type Project, type ProposedTask, type Run, type Task, workOf } from "@/shared";
import { addDays, formatDate, today } from "@/lib/dates";
import { clashesOf } from "./clashes";

/**
 * Jawaban simulasi yang disusun dari isi project. Tidak ada fakta yang dikarang:
 * yang tidak ada di Catatan, Tugas, atau Dokumen dibiarkan kosong untuk dilengkapi tim.
 */
export interface Answer { reply: string; steps: string[] }

const idle = new Set("yang untuk dari dengan adalah harus kita kami bisa boleh berapa bagaimana gimana tolong satu tiap siapa kapan mana synapse apa saja sudah belum tugas project sekarang sampai mengerjakan mengurus kerjakan pegang tenggat deadline status progres kemajuan perkembangan sejauh paling banyak minggu hari besok buat buatkan bagian tentang soal jadi akan pada atau juga lagi dong apakah dapat kalau karena ada kenapa mengapa daftar acara kegiatan cukup".split(" "));
export const wordsOf = (text: string) => [...new Set(text.toLowerCase().replace(/@\S+/g, "").match(/[\p{L}\d]{4,}/gu)?.map((w) => w.replace(/(?<=.{4})(nya|kah)$/, "")))].filter((w) => !idle.has(w));
const score = (words: string[], text: string) => { const lower = text.toLowerCase(); return words.filter((w) => lower.includes(w)).length; };
const best = <T,>(items: T[], points: (item: T) => number) => items.map((item) => ({ item, n: points(item) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => x.item);

/** Kalimat di Catatan dan di bagian dokumen yang sudah disetujui. Catatan didahulukan. */
const linesOf = (p: Project) => [
  ...p.context.flatMap((c) => c.text.split(/\n|(?<=[.!?])\s+/).map((line) => ({ name: c.name, line: line.trim() }))),
  ...p.outputs.flatMap((o) => o.units.flatMap((u) => (u.official?.body ?? "").split(/\n|(?<=[.!?])\s+/).filter((l) => !/^\|[\s:|-]+$/.test(l)).map((line) => ({ name: o.name, line: line.replace(/^\|\s*|\s*\|$/g, "").replace(/\s*\|\s*/g, ": ").replace(/\*\*|^[-\d.]+\s/g, "").trim() })))),
].filter((l) => l.line.length > 3);
const lookUp = (p: Project, text: string) => { const words = wordsOf(text); return best(linesOf(p), (l) => score(words, l.line)); };
const and = (names: string[]) => (names.length < 3 ? names.join(" dan ") : `${names.slice(0, -1).join(", ")}, dan ${names.at(-1)}`);

/** Permintaan untuk membuat sesuatu, bukan pertanyaan. */
const verbs = "buat|buatkan|bikin|bikinin|bikinkan|tulis|tuliskan|susun|susunkan|tambah|tambahkan|rancang|siapkan|desain";
const polite = "(?:tolong |coba |bantu |bisa |minta |dong |hai |halo )*";
const making = new RegExp(`^${polite}(?:${verbs})\\b`, "i");
export const plain = (text: string) => text.replace(/@\S+\s*/g, "").trim();
export const isMaking = (text: string) => making.test(plain(text));

const row = (p: Project, t: Task) => `• ${t.title} (${nameOf(p, t.owner)}${t.due ? `, ${formatDate(t.due)}` : ""})`;
const list = (p: Project, tasks: Task[], max = 5) => [...tasks.slice(0, max).map((t) => row(p, t)), ...(tasks.length > max ? [`• dan ${tasks.length - max} tugas lain`] : [])].join("\n");
const byDue = (a: Task, b: Task) => (a.due || "9").localeCompare(b.due || "9");

const taskLine = (p: Project, t: Task) => `"${t.title}" dikerjakan ${nameOf(p, t.owner)}. ${t.status === "selesai" ? "Tugasnya sudah selesai." : t.blocked ? `Sekarang tertahan: ${t.blocked}.` : `${{ todo: "Belum dimulai", jalan: "Sedang dikerjakan", review: "Menunggu diperiksa Ketua" }[t.status]}${t.due ? `, tenggatnya ${formatDate(t.due)}` : ""}.`}`;

/** Pertanyaan lain dijawab dengan kalimat atau tugas yang paling banyak memuat kata yang ditanyakan. Kecocokan yang lemah lebih baik tidak dijawab. */
export function answerFromText(p: Project, run: Run): Answer | undefined {
  const words = wordsOf(plain(run.prompt)), line = lookUp(p, plain(run.prompt))[0], task = best(workOf(p).filter((t) => t.id !== run.taskId), (t) => score(words, t.title))[0];
  const lineScore = line ? score(words, line.line) : 0, taskScore = task ? score(words, task.title) : 0;
  if (Math.max(lineScore, taskScore) <= words.length / 2) return;
  if (taskScore > lineScore) return { reply: taskLine(p, task), steps: [`Membaca ${codeOf(p, task)}`] };
  if (line) return { reply: `Menurut ${line.name}: ${line.line}${/\bcukup(kah)?\b/i.test(run.prompt) ? "\n\nCukup atau tidaknya belum tercatat, jadi perlu kalian cek sendiri." : ""}`, steps: [`Membaca ${line.name}`] };
}

/** Pertanyaan tentang keadaan project dijawab dari datanya. Kosong kalau pertanyaannya bukan tentang itu. */
export function answerFromProject(p: Project, run: Run): Answer | undefined {
  const text = plain(run.prompt).toLowerCase(), asks = (r: RegExp) => r.test(text), now = today(), me = run.requestedBy;
  if (isMaking(text)) return;
  const say = (reply: string, ...steps: string[]): Answer => ({ reply, steps: steps.length ? steps : ["Membaca Tugas"] });
  // Permintaan ini sendiri tercatat sebagai tugas sementara, jadi tidak ikut dihitung.
  const work = workOf(p).filter((t) => t.id !== run.taskId), open = work.filter((t) => t.status !== "selesai").sort(byDue), done = work.length - open.length;
  const drafts = p.outputs.flatMap((o) => o.units.filter((u) => u.draft).map((u) => `${currentContent(u).heading} di ${o.name}`));
  const words = wordsOf(text);

  if (asks(/tertahan|terhambat|menahan|macet|kendala|hambatan/)) {
    const stuck = open.filter((t) => t.blocked), waiting = drafts.length ? `${stuck.length ? "\n\n" : " "}Ada juga ${drafts.length} draf yang menunggu Ketua: ${drafts.join(", ")}.` : "";
    return say((stuck.length ? `${stuck.length} tugas tertahan:\n${stuck.map((t) => `${row(p, t)}: ${t.blocked}`).join("\n")}` : "Tidak ada tugas yang tertahan.") + waiting, "Membaca Tugas", "Membaca Dokumen");
  }
  if (asks(/terlambat|telat|lewat tenggat|lewat deadline/)) { const late = open.filter((t) => t.due && t.due < now); return say(late.length ? `${late.length} tugas lewat tenggat:\n${list(p, late)}` : "Tidak ada tugas yang lewat tenggat."); }
  if (asks(/bentrok|bertabrakan|tabrakan/)) { const clashes = clashesOf(p); return say(clashes.length ? `Ada ${clashes.length} jadwal yang bentrok:\n${clashes.slice(0, 5).map((c) => `• ${c.text}`).join("\n")}` : "Tidak ada jadwal yang bentrok.", "Membaca Jadwal"); }
  if (asks(/paling banyak|paling sedikit|beban|sibuk|luang|menganggur/)) {
    const load = [...p.members, ...p.agents].map((a) => ({ name: a.name, n: open.filter((t) => t.owner === a.id).length, human: p.members.some((m) => m.id === a.id) })).filter((a) => a.n || a.human).sort((a, b) => b.n - a.n);
    const most = load.filter((a) => a.n === load[0].n);
    return say(open.length ? `${and(most.map((a) => a.name))} ${most.length > 1 ? `sama-sama memegang ${load[0].n} tugas` : `memegang tugas terbanyak, yaitu ${load[0].n}`}.\n${load.map((a) => `• ${a.name}: ${a.n} tugas`).join("\n")}` : "Semua tugas sudah selesai, jadi belum ada yang memegang tugas.");
  }
  if (asks(/perlu diperiksa|perlu disetujui|persetujuan|menunggu ketua|draf (?:apa|mana|yang)|review apa/)) return say(drafts.length ? `${drafts.length} draf menunggu persetujuan Ketua:\n${drafts.map((d) => `• ${d}`).join("\n")}` : "Tidak ada draf yang menunggu persetujuan.", "Membaca Dokumen");

  const about = asks(/siapa|kapan|tenggat|deadline|status|sampai mana|sejauh mana|progres|kemajuan|perkembangan/);
  const group = about && best(p.tasks.filter((t) => t.type === "epic"), (t) => score(words, t.title))[0];
  if (group && !asks(/siapa|kapan/)) {
    const inside = work.filter((t) => t.epicId === group.id), left = inside.filter((t) => t.status !== "selesai").sort(byDue);
    return say(`${group.title}: ${inside.length - left.length} dari ${inside.length} tugas selesai.${left.length ? `\nYang belum:\n${list(p, left)}` : ""}`);
  }
  const single = about && best([...open, ...work.filter((t) => t.status === "selesai")], (t) => score(words, t.title))[0];
  if (single) return say(taskLine(p, single), `Membaca ${codeOf(p, single)}`);

  if (asks(/progres|kemajuan|sejauh mana|sampai mana|perkembangan|persen|status|rangkum|ringkas(?:an|kan)? (?:project|proyek|minggu)|berapa tugas/)) {
    const stuck = open.filter((t) => t.blocked).length, next = open.find((t) => t.due >= now), sprint = activeSprint(p), inSprint = sprint ? work.filter((t) => t.sprintId === sprint.id) : [];
    return say(work.length ? [`${done} dari ${work.length} tugas selesai (${Math.round((done / work.length) * 100)}%).`, sprint && `${sprint.name}: ${inSprint.filter((t) => t.status === "selesai").length} dari ${inSprint.length} selesai, berakhir ${formatDate(sprint.end)}.`, stuck && `${stuck} tugas tertahan.`, drafts.length && `${drafts.length} draf menunggu Ketua.`, next && `Tenggat terdekat: ${next.title}, ${formatDate(next.due)}.`].filter(Boolean).join("\n") : "Belum ada tugas di project ini.");
  }
  if (asks(/tenggat|deadline|minggu ini|hari ini|besok|terdekat|mendesak/)) { const until = asks(/hari ini/) ? now : asks(/besok/) ? addDays(now, 1) : addDays(now, 7), soon = open.filter((t) => t.due && t.due <= until); return say(soon.length ? `${soon.length} tugas dengan tenggat sampai ${formatDate(until)}:\n${list(p, soon)}` : `Tidak ada tenggat sampai ${formatDate(until)}.`); }
  if (asks(/tugas/)) {
    const owner = asks(/tugas ?ku\b|tugas (?:aku|saya|gw|gue)\b/) ? p.members.find((m) => m.id === me) : [...p.members, ...p.agents].find((a) => a.name.toLowerCase().split(" ").some((part) => part.length > 2 && new RegExp(`\\b${part.replace(/[^\p{L}\d]/gu, "")}\\b`, "u").test(text)));
    if (owner) { const mine = open.filter((t) => t.owner === owner.id), who = owner.id === me ? "Kamu" : owner.name; return say(mine.length ? `${who} memegang ${mine.length} tugas:\n${list(p, mine)}` : `${who} tidak punya tugas yang belum selesai.`); }
    if (!words.length) return say(open.length ? `${open.length} tugas belum selesai. Yang paling dekat:\n${list(p, open)}` : "Semua tugas sudah selesai.");
  }
  if (asks(/anggota|siapa saja|timnya/)) return say(`Tim ini berisi ${p.members.length} orang:\n${p.members.map((m) => `• ${m.name} (${m.role})`).join("\n")}\nDibantu agent ${p.agents.map((a) => a.name).join(", ")}.`, "Membaca Anggota");
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Membuang kata kerja, sapaan, dan nama dokumen, supaya tinggal topiknya. */
function topicOf(prompt: string, output?: Output) {
  let topic = plain(prompt).split("\n")[0].replace(new RegExp(`^${polite}(?:${verbs})\\b\\s*`, "i"), "").replace(/[?!.]+$/, "").replace(/\s+(?:dong|ya|yuk|please|deh)$/i, "");
  topic = topic.replace(/^(?:(?:satu|sebuah|draf|bagian|section|slide|dokumen|paragraf|isi|tentang|soal|mengenai|untuk)\s+)+/i, "");
  if (output) topic = topic.replace(new RegExp(`\\s+(?:di|ke|pada|untuk)\\s+(?:${output.name.replace(/[^\p{L}\d ]/gu, "")})$`, "iu"), "").replace(/\s+(?:(?:di|ke|pada|untuk)\s+)?(?:proposal|slides?|dokumen)$/i, "");
  return topic.trim();
}
/** Bahan yang aman dibagikan ke luar tim: tanpa anggaran dan urusan internal. */
const publicFacts = (p: Project) => p.context.flatMap((c) => c.text.split(/\n|(?<=[.!?])\s+/)).map((l) => l.trim()).filter((l) => l && !/rp\s?\d|anggaran|biaya|dana|izin|rapat/i.test(l) && !l.toLowerCase().includes(p.goal.toLowerCase())).slice(0, 4);

const kinds: [RegExp, string][] = [[/^caption/i, "caption"], [/^(?:email|e-mail|surel|surat|undangan)/i, "surat"], [/^(?:pengumuman|pesan|broadcast|siaran|chat|ucapan)/i, "pesan"]];
/** Teks pendek seperti caption dan pesan dijawab langsung di obrolan, supaya tidak mengotori dokumen. */
export function shortText(p: Project, run: Run): Answer | undefined {
  if (!isMaking(run.prompt)) return;
  const topic = topicOf(run.prompt), kind = kinds.find(([r]) => r.test(topic))?.[1];
  if (!kind) return;
  const invite = /undangan|undang/i.test(topic), audience = topic.match(/(?:untuk|ke|kepada|buat)\s+(?:para\s+|semua\s+)?(tim|anggota|panitia|pengurus|peserta|juri|mentor|sponsor|pembicara|mahasiswa)\b/i)?.[1].toLowerCase();
  const what = capital(topic.replace(/^\S+\s*/, "").replace(/^(?:instagram|ig|wa|whatsapp|email|resmi|singkat)\s*/i, "").replace(/^(?:untuk|tentang|soal|ke|buat|kepada)\s+/i, "")) || p.name, steps = [...p.context.slice(0, 2).map((c) => `Membaca ${c.name}`), "Menulis teks"];
  if (kind === "pesan" && audience && /tim|anggota|panitia|pengurus/.test(audience)) {
    const work = workOf(p).filter((t) => t.id !== run.taskId), open = work.filter((t) => t.status !== "selesai").sort(byDue), soon = open.filter((t) => t.due && t.due <= addDays(today(), 7)), stuck = open.filter((t) => t.blocked);
    return { steps: ["Membaca Tugas", "Menulis teks"], reply: `Kususun dari keadaan tugas hari ini. Periksa dulu sebelum dikirim:\n\nHalo tim! Kabar ${p.name}: ${work.length - open.length} dari ${work.length} tugas sudah selesai.${soon.length ? `\n\nYang perlu selesai minggu ini:\n${list(p, soon)}` : ""}${stuck.length ? `\n\nMasih tertahan:\n${stuck.map((t) => `• ${t.title}: ${t.blocked}`).join("\n")}` : ""}\n\nKalau butuh bantuan, tulis di sini, ya.` };
  }
  const facts = publicFacts(p), goal = p.goal ? `${p.goal.replace(/\.$/, "")}.` : "", body = [goal, ...facts].filter(Boolean).join("\n");
  const text = kind === "caption" ? `${what}!\n\n${body}\n\nIkut, yuk! Ajak temanmu juga.\n#${p.name.replace(/[^\p{L}\d]/gu, "")}`
    : kind === "surat" ? `Halo [nama penerima],\n\nKami dari ${p.name} ${invite ? `mengundang ${audience ?? "kamu"} ke acara kami` : `menghubungimu soal ${what.charAt(0).toLowerCase() + what.slice(1)}`}.\n${body}\n\nKalau ada pertanyaan, balas pesan ini, ya.\n\nSalam,\n${nameOf(p, run.requestedBy)}`
      : `Halo ${audience ?? "semua"}!\n\n${what.toLowerCase() === audience ? "" : `${what}.\n`}${body}\n\nKalau ada pertanyaan, langsung tanya di sini, ya.`;
  return { steps, reply: `Kususun dari Catatan tim. Periksa dulu sebelum dipakai:\n\n${text}` };
}

/** Bagian baru yang diisi dari Catatan, Tugas, dan Anggota. */
export function newSection(p: Project, run: Run, output: Output): { content: Content; reply: string } | { reply: string } | undefined {
  if (!isMaking(run.prompt)) return;
  const topic = topicOf(run.prompt, output).slice(0, 80);
  if (topic.length < 3) return;
  const heading = capital(topic), same = output.units.find((u) => currentContent(u).heading.toLowerCase() === topic.toLowerCase());
  if (same) return { reply: `Bagian "${currentContent(same).heading}" sudah ada di ${output.name}. Tekan "Ubah" di bagian itu untuk mempersingkat atau menambah rinciannya.` };
  const is = (r: RegExp) => r.test(topic), work = workOf(p).filter((t) => t.id !== run.taskId), open = work.filter((t) => t.status !== "selesai").sort(byDue);
  const words = wordsOf(topic), facts = [...new Set(lookUp(p, topic).map((l) => l.line))].slice(0, 4), related = best(open, (t) => score(words, t.title)).slice(0, 3);
  let lines: string[] = [];
  if (is(/^(?:tujuan|sasaran|target)/i)) lines = [p.goal, ...publicFacts(p)].filter(Boolean);
  else if (is(/^(?:jadwal|timeline|linimasa|rencana waktu)/i)) lines = p.tasks.filter((t) => t.type === "epic" && t.start && t.due).sort((a, b) => a.start.localeCompare(b.start)).map((t) => `**${t.title}:** ${formatDate(t.start)} sampai ${formatDate(t.due)}`);
  else if (is(/^(?:tim|panitia|penanggung jawab|susunan panitia|struktur)/i)) lines = p.members.map((m) => { const next = open.find((t) => t.owner === m.id); return `**${m.name}** (${m.role})${next ? `: ${next.title.charAt(0).toLowerCase()}${next.title.slice(1)}` : ""}`; });
  else if (is(/risiko|kendala/i)) lines = [...open.filter((t) => t.blocked).map((t) => `**${t.title} tertahan.** ${t.blocked}.`), ...open.filter((t) => t.priority === "tinggi" && !t.blocked && t.due).slice(0, 2).map((t) => `**${t.title} terlambat.** Tenggatnya ${formatDate(t.due)}, jadi perlu dipantau.`)];
  else if (is(/^(?:penutup|kesimpulan)/i)) lines = [[`${p.name} disiapkan untuk satu tujuan: ${p.goal.charAt(0).toLowerCase()}${p.goal.slice(1).replace(/\.$/, "")}.`, ...publicFacts(p).slice(0, 2)].join(" "), "Kami terbuka untuk pertanyaan dan masukan sebelum rencana ini dijalankan."];
  else lines = [...facts, ...related.map((t) => `${t.title} (${nameOf(p, t.owner)}${t.due ? `, ${formatDate(t.due)}` : ""})`)];
  const known = lines.length > 0, prose = is(/^(?:penutup|kesimpulan)/i) && output.type === "doc";
  const body = !known ? "- Poin utama: belum diisi\n- Penanggung jawab: belum diisi\n- Tanggal: belum diisi" : prose ? lines.join("\n\n") : lines.slice(0, output.type === "slides" ? 4 : 8).map((l) => `- ${l}`).join("\n");
  return { content: { heading, body, ...(output.type === "slides" && { layout: "poin" as const }) }, reply: known ? `Bagian "${heading}" sudah kutambahkan ke ${output.name}. Drafnya menunggu persetujuan Ketua.` : `Catatan belum membahas ini, jadi "${heading}" baru berupa kerangka. Isi poinnya, atau tambahkan bahannya ke Catatan lalu minta lagi.` };
}

/** Memendekkan atau menambah isi satu bagian. Kosong kalau tidak ada yang bisa diubah. */
export function reshape(p: Project, content: Content, action: "singkat" | "rinci", taskId = ""): string | undefined {
  const { body, heading } = content;
  if (action === "singkat") {
    if (/^\|/m.test(body)) return;
    const items = body.split("\n").filter((l) => /^(?:[-•]|\d+\.)\s/.test(l));
    const short = items.length > 2 ? items.slice(0, Math.ceil(items.length / 2)).join("\n") : body.split(/\n{2,}/).map((part) => part.split(/(?<=[.!?])\s+/)[0]).join("\n\n");
    return short.length < body.length ? short : undefined;
  }
  const words = wordsOf(`${heading} ${body}`).slice(0, 30), facts = [...new Set(p.context.flatMap((c) => c.text.split(/\n|(?<=[.!?])\s+/)).map((l) => l.trim()))].filter((l) => l && !body.includes(l) && score(words, l) > 0).slice(0, 3);
  const next = best(workOf(p).filter((t) => t.id !== taskId && t.status !== "selesai" && !body.includes(t.title)), (t) => score(wordsOf(heading), t.title)).slice(0, 2).map((t) => `${t.title} dikerjakan ${nameOf(p, t.owner)}${t.due ? ` sampai ${formatDate(t.due)}` : ""}.`);
  const extra = [...facts, ...next];
  return extra.length ? `${body}\n\n${extra.map((l) => `- ${l}`).join("\n")}` : undefined;
}

/** Tiga tugas awal untuk satu topik, dibagikan ke anggota yang tugasnya paling sedikit. */
export function splitWork(p: Project, run: Run): ProposedTask[] {
  const topic = plain(run.prompt).split("\n")[0].replace(/[?!.]+$/, "").replace(new RegExp(`^${polite}(?:(?:${verbs}|bagi|bagikan|pecah|pecahkan)\\b\\s*)?`, "i"), "").replace(/\b(?:menjadi|jadi|jadikan)\s+(?:\S+\s+)?tugas\b.*$/i, "").replace(/^(?:daftar\s+)?tugas\s*(?:baru\s*)?(?:untuk|tentang|soal)?\s*/i, "").replace(/\s+(?:dong|ya|yuk)$/i, "").trim();
  const name = /^(?:persiapan|kerjaan|pekerjaan|semua)?$/i.test(topic) ? p.name : topic.slice(0, 60), now = today();
  const load = (id: string) => workOf(p).filter((t) => t.owner === id && t.status !== "selesai").length;
  const people = [...p.members].sort((a, b) => load(a.id) - load(b.id)), owner = (i: number) => people[i % people.length].id;
  return [
    { title: `Tulis kebutuhan ${name}`, owner: owner(0), due: addDays(now, 3), priority: "tinggi", description: "Catat bahan, orang, dan biaya yang dibutuhkan." },
    { title: `Siapkan bahan ${name}`, owner: owner(1), due: addDays(now, 6), priority: "sedang", description: "Kumpulkan semua yang ada di daftar kebutuhan." },
    { title: `Cek kesiapan ${name}`, owner: owner(2), due: addDays(now, 9), priority: "sedang", description: "Pastikan tidak ada yang tertinggal, lalu kabari tim." },
  ];
}

/** Hal yang belum lengkap di project ini, untuk Reviewer. */
export function reviewOf(p: Project, run: Run): Answer {
  const open = workOf(p).filter((t) => t.id !== run.taskId && t.status !== "selesai"), count = (n: number, text: string) => n > 0 && `• ${n} ${text}`;
  const empty = p.outputs.filter((o) => !o.units.length).map((o) => o.name);
  const found = [count(open.filter((t) => t.blocked).length, "tugas tertahan"), count(open.filter((t) => t.due && t.due < today()).length, "tugas lewat tenggat"), count(open.filter((t) => !t.due).length, "tugas belum punya tenggat"), count(clashesOf(p).length, "jadwal bentrok"), count(p.outputs.flatMap((o) => o.units).filter((u) => u.draft).length, "draf menunggu Ketua"), empty.length > 0 && `• ${empty.join(" dan ")} masih kosong`, !p.context.length && "• Catatan masih kosong, jadi isinya belum bisa kubandingkan"].filter(Boolean);
  return { steps: ["Membaca Dokumen", "Membaca Tugas", "Membaca Jadwal"], reply: found.length ? `Yang perlu diperhatikan:\n${found.join("\n")}` : "Dokumen, tugas, dan jadwalnya sudah lengkap." };
}

/** Contoh permintaan yang pasti menghasilkan sesuatu untuk isi project saat ini. */
export function ideasFor(p: Project): string[] {
  const open = workOf(p).filter((t) => t.status !== "selesai");
  return [open.some((t) => t.blocked) ? "Apa saja yang tertahan?" : open.some((t) => t.due) ? "Tenggat minggu ini apa saja?" : "", open.length > 2 ? "Siapa yang tugasnya paling banyak?" : "Bagi persiapan jadi tugas", "Buatkan pengumuman untuk tim"].filter(Boolean);
}
export const helpText = (p: Project) => `Yang bisa kubantu di sini:\n${["Menjawab pertanyaan tentang tugas, tenggat, dan Catatan", "Menulis bagian baru di dokumen", "Membagi pekerjaan menjadi tugas", "Menulis caption, pesan, atau surat"].map((l) => `• ${l}`).join("\n")}\nCoba "${ideasFor(p)[0]}"`;
