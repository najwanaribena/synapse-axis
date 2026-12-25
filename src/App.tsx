import { lazy, Suspense } from "react";
import { Redirect, Route, Switch, useLocation } from "wouter";
import { Missing } from "./components/Missing";
import { LandingSkeleton, WorkspaceSkeleton } from "./components/Skeletons";
import { AuthPage } from "./pages/AuthPage";
import { ForgotPage } from "./pages/ForgotPage";
import { JoinPage } from "./pages/JoinPage";
import { LegalPage } from "./pages/LegalPage";
import { NewProjectPage } from "./pages/NewProjectPage";
import { SettingsPage } from "./pages/SettingsPage";
import { OrgsPage } from "./pages/OrgsPage";

/** Huruf judul ditunggu sebentar supaya tidak berganti di tengah animasi pembukaan. */
const letters = () =>
  Promise.race([
    Promise.all(
      [
        '400 72px "Hedvig Letters Serif Variable"',
        '400 20px "Funnel Sans Variable"',
        '620 19px "Google Sans Flex Variable"',
      ].map((f) => document.fonts.load(f)),
    ),
    new Promise((r) => setTimeout(r, 1200)),
  ]).catch(() => {});
const LandingPage = lazy(async () => {
  const [page] = await Promise.all([import("./pages/LandingPage"), letters()]);
  return page;
});
const ProjectPage = lazy(() => import("./pages/LivePage"));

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
        <Route path="/">
          <LandingPage />
        </Route>
        <Route path="/login">
          <AuthPage key="login" kind="login" />
        </Route>
        <Route path="/signup">
          <AuthPage key="signup" kind="signup" />
        </Route>
        <Route path="/forgot">
          <ForgotPage />
        </Route>
        <Route path="/privacy">
          <LegalPage key="privacy" kind="privacy" />
        </Route>
        <Route path="/terms">
          <LegalPage key="terms" kind="terms" />
        </Route>
        <Route path="/new">
          <NewProjectPage />
        </Route>
        <Route path="/app/:id?/:tab?">{({ id, tab }) => <OrgsPage id={id} tab={tab} />}</Route>
        <Route path="/projects">
          <Redirect to="/app" replace />
        </Route>
        <Route path="/settings/:tab?">{({ tab }) => <SettingsPage tab={tab ?? "pengaturan"} />}</Route>
        <Route path="/join/:code">{({ code }) => <JoinPage code={code} />}</Route>
        <Route path="/p/:id/:view?">{({ id, view }) => <ProjectPage key={id} id={id} view={view} />}</Route>
        <Route>
          <Missing
            title="Halaman ini tidak ada"
            text="Alamatnya mungkin salah ketik atau sudah dipindah."
            href="/"
            action="Kembali ke beranda"
          />
        </Route>
      </Switch>
    </Suspense>
  );
}
