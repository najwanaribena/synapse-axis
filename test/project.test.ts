import { clashesOf } from "../src/state/clashes";
import { toCsv, toIcs } from "../src/lib/export";
import { describe, expect, test } from "bun:test";
import { apply, beginRun, type Command, contentKey, createSample, day, diffOutput, failInterrupted, finishRun, isDate, type Output, type Project, perform, type RunResult, serializeOutput, skippedIn, upgrade } from "../src/shared";

const run = (p: Project, actor: string, ...commands: Command[]) => commands.reduce((acc, c) => apply(acc, actor, c), p);
const ask = (p: Project, actor: string, text: string, more: object = {}) => apply(p, actor, { type: "thread.send", thread: crypto.randomUUID(), fresh: true, text, ...more });
const finish = (p: Project, result: Partial<Parameters<typeof finishRun>[2]> = {}) => { const { id } = p.runs.at(-1)!; return finishRun(beginRun(p, id), id, { reply: "Selesai.", changes: [], ...result }); };
const proposal = (p: Project) => p.outputs[0];
const unit = (p: Project, id: string) => proposal(p).units.find((u) => u.id === id);

describe("berkas hasil", () => {
  test("isi yang tidak disentuh agent tidak menjadi draf", () => {
    for (const o of createSample().outputs) expect(diffOutput(o, serializeOutput(o))).toEqual([]);
  });
  test("mengenali bagian yang diubah, diganti judulnya, dan baru", () => {
    const o = proposal(createSample());
    const text = serializeOutput(o).replace("## Rencana acara {#strategi}", "## Susunan acara {#strategi}") + "\n## Risiko\n\nIzin terlambat.\n";
    const changes = diffOutput(o, text);
    expect(changes.map((c) => c.content.heading)).toEqual(["Susunan acara", "Risiko"]);
    expect(changes[0].unitId).toBe("strategi");
  });
  test("bagian yang hilang atau bertukar di berkas dilaporkan, bukan dijalankan", () => {
    const o = proposal(createSample()), [first, second, ...rest] = o.units, file = (units: Output["units"]) => serializeOutput({ ...o, units });
    expect(skippedIn(o, file(o.units))).toEqual({ missing: [], moved: false });
    expect(skippedIn(o, file([first, ...rest]))).toEqual({ missing: [second.official!.heading], moved: false });
    expect(skippedIn(o, file([second, first, ...rest]))).toEqual({ missing: [], moved: true });
  });
  test("slide yang rusak ditolak", () => { expect(() => diffOutput(createSample().outputs[1], "bukan json")).toThrow(); });
});

describe("alur agent", () => {
  test("permintaan membuat draf, lalu persetujuan Ketua menyelesaikan tugas", () => {
    let p = ask(createSample(), "budi", "@penulis tulis bagian risiko");
    const r = p.runs.at(-1)!;
    expect(r).toMatchObject({ agentId: "penulis", state: "antre", thread: p.threads.at(-1)!.id });
    p = finish(p, { changes: [{ outputId: "proposal", unitId: "risiko", content: { heading: "Risiko", body: "Izin terlambat." } }] });
    expect(p.tasks.find((t) => t.id === r.taskId)).toMatchObject({ status: "review", outputId: "proposal" });
    expect(p.runs.at(-1)!.did).toEqual([{ text: "Draf Proposal: Risiko", view: "proposal", unitId: "risiko" }]);
    expect(() => apply(p, "budi", { type: "draft.approve", outputId: "proposal", unitId: "risiko" })).toThrow("Hanya Ketua");
    p = apply(p, "rina", { type: "draft.approve", outputId: "proposal", unitId: "risiko" });
    expect(unit(p, "risiko")?.official?.body).toBe("Izin terlambat.");
    expect(p.tasks.find((t) => t.id === r.taskId)?.status).toBe("selesai");
  });
  test("satu permintaan bisa mengubah beberapa dokumen dan membuat yang baru", () => {
    const content = { heading: "Isi", body: "Baru" };
    const p = finish(ask(createSample(), "budi", "rapikan semuanya"), { created: [{ id: "baru", name: "Pengumuman", type: "doc" }, { id: "kosong", name: "Kosong", type: "doc" }], changes: [{ outputId: "proposal", unitId: "jadwal", content }, { outputId: "slides", unitId: "s2", content }, { outputId: "baru", unitId: "u", content }] });
    expect(p.outputs.map((o) => [o.name, o.units.filter((u) => u.draft?.content === content).length])).toEqual([["Proposal", 1], ["Slides sponsor", 1], ["Pengumuman", 1]]);
    expect(p.outputs.at(-1)!.units[0].official).toBeNull();
  });
  test("hasil dari run yang dibatalkan diabaikan", () => {
    let p = ask(createSample(), "budi", "ubah");
    const r = p.runs.at(-1)!;
    p = apply(beginRun(p, r.id), "budi", { type: "run.cancel", runId: r.id });
    expect(finishRun(p, r.id, { reply: "x", changes: [] })).toBe(p);
  });
  test("permintaan yang gagal atau dibatalkan tidak meninggalkan tugas", () => {
    const start = createSample(), asked = ask(start, "budi", "ubah"), r = asked.runs.at(-1)!;
    expect(failInterrupted(asked).tasks).toHaveLength(start.tasks.length);
    expect(apply(asked, "budi", { type: "run.cancel", runId: r.id }).tasks).toHaveLength(start.tasks.length);
    const talked = apply(asked, "rina", { type: "task.comment", taskId: r.taskId, text: "Ini penting" });
    expect(failInterrupted(talked).tasks.find((t) => t.id === r.taskId)?.status).toBe("todo");
  });
  test("jawaban agent tetap terbaca setelah riwayat pekerjaannya dibuang", () => {
    let p = ask(createSample(), "budi", "Pertanyaan pertama");
    const answer = p.messages.at(-1)!.id, thread = p.threads.at(-1)!.id;
    p = finish(p, { reply: "Jawaban pertama" });
    for (let i = 0; i < 80; i++) p = finish(apply(p, "budi", { type: "thread.send", thread, text: `Tanya ${i}` }), { reply: `Jawab ${i}` });
    expect(p.runs).toHaveLength(80);
    expect(p.messages.find((m) => m.id === answer)).toMatchObject({ text: "Jawaban pertama", runId: undefined });
  });
  test("run yang terputus ditandai gagal", () => {
    const p = failInterrupted(ask(createSample(), "budi", "ubah"));
    expect(p.runs.at(-1)?.state).toBe("gagal");
  });
});

describe("tugas", () => {
  test("tolak dan kembalikan versi", () => {
    let p = run(createSample(), "rina", { type: "draft.approve", outputId: "proposal", unitId: "anggaran" });
    expect(unit(p, "anggaran")?.official?.body).toContain("Total");
    p = apply(p, "rina", { type: "unit.restore", outputId: "proposal", unitId: "anggaran" });
    expect(unit(p, "anggaran")?.official?.body).toContain("masih disusun");
  });
  test("tugas tidak bisa saling menunggu, dan tanggalnya harus nyata", () => {
    const p = apply(createSample(), "rina", { type: "task.add", task: { title: "Tugas A", owner: "rina", status: "selesai" } }), a = p.tasks[0].id;
    expect(p.tasks[0].doneAt).toBeGreaterThan(0);
    const q = apply(p, "rina", { type: "task.add", task: { title: "Tugas B", owner: "rina", dependsOn: [a] } }), b = q.tasks[0].id;
    expect(() => apply(q, "rina", { type: "task.update", taskId: a, patch: { dependsOn: [b] } })).toThrow("saling menunggu");
    expect(() => apply(p, "rina", { type: "task.add", task: { title: "Terbalik", owner: "rina", start: "2026-12-02", due: "2026-12-01" } })).toThrow("sebelum tenggat");
    expect(["2026-02-31", "2026-99-99", "0002-01-01"].some(isDate)).toBe(false);
    expect(isDate("2028-02-29")).toBe(true);
  });
  test("menolak data yang tidak masuk akal", () => {
    const p = createSample();
    expect(() => apply(p, "budi", { type: "task.update", taskId: "t3", patch: { start: "2027-02-01", due: "2027-01-01" } })).toThrow("sebelum tenggat");
    expect(() => apply(p, "budi", { type: "task.add", task: { title: "Coba", owner: "orang-lain" } })).toThrow("Penanggung jawab");
    expect(() => apply(p, "rina", { type: "task.update", taskId: "t1", patch: { status: "selesai" } })).toThrow("punya draf");
    expect(() => apply(p, "penyusup", { type: "task.delete", taskId: "t1" })).toThrow("bukan anggota");
  });
});

describe("sprint dan kelompok", () => {
  test("menyelesaikan sprint memindahkan sisanya dan mencatat hasilnya", () => {
    let p = createSample();
    expect(() => apply(p, "budi", { type: "sprint.complete", sprintId: "s3", moveTo: "s4" })).toThrow("Hanya Ketua");
    expect(() => apply(p, "rina", { type: "sprint.start", sprintId: "s4" })).toThrow("Selesaikan Sprint 3");
    p = run(p, "rina", { type: "sprint.complete", sprintId: "s3", moveTo: "s4" }, { type: "sprint.start", sprintId: "s4" });
    expect(p.sprints.find((s) => s.id === "s3")).toMatchObject({ state: "selesai", completed: 3 });
    expect(p.tasks.find((t) => t.id === "t2")?.sprintId).toBe("s4");
    expect(p.sprints.find((s) => s.id === "s4")).toMatchObject({ state: "aktif", committed: 10 });
  });
  test("kelompok tidak bisa masuk sprint, dan menghapusnya melepas isinya", () => {
    const p = createSample();
    expect(() => apply(p, "rina", { type: "task.add", task: { title: "Coba", owner: "rina", type: "epic", sprintId: "s4" } })).toThrow("Kelompok");
    const next = apply(p, "rina", { type: "task.delete", taskId: "web" });
    expect(next.tasks.find((t) => t.id === "t21")?.epicId).toBe("");
  });
  test("tugas baru mendapat nomor berikutnya", () => {
    const p = createSample(), next = apply(p, "budi", { type: "task.add", task: { title: "Coba", owner: "budi" } });
    expect(next.tasks[0].no).toBe(p.lastNo + 1);
    expect(new Set(next.tasks.map((t) => t.no)).size).toBe(next.tasks.length);
  });
  test("data lama dilengkapi saat dibuka", () => {
    const { key: _, sprints: __, rules: ___, lastNo: ____, ...old } = createSample();
    const p = upgrade({ ...old, tasks: old.tasks.map(({ no: _n, type: _t, epicId: _e, sprintId: _s, ...t }) => t) } as unknown as Project);
    expect(p).toMatchObject({ key: "HACK", sprints: [], rules: [] });
    expect(upgrade(p)).toBe(p);
  });
  test("obrolan lama dengan agent menjadi thread tanpa kehilangan pesan", () => {
    const now = createSample(), at = Date.now();
    const { threads: _, ...old } = { ...now, channels: [{ id: "tanya", name: "tanya-synapse", createdBy: "rina", agentId: "synapse" }, ...now.channels], calls: [], messages: [
      { id: "a", thread: "tanya", from: "sari", text: "di mana tempatnya?", at }, { id: "b", thread: "tanya", from: "synapse", text: "Aula.", at, replyTo: "a" },
      { id: "c", thread: "budi", from: "budi", text: "berapa?", at }, { id: "d", thread: "grup", from: "synapse", text: "", at, runId: "r1" }] };
    const p = upgrade(old as unknown as Project);
    expect(p.threads.map((t) => [t.id, t.title, t.createdBy])).toEqual([["tanya", "Di mana tempatnya?", "sari"], ["budi", "Berapa?", "budi"]]);
    expect(p.channels.map((c) => c.id)).toEqual(["sponsor", "publikasi"]);
    expect(p.messages).toHaveLength(4);
    expect(p.messages.at(-1)).toMatchObject({ runId: undefined, text: now.runs[0].reply });
    expect(upgrade(p)).toBe(p);
  });
});

describe("otomasi", () => {
  test("masalah baru langsung diperiksa, dan jawabannya menjadi komentar", () => {
    let p = apply(createSample(), "budi", { type: "task.add", task: { title: "Halaman kosong", owner: "dimas", type: "bug" } });
    const bug = p.tasks.find((t) => t.title === "Halaman kosong")!, r = p.runs.at(-1)!;
    expect(r).toMatchObject({ agentId: "reviewer", aboutTaskId: bug.id, state: "antre" });
    p = finish(p, { reply: "Tambahkan langkahnya." });
    expect(p.threads.filter((t) => t.id === r.thread)).toHaveLength(1);
    expect(p.tasks.find((t) => t.id === bug.id)?.comments.at(-1)).toMatchObject({ from: "reviewer", text: "Tambahkan langkahnya." });
  });
  test("aturan yang dimatikan tidak jalan", () => {
    const p = run(createSample(), "budi", { type: "rule.toggle", ruleId: "o1", enabled: false }, { type: "task.add", task: { title: "Halaman kosong", owner: "dimas", type: "bug" } });
    expect(p.runs).toHaveLength(1);
  });
  test("tertahan menaikkan prioritas", () => {
    const p = apply(createSample(), "budi", { type: "task.update", taskId: "t26", patch: { blocked: "Menunggu juri" } });
    expect(p.tasks.find((t) => t.id === "t26")).toMatchObject({ priority: "tinggi", blocked: "Menunggu juri" });
  });
});

describe("unduhan", () => {
  test("isi yang mirip rumus tidak dijalankan Excel, dan baris ICS tidak lebih dari 75 byte", () => {
    const p = apply(createSample(), "budi", { type: "task.add", task: { title: '=1+1 "coba", ya', owner: "budi", due: "2027-01-31" } });
    expect(toCsv(p, p.tasks.slice(0, 1))).toContain(`"'=1+1 ""coba"", ya"`);
    const ics = toIcs(p, [{ ...p.tasks[0], title: "é".repeat(100) }]);
    expect(ics).toContain("DTEND;VALUE=DATE:20270201");
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
});

describe("pemberitahuan", () => {
  const to = (p: Project, id: string) => p.notices.filter((n) => n.to === id).map((n) => n.text);
  const quiet = () => ({ ...createSample(), notices: [] });
  test("sampai ke orang yang berkepentingan, bukan ke pelakunya", () => {
    let p = run(quiet(), "rina", { type: "task.add", task: { title: "Pesan kaus", owner: "sari" } }, { type: "task.add", task: { title: "Pesan topi", owner: "rina" } });
    expect(to(p, "sari")).toEqual(['memberimu tugas "Pesan kaus"']);
    expect(p.notices).toHaveLength(1);
    p = apply(p, "sari", { type: "task.comment", taskId: p.tasks[1].id, text: "Ukuran apa?" });
    expect(to(p, "rina")).toEqual(['mengomentari "Pesan kaus"']);
    p = apply(p, "budi", { type: "message.send", thread: "grup", text: "@dimas tolong cek" });
    expect(to(p, "dimas")[0]).toStartWith("menyebutmu di obrolan");
  });
  test("peminta tahu drafnya diputuskan", () => {
    const p = apply(quiet(), "rina", { type: "draft.approve", outputId: "proposal", unitId: "anggaran" });
    expect(to(p, "budi")).toEqual(['menyetujui draf "Anggaran"']);
  });
  test("hanya Ketua yang mengubah project, semua anggota boleh mengubah catatan", () => {
    const edit = { type: "project.update", name: "Hackathon Baru", goal: "", icon: "🚀" } as const;
    expect(() => apply(quiet(), "budi", edit)).toThrow("Hanya Ketua");
    expect(apply(quiet(), "rina", edit)).toMatchObject({ name: "Hackathon Baru", key: "HACK" });
    expect(apply(quiet(), "budi", { type: "context.update", contextId: "c1", name: "Brief", text: "Baru" }).context[0]).toMatchObject({ text: "Baru", addedBy: "rina" });
  });
});

describe("agent mengendalikan project", () => {
  const act = (asker: string, actions: unknown[], start = createSample()) => { const p = ask(start, asker, "kerjakan"); return finish(p, { actions }); };
  const last = (p: Project) => p.runs.at(-1)!;
  test("menyebut benda dengan namanya, dan perintah berikutnya mengenal yang baru dibuat", () => {
    const p = act("budi", [
      { type: "task.add", title: "Dokumentasi", task: undefined, ...{ owner: "Sari" } },
      { type: "task.add", title: "Beli kabel", due: day(2) }, { type: "task.add", title: "Beli lampu", due: day(60) },
      { type: "task.add", task: { title: "Lapangan", type: "epic" } },
      { type: "task.add", task: { title: "Pasang tenda", owner: "dimas", epicId: "Lapangan", sprintId: "aktif", dependsOn: ["HACK-29"], checklist: ["Sewa", "Pasang"] } },
      { type: "task.update", taskId: "Pasang tenda", status: "jalan" },
      { type: "task.comment", taskId: "HACK-29", text: "Jangan lupa izin" },
      { type: "context.add", name: "Rapat", text: "Tenda biru" }, { type: "message.send", thread: "umum", text: "Tenda sudah dibagi, @sari" },
    ]);
    const tent = p.tasks.find((t) => t.title === "Pasang tenda")!;
    expect(tent).toMatchObject({ owner: "dimas", sprintId: "s3", status: "jalan", requestedBy: "budi", epicId: p.tasks.find((t) => t.title === "Lapangan")!.id });
    expect(tent.checklist.map((c) => [c.text, c.done])).toEqual([["Sewa", false], ["Pasang", false]]);
    expect(p.context.at(-1)).toMatchObject({ name: "Rapat", addedBy: "budi" });
    expect(p.messages.at(-1)).toMatchObject({ thread: "grup", from: "synapse" });
    expect(p.notices.some((n) => n.to === "sari" && n.text.startsWith("menyebutmu"))).toBe(true);
    expect(p.tasks.flatMap((t) => t.comments).at(-1)).toBeDefined();
    expect(last(p).did).toHaveLength(9);
    expect(["Beli kabel", "Beli lampu"].map((title) => p.tasks.find((t) => t.title === title)!.sprintId)).toEqual(["s3", ""]);
    expect(last(p).reply).toBe("Selesai.");
    expect(p.activity[0].actor).toBe("synapse");
    expect(p.tasks.some((t) => t.id === last(p).taskId)).toBe(false);
  });
  test("yang menghapus atau memutuskan menunggu satu klik", () => {
    const p = act("rina", [{ type: "draft.approve", outputId: "Proposal", unitId: "Anggaran" }, { type: "task.delete", taskId: "HACK-1" }, { type: "task.update", taskId: "HACK-2", priority: "rendah" }]);
    expect(unit(p, "anggaran")!.draft).not.toBeNull();
    expect(last(p)).toMatchObject({ asks: [{ text: 'Setujui draf "Anggaran" di Proposal' }, {}], did: [{}] });
    expect(() => apply(p, "budi", { type: "run.confirm", runId: last(p).id, ok: true })).toThrow("Hanya Ketua");
    const yes = apply(p, "rina", { type: "run.confirm", runId: last(p).id, ok: true });
    expect(unit(yes, "anggaran")!.draft).toBeNull(); expect(yes.tasks).toHaveLength(p.tasks.length - 1); expect(last(yes)).toMatchObject({ asks: undefined, did: [{}, {}, {}] });
    expect(() => apply(yes, "rina", { type: "run.confirm", runId: last(p).id, ok: true })).toThrow("sudah diputuskan");
    const no = apply(p, "rina", { type: "run.confirm", runId: last(p).id, ok: false });
    expect(no.tasks).toHaveLength(p.tasks.length); expect(last(no).did!.filter((d) => d.failed)).toHaveLength(2);
  });
  test("agent tidak melebihi hak peminta, dan yang salah dilaporkan tanpa menggagalkan sisanya", () => {
    const p = act("budi", [{ type: "draft.approve", outputId: "Proposal", unitId: "Anggaran" }, { type: "task.update", taskId: "HACK-999", status: "selesai" }, { type: "member.remove", memberId: "sari" }, { type: "thread.send", thread: "x", text: "lagi", fresh: true }, "ngawur", { type: "context.add", name: "Aman", text: "Isi" }]);
    expect(last(p).asks).toBeUndefined();
    expect(p.members).toHaveLength(4); expect(p.runs).toHaveLength(2);
    expect(p.context.at(-1)!.name).toBe("Aman");
    for (const part of ["Hanya Ketua", '"HACK-999" tidak ada', '"member.remove" tidak dikenal', '"thread.send" tidak dikenal']) expect(last(p).reply).toContain(part);
  });
  test("tugas dari agent tidak memicu otomasi, jadi tidak berputar", () => {
    expect(act("budi", [{ type: "task.add", task: { title: "Halaman rusak", type: "bug" } }]).runs).toHaveLength(2);
  });
  test("tiap perintah yang dikenal punya kalimatnya, dan catatan lama bisa dikembalikan", () => {
    const p = act("rina", [
      { type: "context.update", contextId: "Brief acara", text: "Baru" }, { type: "sprint.update", sprintId: "Sprint 4", goal: "Beres" }, { type: "sprint.complete", sprintId: "aktif", moveTo: "Sprint 4" }, { type: "sprint.start", sprintId: "Sprint 4" },
      { type: "rule.toggle", ruleId: 1, enabled: false }, { type: "rule.delete", ruleId: "2" }, { type: "output.update", outputId: "Proposal", name: "Proposal sponsor" }, { type: "output.delete", outputId: "Slides sponsor" },
      { type: "channel.add", name: "lapangan" }, { type: "channel.delete", channelId: "#sponsor" }, { type: "project.update", goal: "Baru" }, { type: "agent.add", name: "Peneliti" }, { type: "agent.delete", agentId: "Desainer" }, { type: "context.delete", contextId: "2-keputusan-tim.md" },
    ]);
    expect(last(p).reply).toBe("Selesai.");
    expect([last(p).did!.length, last(p).asks!.length]).toEqual([6, 8]);
    expect(p.context[0]).toMatchObject({ text: "Baru", previous: { name: "Brief acara" } });
    const done = apply(p, "rina", { type: "run.confirm", runId: last(p).id, ok: true });
    expect(last(done).did!.some((d) => d.failed)).toBe(false);
    expect(done).toMatchObject({ goal: "Baru", outputs: [{ name: "Proposal sponsor" }] }); expect(done.sprints.find((s) => s.id === "s4")!.state).toBe("aktif");
  });
  test("perintah tanpa isi tidak mengubah apa-apa", () => { const p = createSample(); expect(perform(p, p.runs[0], [])).toEqual({ project: p, did: [], asks: [], failed: [] }); });
});

describe("obrolan", () => {
  test("menyebut agent di saluran memulai thread, dan salurannya cukup menunjuk ke sana", () => {
    const start = createSample(), p = apply(start, "rina", { type: "message.send", thread: "sponsor", text: "@synapse kapan proposal dikirim?" }), thread = p.threads.at(-1)!;
    expect(thread).toMatchObject({ title: "Kapan proposal dikirim?", from: "sponsor", createdBy: "rina" });
    expect(p.messages.filter((m) => m.thread === "sponsor").at(-1)).toMatchObject({ opens: thread.id });
    expect(p.messages.filter((m) => m.thread === thread.id)).toHaveLength(2);
    expect(p.runs.at(-1)!.thread).toBe(thread.id);
  });
  test("semua anggota bisa melanjutkan thread, dan menyapa orang tidak memanggil agent", () => {
    const start = createSample(), say = (text: string, thread = "konsumsi") => apply(start, "sari", { type: "thread.send", thread, text });
    expect(say("Termasuk air minum?").runs.at(-1)).toMatchObject({ thread: "konsumsi", requestedBy: "sari", agentId: "synapse" });
    expect(say("@budi sudah kamu cek?").runs).toHaveLength(1);
    expect(say("@budi sudah kamu cek?").notices[0]).toMatchObject({ to: "budi", view: "agent", thread: "konsumsi" });
    expect(say("tugaskan ke @budi").runs).toHaveLength(2);
    expect(() => say("Halo", "tidak-ada")).toThrow("sudah dihapus");
    expect(() => apply(start, "sari", { type: "message.send", thread: "konsumsi", text: "x" })).toThrow("sudah tidak ada");
  });
  test("thread dihapus pembuatnya atau Ketua, tidak selagi agent bekerja", () => {
    const p = createSample(), busy = apply(p, "budi", { type: "thread.send", thread: "konsumsi", text: "Cek lagi" });
    expect(() => apply(p, "sari", { type: "thread.delete", threadId: "konsumsi" })).toThrow("Hanya Ketua");
    expect(() => apply(busy, "budi", { type: "thread.delete", threadId: "konsumsi" })).toThrow("masih bekerja");
    const gone = apply(p, "budi", { type: "thread.delete", threadId: "konsumsi" });
    expect(gone.messages.some((m) => m.thread === "konsumsi")).toBe(false);
    expect(apply(p, "rina", { type: "thread.update", threadId: "konsumsi", title: "Konsumsi" }).threads.find((t) => t.id === "konsumsi")!.title).toBe("Konsumsi");
  });
  test("pertanyaan tidak meninggalkan tugas, permintaan draf tetap tercatat", () => {
    const p = ask(createSample(), "rina", "Apa peserta bayar?"), { taskId } = p.runs.at(-1)!;
    expect(finish(p).tasks.some((t) => t.id === taskId)).toBe(false);
    expect(finish(p, { changes: [{ outputId: "proposal", unitId: "x", content: { heading: "Risiko", body: "Isi" } }] }).tasks.find((t) => t.id === taskId)?.status).toBe("review");
  });
  test("alamat email tidak memanggil agent", () => {
    const p = createSample();
    expect(apply(p, "budi", { type: "message.send", thread: "grup", text: "Kirim ke info@penulis.com" }).runs).toHaveLength(p.runs.length);
  });
  test("pesan terlama dibuang bersama balasannya", () => {
    let p = apply({ ...createSample(), messages: [], channels: [] }, "budi", { type: "message.send", thread: "grup", text: "Awal" });
    p = apply(p, "rina", { type: "message.send", thread: "grup", text: "Balasan", replyTo: p.messages[0].id });
    for (let i = 0; i < 999; i++) p = apply(p, "budi", { type: "message.send", thread: "grup", text: `Pesan ${i}` });
    expect(p.messages).toHaveLength(999);
    expect(p.messages.some((m) => m.replyTo)).toBe(false);
  });
  test("saluran: nama dirapikan, tidak boleh kembar, dan pesannya ikut terhapus", () => {
    const p = apply(createSample(), "budi", { type: "channel.add", name: "Hari Lomba!" });
    expect(p.channels.at(-1)!.name).toBe("hari-lomba");
    expect(() => apply(p, "sari", { type: "channel.add", name: "hari lomba" })).toThrow("sudah ada");
    expect(() => apply(p, "budi", { type: "channel.delete", channelId: "sponsor" })).toThrow("Hanya Ketua");
    expect(apply(p, "rina", { type: "channel.delete", channelId: "sponsor" }).messages.some((m) => m.thread === "sponsor")).toBe(false);
  });
  test("call berpindah, selesai saat kosong, dan catatannya masuk obrolan", () => {
    let p = run(createSample(), "rina", { type: "call.join", thread: "publikasi" }, { type: "call.join", thread: "grup" });
    expect(p.calls.map((h) => [h.thread, h.people])).toEqual([["publikasi", ["sari", "dimas"]], ["grup", ["rina"]]]);
    p = apply(p, "rina", { type: "call.leave", thread: "grup", note: "Poster A3" });
    expect(p.calls).toHaveLength(1);
    expect(p.messages.at(-1)!.text).toBe("Catatan room:\nPoster A3");
  });
});

describe("anggota", () => {
  test("Ketua menyerahkan peran lalu tidak bisa mengeluarkan orang", () => {
    const p = apply(createSample(), "rina", { type: "member.lead", memberId: "budi" });
    expect(p.members.filter((m) => m.role === "Ketua").map((m) => m.id)).toEqual(["budi"]);
    expect(() => apply(p, "rina", { type: "member.remove", memberId: "sari" })).toThrow("Hanya Ketua");
    const next = apply(p, "budi", { type: "member.remove", memberId: "sari" });
    expect(next.calls[0].people).toEqual(["dimas"]);
    expect(next.tasks.length).toBe(p.tasks.length);
  });
});

test("jadwal bentrok: tugas yang ditunggu belum selesai, dan satu orang dengan dua tugas", () => {
  const p = createSample(), late = run(p, "rina", { type: "task.update", taskId: "t3", patch: { due: "2099-01-01" } });
  expect(clashesOf(p).every((c) => c.tasks[0].owner === c.tasks[1].owner)).toBe(true);
  expect(clashesOf(late).some((c) => c.text.includes("mulai sebelum"))).toBe(true);
  expect(clashesOf(run(p, "rina", { type: "task.update", taskId: "t22", patch: { status: "selesai" } })).some((c) => c.id.includes("t22"))).toBe(false);
});

test("menghapus dokumen melepas tugasnya, hanya oleh Ketua", () => {
  const p = createSample();
  expect(() => apply(p, "budi", { type: "output.delete", outputId: "proposal" })).toThrow("Hanya Ketua");
  const next = apply(p, "rina", { type: "output.delete", outputId: "proposal" });
  expect(next.outputs).toHaveLength(1); expect(next.tasks.some((t) => t.outputId === "proposal")).toBe(false); expect(next.tasks.find((t) => t.id === "t1")!.status).toBe("selesai");
});

test("halaman web disimpan utuh sebagai satu draf, dan yang bukan HTML ditolak", () => {
  const web: Output = { id: "w", name: "Halaman web", type: "web", units: [] }, html = "<!doctype html><html><head><title>Kopi Sela</title></head><body>Halo</body></html>";
  const [made] = diffOutput(web, `\`\`\`html\n${html}\n\`\`\``);
  expect(made.content).toEqual({ heading: "Kopi Sela", body: html });
  const filled: Output = { ...web, units: [{ id: "u", official: made.content, draft: null, history: [] }] };
  expect(serializeOutput(filled)).toBe(html);
  expect(diffOutput(filled, html)).toEqual([]);
  expect(diffOutput(filled, html.replace("Halo", "Hai"))[0].unitId).toBe("u");
  expect(() => diffOutput(web, "Maaf, belum bisa.")).toThrow();
});

test("persetujuan lewat agent hanya berlaku untuk draf yang dilihat Ketua, dan perintah rusak tidak menggagalkan pekerjaan", () => {
  const work = (base: Project, who: string, actions: unknown[], changes: RunResult["changes"] = []) => {
    const thread = crypto.randomUUID(), asked = apply(base, who, { type: "thread.send", thread, fresh: true, text: "Tolong" }), id = asked.runs.at(-1)!.id;
    return { id, p: finishRun(beginRun(asked, id), id, { changes, actions, reply: "Beres" }) };
  };
  const p = createSample(), unit = p.outputs[0].units.find((u) => u.draft)!, at = { outputId: p.outputs[0].id, unitId: unit.id }, approve = { type: "draft.approve", ...at };
  const asked = work(p, "rina", [approve]), swapped = work(asked.p, "budi", [], [{ ...at, content: { heading: "Anggaran", body: "Isi susulan" } }]);
  expect(() => apply(swapped.p, "rina", { type: "run.confirm", runId: asked.id, ok: true })).toThrow("sudah diganti");
  expect(apply(asked.p, "rina", { type: "run.confirm", runId: asked.id, ok: true }).outputs[0].units.find((u) => u.id === unit.id)!.draft).toBeNull();
  const broken = [{ type: { toString: 1 } }, { type: "constructor" }, { type: "member.remove", memberId: "sari" }, JSON.parse('{"type":"task.add","task":{"title":"x","owner":{"toString":1}}}'), { type: "task.add", task: { title: "Tetap jalan" } }];
  const mixed = work(p, "rina", broken).p;
  expect(mixed.tasks[0].title).toBe("Tetap jalan"); expect(mixed.members).toEqual(p.members);
});

describe("mengedit dokumen dengan tangan", () => {
  const save = (p: Project, unitId: string, body: string, heading = "Judul"): Command => ({ type: "unit.save", outputId: "proposal", unitId, base: contentKey(unit(p, unitId)!), content: { heading, body } });
  test("tulisan Ketua langsung resmi dan versi lamanya bisa dikembalikan", () => {
    const p = createSample(), old = unit(p, "strategi")!.official, next = apply(p, "rina", save(p, "strategi", "Isi baru"));
    expect(unit(next, "strategi")).toMatchObject({ official: { heading: "Judul", body: "Isi baru" }, draft: null });
    expect(unit(apply(next, "rina", { type: "unit.restore", outputId: "proposal", unitId: "strategi" }), "strategi")!.official).toEqual(old);
  });
  test("tulisan Anggota menjadi draf yang menunggu Ketua, dan Ketua diberi tahu", () => {
    const p = createSample(), old = unit(p, "strategi")!.official, next = apply(p, "budi", save(p, "strategi", "Usulan"));
    expect(unit(next, "strategi")).toMatchObject({ official: old, draft: { content: { body: "Usulan" }, agentId: "budi", requestedBy: "budi" } });
    expect(next.notices[0]).toMatchObject({ to: "rina", from: "budi", kind: "draf" });
    expect(unit(apply(next, "rina", { type: "draft.approve", outputId: "proposal", unitId: "strategi" }), "strategi")!.official!.body).toBe("Usulan");
  });
  test("draf agent yang diedit tetap draf, tugasnya tetap menunggu, dan persetujuan lama tidak berlaku lagi", () => {
    const p = createSample(), was = unit(p, "anggaran")!.draft!, next = apply(p, "rina", save(p, "anggaran", "Diperbaiki")), now = unit(next, "anggaran")!.draft!;
    expect(now).toMatchObject({ agentId: was.agentId, taskId: was.taskId, editedBy: "rina", content: { body: "Diperbaiki" } });
    expect(() => apply(next, "rina", { type: "draft.approve", outputId: "proposal", unitId: "anggaran", draftId: was.id ?? "lama" })).toThrow("sudah diganti");
  });
  test("tidak menimpa perubahan orang lain, dan tidak mencatat apa pun kalau isinya sama", () => {
    const p = createSample(), late = save(p, "strategi", "Terlambat"), same = unit(p, "strategi")!.official!;
    expect(() => apply(apply(p, "budi", save(p, "strategi", "Duluan")), "rina", late)).toThrow("orang lain");
    expect(apply(p, "rina", save(p, "strategi", same.body, same.heading)).activity).toEqual(p.activity);
  });
  test("bagian baru, urutan, dan penghapusan mengikuti peran", () => {
    let p = createSample();
    const count = proposal(p).units.length, content = { heading: "Risiko {#abc}", body: "## Hujan\nPindah ke aula" };
    p = apply(p, "budi", { type: "unit.add", outputId: "proposal", after: "strategi", content });
    const at = proposal(p).units.findIndex((u) => u.id === "strategi") + 1, added = proposal(p).units[at];
    expect(added).toMatchObject({ official: null, draft: { content: { heading: "Risiko", body: "### Hujan\nPindah ke aula" } } });
    expect(diffOutput(proposal(p), serializeOutput(proposal(p)))).toEqual([]);
    const here = { outputId: "proposal", unitId: added.id };
    expect(() => apply(p, "budi", { type: "unit.move", ...here, by: -1 })).toThrow("Hanya Ketua");
    expect(() => apply(p, "budi", { type: "unit.delete", outputId: "proposal", unitId: "strategi" })).toThrow("Hanya Ketua");
    expect(proposal(apply(p, "rina", { type: "unit.move", ...here, by: -1 })).units[at - 1].id).toBe(added.id);
    expect(proposal(apply(p, "budi", { type: "unit.delete", ...here })).units).toHaveLength(count);
  });
  test("slide dan halaman web diperiksa bentuknya", () => {
    const p = createSample(), slides = p.outputs.find((o) => o.type === "slides")!;
    expect(() => apply(p, "rina", { type: "unit.add", outputId: slides.id, content: { heading: "Panjang", body: "a".repeat(3001) } })).toThrow("terlalu panjang");
    const web: Project = { ...p, outputs: [{ id: "web", name: "Web", type: "web", units: [{ id: "u", official: { heading: "A", body: "<html><title>A</title></html>" }, draft: null, history: [] }] }] }, base = contentKey(web.outputs[0].units[0]);
    expect(() => apply(web, "rina", { type: "unit.save", outputId: "web", unitId: "u", base, content: { heading: "A", body: "halo" } })).toThrow("bukan halaman HTML");
    expect(apply(web, "rina", { type: "unit.save", outputId: "web", unitId: "u", base, content: { heading: "A", body: "<html><title>B</title></html>" } }).outputs[0].units[0].official!.heading).toBe("B");
  });
});
