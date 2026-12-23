import { dataLive } from "@/state/projects";
import { savePicture, usePictures } from "@/state/pictures";
import { useSession } from "@/lib/session";
import { OwnCover, tellFull } from "./PictureField";
import { toast } from "sonner";
import { useWorkspace } from "@/state/workspace";
import { Team } from "../TeamDialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { identityFields, Panel, PanelForm } from "./parts";

export function ProjectGeneral({ onDelete }: { onDelete?: () => void }) {
  const { project, me, send } = useWorkspace(), { user } = useSession(), { icon: picture = "" } = usePictures("project", project.id);
  const locked = me.role !== "Ketua";
  return (
    <div className="space-y-4">
      <Panel title="Tentang project" note={locked ? "Hanya Ketua yang bisa mengubahnya." : "Dilihat seluruh tim dan dibaca agent."}>
        <PanelForm key={`${project.name}${project.icon}${picture.length}${project.target}${locked}`} locked={locked} fields={identityFields("project", { name: project.name, about: project.goal, icon: project.icon, picture }).toSpliced(2, 0, { name: "target", label: "Target selesai", render: (p) => <Input {...p} type="date" defaultValue={project.target} className="w-fit" /> })}
          onSubmit={async (v) => { if (!dataLive && !savePicture(user!, "project", project.id, "icon", v.picture)) { tellFull(); return false; } const ok = await send({ type: "project.update", name: v.name, goal: v.about, icon: v.icon, target: v.target }); if (ok) toast.success("Project disimpan"); return ok; }} />
      </Panel>
      {!locked && !dataLive && <Panel title="Sampul" note="Tampil di Beranda project dan di daftar project."><OwnCover owner="project" id={project.id} label="Sampul project" /></Panel>}
      {!locked && onDelete && <Panel title="Hapus project" note="Semua dokumen, tugas, dan obrolannya ikut terhapus."><Button variant="destructive" onClick={onDelete}>Hapus project</Button></Panel>}
    </div>
  );
}

export function ProjectPeople() {
  const { invite } = useWorkspace();
  return <Panel title="Anggota project" note={"link" in invite ? "Siapa pun yang membuka link ini bisa bergabung sebagai Anggota." : "Yang ikut project ini bisa melihat dokumen, tugas, dan obrolannya."}><Team /></Panel>;
}
