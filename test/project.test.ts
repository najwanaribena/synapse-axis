import { planDemoRun } from "../src/state/demoPlans";
import { clashesOf } from "../src/state/clashes";
import { toCsv, toIcs } from "../src/lib/export";
import { describe, expect, test } from "bun:test";
import { apply, beginRun, type Command, createSample, diffOutput, failInterrupted, finishRun, isDate, type Output, type Project, serializeOutput, upgrade } from "../src/shared";

const run = (p: Project, actor: string, ...commands: Command[]) => commands.reduce((acc, c) => apply(acc, actor, c), p);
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
  test("slide yang rusak ditolak", () => { expect(() => diffOutput(createSample().outputs[1], "bukan json")).toThrow(); });
});

describe("alur agent", () => {
  test("mention membuat run, draf, lalu persetujuan Ketua menyelesaikan tugas", () => {
    let p = run(createSample(), "budi", { type: "message.send", thread: "grup", text: "@penulis tulis bagian risiko" });
    const r = p.runs.at(-1)!;
    expect(r).toMatchObject({ agentId: "penulis", state: "antre", outputId: "proposal" });
    p = finishRun(beginRun(p, r.id), r.id, { reply: "Selesai.", tasks: [], changes: [{ unitId: "risiko", content: { heading: "Risiko", body: "Izin terlambat." } }] });
    expect(p.tasks.find((t) => t.id === r.taskId)?.status).toBe("review");
    expect(() => apply(p, "budi", { type: "draft.approve", outputId: "proposal", unitId: "risiko" })).toThrow("Hanya Ketua");
    p = apply(p, "rina", { type: "draft.approve", outputId: "proposal", unitId: "risiko" });
    expect(unit(p, "risiko")?.official?.body).toBe("Izin terlambat.");
    expect(p.tasks.find((t) => t.id === r.taskId)?.status).toBe("selesai");
  });
  test("hasil dari run yang dibatalkan diabaikan", () => {
    let p = run(createSample(), "budi", { type: "run.start", agentId: "penulis", prompt: "ubah" });
    const r = p.runs.at(-1)!;
    p = apply(beginRun(p, r.id), "budi", { type: "run.cancel", runId: r.id });
    expect(finishRun(p, r.id, { reply: "x", tasks: [], changes: [] })).toBe(p);
  });
  test("desainer mengarah ke slides, reviewer tidak mengubah hasil", () => {
    const p = run(createSample(), "budi", { type: "run.start", agentId: "desainer", prompt: "rapikan" }, { type: "run.start", agentId: "reviewer", prompt: "cek" });
    expect(p.runs.slice(-2).map((r) => r.outputId)).toEqual(["slides", undefined]);
  });
  test("permintaan yang gagal atau dibatalkan tidak meninggalkan tugas", () => {
    const start = createSample(), asked = run(start, "budi", { type: "run.start", agentId: "penulis", prompt: "ubah" }), r = asked.runs.at(-1)!;
    expect(failInterrupted(asked).tasks).toHaveLength(start.tasks.length);
    expect(apply(asked, "budi", { type: "run.cancel", runId: r.id }).tasks).toHaveLength(start.tasks.length);
    const talked = apply(asked, "rina", { type: "task.comment", taskId: r.taskId, text: "Ini penting" });
    expect(failInterrupted(talked).tasks.find((t) => t.id === r.taskId)?.status).toBe("todo");
  });
  test("jawaban agent tetap terbaca setelah riwayat pekerjaannya dibuang", () => {
    let p = apply(createSample(), "budi", { type: "message.send", thread: "budi", text: "Pertanyaan pertama" });
    const first = p.runs.at(-1)!, answer = p.messages.at(-1)!.id;
    p = finishRun(beginRun(p, first.id), first.id, { reply: "Jawaban pertama", tasks: [], changes: [] });
    for (let i = 0; i < 80; i++) { p = apply(p, "budi", { type: "message.send", thread: "budi", text: `Tanya ${i}` }); const r = p.runs.at(-1)!; p = finishRun(beginRun(p, r.id), r.id, { reply: `Jawab ${i}`, tasks: [], changes: [] }); }
    expect(p.runs).toHaveLength(80);
    expect(p.messages.find((m) => m.id === answer)).toMatchObject({ text: "Jawaban pertama", runId: undefined });
  });
  test("run yang terputus ditandai gagal", () => {
    const p = failInterrupted(run(createSample(), "budi", { type: "run.start", agentId: "penulis", prompt: "ubah" }));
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
});

describe("otomasi", () => {
  test("masalah baru langsung diperiksa, dan jawabannya menjadi komentar", () => {
    let p = apply(createSample(), "budi", { type: "task.add", task: { title: "Halaman kosong", owner: "dimas", type: "bug" } });
    const bug = p.tasks.find((t) => t.title === "Halaman kosong")!, r = p.runs.at(-1)!;
    expect(r).toMatchObject({ agentId: "reviewer", aboutTaskId: bug.id, state: "antre" });
    p = finishRun(beginRun(p, r.id), r.id, { reply: "Tambahkan langkahnya.", tasks: [], changes: [] });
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

test("pertanyaan dijawab dari Catatan yang baru disimpan", () => {
  const p = run(createSample(), "rina",
    { type: "context.update", contextId: "c2", name: "Keputusan tim", text: "Pendaftaran gratis.\nTiap tim wajib bawa laptop sendiri." },
    { type: "message.send", thread: "rina", text: "Apa peserta harus bawa laptop?" });
  expect(planDemoRun(p, p.runs.at(-1)!).reply).toBe("Menurut Keputusan tim: Tiap tim wajib bawa laptop sendiri.");
});

describe("obrolan", () => {
  test("balasan ke pesan agent dijawab agent di bawah pesan yang sama", () => {
    const p = apply(createSample(), "rina", { type: "message.send", thread: "grup", text: "Kenapa gratis?", replyTo: "m4" });
    expect(p.runs.at(-1)).toMatchObject({ agentId: "synapse", replyTo: "m4" });
    expect(p.messages.at(-1)).toMatchObject({ from: "synapse", replyTo: "m4" });
    expect(() => apply(p, "rina", { type: "message.send", thread: "sponsor", text: "Halo", replyTo: "m4" })).toThrow("sudah tidak ada");
  });
  test("pertanyaan tidak meninggalkan tugas, permintaan draf tetap tercatat", () => {
    const ask = apply(createSample(), "rina", { type: "message.send", thread: "rina", text: "Apa peserta bayar?" }), r = ask.runs.at(-1)!;
    expect(finishRun(beginRun(ask, r.id), r.id, { changes: [], tasks: [], reply: "Tidak." }).tasks.some((t) => t.id === r.taskId)).toBe(false);
    expect(finishRun(beginRun(ask, r.id), r.id, { changes: [{ unitId: "x", content: { heading: "Risiko", body: "Isi" } }], tasks: [], reply: "Sudah." }).tasks.find((t) => t.id === r.taskId)?.status).toBe("review");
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
    expect(p.messages.slice(-2).map((m) => m.text)).toEqual(["Call selesai, 1 menit", "Catatan call:\nPoster A3"]);
  });
});

describe("anggota dan saluran agent", () => {
  test("Ketua menyerahkan peran lalu tidak bisa mengeluarkan orang", () => {
    const p = apply(createSample(), "rina", { type: "member.lead", memberId: "budi" });
    expect(p.members.filter((m) => m.role === "Ketua").map((m) => m.id)).toEqual(["budi"]);
    expect(() => apply(p, "rina", { type: "member.remove", memberId: "sari" })).toThrow("Hanya Ketua");
    const next = apply(p, "budi", { type: "member.remove", memberId: "sari" });
    expect(next.calls[0].people).toEqual(["dimas"]);
    expect(next.tasks.length).toBe(p.tasks.length);
  });
  test("saluran agent dijawab tanpa disebut, saluran biasa tidak", () => {
    const ask = (thread: string) => apply(createSample(), "sari", { type: "message.send", thread, text: "Kapan mulai?" }).runs.length;
    expect([ask("tanya"), ask("sponsor")]).toEqual([2, 1]);
  });
});

describe("agent simulasi", () => {
  const ask = (p: Project, text: string) => { const next = apply(p, "rina", { type: "message.send", thread: "grup", text: `@synapse ${text}` }); return planDemoRun(next, next.runs.at(-1)!); };
  test("pertanyaan dijawab dari data project dan tidak membuat apa-apa", () => {
    for (const [text, part] of [["apa saja tugas yang tertahan?", "Minta izin pemakaian aula"], ["siapa yang tugasnya paling banyak?", "memegang"], ["tugas budi apa saja", "Pesan konsumsi"], ["sejauh mana progresnya?", "16 dari 31"], ["berapa anggaran acaranya?", "Rp45.000.000"], ["jadwal bentrok ga?", "di tanggal yang sama"]]) {
      const plan = ask(createSample(), text);
      expect(plan.reply).toContain(part); expect(plan.tasks).toEqual([]); expect(plan.changes).toEqual([]);
    }
  });
  test("permintaan bebas menjadi draf, teks, atau tugas", () => {
    expect(ask(createSample(), "buat bagian penutup proposal").changes[0].content.heading).toBe("Penutup");
    expect(ask(createSample(), "Bagi persiapan jadi tugas").tasks).toHaveLength(3);
    const caption = ask(createSample(), "Buatkan caption Instagram untuk pembukaan pendaftaran");
    expect(caption.reply).toContain("Pendaftaran gratis."); expect(caption.reply).not.toContain("Rp45"); expect(caption.changes).toEqual([]);
  });
  test("bahan yang tidak ada diakui, bukan dikarang", () => {
    expect(ask(createSample(), "apa rencana kalau hujan?").reply).toContain("belum menemukan");
    expect(ask(createSample(), "tulis bagian strategi drone").reply).toContain("Catatan belum membahas ini");
  });
});

test("jadwal bentrok: tugas yang ditunggu belum selesai, dan satu orang dengan dua tugas", () => {
  const p = createSample(), late = run(p, "rina", { type: "task.update", taskId: "t3", patch: { due: "2099-01-01" } });
  expect(clashesOf(p).every((c) => c.tasks[0].owner === c.tasks[1].owner)).toBe(true);
  expect(clashesOf(late).some((c) => c.text.includes("mulai sebelum"))).toBe(true);
  expect(clashesOf(run(p, "rina", { type: "task.update", taskId: "t22", patch: { status: "selesai" } })).some((c) => c.id.includes("t22"))).toBe(false);
});

test("permintaan website membuat halaman web, bukan mengubah proposal", () => {
  const ask = (p: Project, text: string) => apply(p, "budi", { type: "message.send", thread: "grup", text: `@synapse ${text}` });
  const target = (p: Project) => p.outputs.find((o) => o.id === p.runs.at(-1)!.outputId);
  const start = createSample(), first = ask(start, "buat website satu halaman dari proposal");
  expect(target(first)).toMatchObject({ type: "web", name: "Halaman web", units: [] });
  expect(target(ask(first, "bikin landing page yang lebih cerah"))!.id).toBe(target(first)!.id);
  expect(target(ask(first, "warna websitenya jadi hijau"))!.id).toBe(target(first)!.id);
  expect(target(ask(start, "buat slide dari proposal"))!.type).toBe("slides");
  expect(target(ask(start, "tambahkan risiko ke proposal"))!.name).toBe("Proposal");
  expect(ask(start, "apa isi website lomba tahun lalu?").outputs).toHaveLength(start.outputs.length);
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
