import { lazy, Suspense } from "react";
import { Link, Route, Switch, useLocation } from "wouter";
import { LandingSkeleton, WorkspaceSkeleton } from "./components/Skeletons";
import { Button } from "./components/ui/button";
import { AuthPage } from "./pages/AuthPage";
import { ForgotPage } from "./pages/ForgotPage";
import { JoinPage } from "./pages/JoinPage";
import { NewProjectPage } from "./pages/NewProjectPage";
import { SettingsPage } from "./pages/SettingsPage";
import { OrgsPage } from "./pages/OrgsPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { dataLive } from "./state/projects";

/** Huruf judul ditunggu sebentar supaya tidak berganti di tengah animasi pembukaan. */
const letters = () => Promise.race([Promise.all(['400 72px "Hedvig Letters Serif Variable"', '400 20px "Funnel Sans Variable"', '620 19px "Google Sans Flex Variable"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1200))]).catch(() => {});
const LandingPage = lazy(async () => { const [page] = await Promise.all([import("./pages/LandingPage"), letters()]); return page; });
const ProjectPage = lazy(() => (dataLive ? import("./pages/LivePage") : import("./pages/LocalPage")));

/** Kerangka yang cocok dengan halaman yang sedang diunduh. */
function Fallback() {
  const [path] = useLocation();
  const [, root, , b] = path.split("/");
  return root === "p" ? <WorkspaceSkeleton view={b} /> : <LandingSkeleton />;
}

export function App() {
  return (
    <Suspense fallback={<Fallback />}>
      <Switch>
        <Route path="/"><LandingPage /></Route>
        <Route path="/login"><AuthPage key="login" kind="login" /></Route>
        <Route path="/signup"><AuthPage key="signup" kind="signup" /></Route>
        <Route path="/forgot"><ForgotPage /></Route>
        <Route path="/new"><NewProjectPage /></Route>
        <Route path="/app/:id?/:tab?">{({ id, tab }) => (dataLive ? <ProjectsPage /> : <OrgsPage id={id} tab={tab} />)}</Route>
        <Route path="/projects"><ProjectsPage /></Route>
        <Route path="/settings/:tab?">{({ tab }) => <SettingsPage tab={tab ?? "pengaturan"} />}</Route>
        <Route path="/join/:code">{({ code }) => <JoinPage code={code} />}</Route>
        <Route path="/p/:id/:view?">{({ id, view }) => <ProjectPage key={id} id={id} view={view} />}</Route>
        <Route><main className="mx-auto max-w-md px-6 py-24"><h1 className="text-2xl font-bold">Halaman ini tidak ada</h1><p className="mt-2 mb-5 text-muted-foreground">Alamatnya mungkin salah ketik atau sudah dipindah.</p><Button asChild><Link href="/">Kembali ke beranda</Link></Button></main></Route>
      </Switch>
    </Suspense>
  );
}
