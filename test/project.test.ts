import { describe, expect, test } from "bun:test";
import { apply, beginRun, type Command, createSample, diffOutput, failInterrupted, finishRun, type Project, serializeOutput } from "../src/shared";

const run = (p: Project, actor: string, ...commands: Command[]) => commands.reduce((acc, c) => apply(acc, actor, c), p);
const proposal = (p: Project) => p.outputs[0];
const unit = (p: Project, id: string) => proposal(p).units.find((u) => u.id === id);

describe("berkas hasil", () => {
  test("isi yang tidak disentuh agent tidak menjadi draf", () => {
    for (const o of createSample().outputs) expect(diffOutput(o, serializeOutput(o))).toEqual([]);
  });
  test("mengenali bagian yang diubah, diganti judulnya, dan baru", () => {
    const o = proposal(createSample());
    const text = serializeOutput(o).replace("## Strategi {#strategi}", "## Cara menjual {#strategi}") + "\n## Risiko\n\nIzin terlambat.\n";
    const changes = diffOutput(o, text);
    expect(changes.map((c) => c.content.heading)).toEqual(["Cara menjual", "Risiko"]);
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
  test("menolak data yang tidak masuk akal", () => {
    const p = createSample();
    expect(() => apply(p, "budi", { type: "task.update", taskId: "t3", patch: { start: "2027-02-01", due: "2027-01-01" } })).toThrow("sebelum tenggat");
    expect(() => apply(p, "budi", { type: "task.add", task: { title: "Coba", owner: "orang-lain" } })).toThrow("Penanggung jawab");
    expect(() => apply(p, "rina", { type: "task.update", taskId: "t1", patch: { status: "selesai" } })).toThrow("punya draf");
    expect(() => apply(p, "penyusup", { type: "task.delete", taskId: "t1" })).toThrow("bukan anggota");
  });
});
