import { addStep, apply, beginRun, type Command, createSample, failInterrupted, finishRun, type Project } from "@/shared";
import { planDemoRun } from "./demoPlans";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Project demo yang berjalan sepenuhnya di browser dengan aturan yang sama seperti server. */
export class DemoStore {
  private project: Project;
  private listeners = new Set<() => void>();
  private busy = new Map<string, Promise<void>>();

  constructor(private key: string | null, private stepMs = 900) {
    this.project = this.load() ?? createSample();
    if (key) window.addEventListener("storage", (e) => { if (e.key === key) { this.project = this.load() ?? createSample(); this.notify(); } });
  }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  get = () => this.project;
  reset = () => this.set(createSample());

  send(actor: string, command: Command) {
    const known = new Set(this.project.runs.map((r) => r.id));
    this.set(apply(this.project, actor, command));
    for (const run of this.project.runs) {
      if (known.has(run.id)) continue;
      const key = run.outputId ?? run.id;
      this.busy.set(key, (this.busy.get(key) ?? Promise.resolve()).then(() => this.execute(run.id)));
    }
  }

  private async execute(id: string) {
    const run = this.project.runs.find((r) => r.id === id && r.state === "antre");
    if (!run) return;
    this.set(beginRun(this.project, id));
    const plan = planDemoRun(this.project, run);
    for (const step of plan.steps) { this.set(addStep(this.project, id, step)); await wait(this.stepMs); }
    this.set(finishRun(this.project, id, plan));
  }
  private set(project: Project) {
    this.project = project;
    if (this.key) try { localStorage.setItem(this.key, JSON.stringify(project)); } catch { /* tetap jalan tanpa penyimpanan */ }
    this.notify();
  }
  private notify() { for (const listener of this.listeners) listener(); }
  private load(): Project | null {
    try {
      const saved = this.key && localStorage.getItem(this.key);
      if (!saved) return null;
      const project = JSON.parse(saved) as Project;
      const stale = project.runs.some((r) => (r.state === "jalan" || r.state === "antre") && Date.now() - r.createdAt > 60_000);
      return stale ? failInterrupted(project) : project;
    } catch { return null; }
  }
}
