import type { Command } from "@/shared";
import { RotateCcw } from "lucide-react";
import { useCallback, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { resolveView, WorkspaceShell } from "@/components/WorkspaceShell";
import { DemoStore } from "@/state/demoStore";

const store = new DemoStore("synapse-demo-v2");
const nobody: never[] = [];

export default function DemoPage({ view }: { view?: string }) {
  const project = useSyncExternalStore(store.subscribe, store.get);
  const [, navigate] = useLocation();
  const [meId, setMeId] = useState("rina");
  const [resetting, setResetting] = useState(false);
  const me = project.members.find((m) => m.id === meId)!;
  const send = useCallback(async (command: Command) => {
    try { store.send(meId, command); return true; } catch (e) { toast.error((e as Error).message); return false; }
  }, [meId]);
  return (
    <>
      <WorkspaceShell project={project} me={me} mode="demo" send={send} online={nobody} view={resolveView(project, view)} onView={(id) => navigate(`/demo/${id}`)}
        actions={<Button asChild variant="outline" size="sm" className="mr-1"><Link href="/signup">Buat akun</Link></Button>}
        menu={<>
          <DropdownMenuLabel>Lihat sebagai</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={meId} onValueChange={setMeId}>{project.members.map((m) => <DropdownMenuRadioItem key={m.id} value={m.id}>{m.name} ({m.role})</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setResetting(true)}><RotateCcw /> Reset data contoh</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate("/")}>Keluar dari demo</DropdownMenuItem>
        </>}
        footer={<p className="px-2 py-2 text-xs leading-relaxed text-muted-foreground"><span className="font-semibold text-foreground">Mode demo.</span> Jawaban agent sudah disiapkan dan data hanya tersimpan di browser ini.</p>} />
      <AlertDialog open={resetting} onOpenChange={setResetting}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Reset data contoh?</AlertDialogTitle><AlertDialogDescription>Semua perubahanmu di project demo akan hilang.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel><AlertDialogAction onClick={store.reset}>Reset data</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
