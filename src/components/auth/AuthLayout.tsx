import type { ReactNode } from "react";
import { Link } from "wouter";
import { useLightOnly } from "@/lib/theme";
import { useTitle } from "@/lib/useTitle";
import { Logo } from "../Logo";
import { Scene, type SceneName } from "./Scene";
import { type Mood, Watchers } from "./Watchers";

export const press = "press h-12 w-full text-[1.0625rem]";
export const textLink =
  "rounded-sm font-medium text-ai-ink underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

/** Kerangka halaman akun: isian di kiri, para agent yang bereaksi di kanan. Di HP mereka pindah ke atas. Tanpa `scene`, mereka hanya berdiri berjajar. */
export function AuthLayout({
  title,
  tab = title,
  text,
  say,
  mood = "calm",
  scene,
  children,
}: {
  scene?: SceneName;
  title: string;
  /** Judul tab browser, kalau berbeda dari judul halamannya. */ tab?: string;
  text?: ReactNode;
  say: string;
  mood?: Mood;
  children: ReactNode;
}) {
  useLightOnly();
  useTitle(tab);
  return (
    <div className="grid min-h-dvh grid-rows-[auto_auto_1fr] lg:grid-cols-[1fr_1.05fr] lg:grid-rows-[auto_1fr]">
      <header className="px-5 py-3 lg:px-8 lg:py-6">
        <Link
          href="/"
          className="home inline-flex min-h-11 items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <Logo />
        </Link>
      </header>
      <aside
        aria-hidden
        data-scene={scene}
        className="auth-stage relative isolate mx-3 flex flex-col items-center justify-end overflow-hidden rounded-[1.5rem] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-3 lg:m-3 lg:ml-0 lg:h-[calc(100dvh-1.5rem)] lg:justify-center lg:rounded-[2rem]"
      >
        <p key={say} className="auth-bubble pop t-heading max-lg:hidden">
          {say}
        </p>
        {scene ? <Scene name={scene} mood={mood} /> : <Watchers mood={mood} />}
      </aside>
      <main className="flex justify-center px-5 pt-7 pb-12 lg:items-center lg:px-8 lg:pt-0 lg:pb-24">
        <div className="w-full max-w-[25rem]">
          <h1 className="t-row text-balance">{title}</h1>
          {text && (
            <p className="mt-2.5 text-[1.0625rem] leading-relaxed text-pretty text-muted-foreground">
              {text}
            </p>
          )}
          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}
