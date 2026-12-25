import type { AgentRole } from "@/shared";
import type { CSSProperties, ReactNode } from "react";
import { Link } from "wouter";
import { Agents } from "@/components/landing/Agents";
import { Face } from "@/components/landing/Face";
import { Features } from "@/components/landing/Features";
import { Garland } from "@/components/landing/Garland";
import { Header } from "@/components/landing/Header";
import { Headline } from "@/components/landing/Headline";
import { Questions } from "@/components/landing/Questions";
import { Stage } from "@/components/landing/Stage";
import { Talk } from "@/components/landing/Talk";
import { useRise } from "@/components/landing/useRise";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";
import { useLightOnly } from "@/lib/theme";
import { useTitle } from "@/lib/useTitle";

/** Sama dengan aturan di shared/src/apply.ts. */
const rights = [
  ["Agent", "mengerjakan tugas dan menulis draf"],
  ["Anggota", "memberi tugas dan meminta bantuan"],
  ["Ketua", "menyetujui, menolak, atau mengembalikan versi lama"],
];
const footer: [string, [string, string][]][] = [
  [
    "Synapse",
    [
      ["#cara", "Cara kerja"],
      ["#agent", "Agent"],
      ["#fitur", "Fitur"],
      ["#kendali", "Kendali"],
      ["#tanya", "Tanya jawab"],
    ],
  ],
  [
    "Mulai",
    [
      ["/signup", "Buat akun"],
      ["/login", "Masuk"],
    ],
  ],
  [
    "Lainnya",
    [
      ["/privacy", "Kebijakan privasi"],
      ["/terms", "Ketentuan layanan"],
      ["https://axis-competition.github.io/axis-2026/guidebook.html", "AXIS 2026"],
    ],
  ],
];
const crew: AgentRole[] = ["penulis", "umum", "reviewer", "desainer"];
const press = "press h-13 px-7 text-[1.1875rem]";
/** Jeda animasi pembukaan, dalam detik. */
const after = (d: number) => ({ "--d": `${d}s` }) as CSSProperties;
const link =
  "inline-block rounded-sm pointer-coarse:py-2.5 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

function Section({
  id,
  title,
  text,
  children,
}: {
  id: string;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="gutter scroll-mt-20 py-14 md:py-20">
      <h2 data-rise className="t-title mx-auto max-w-3xl text-center">
        {title}
      </h2>
      <p data-rise className="t-body mx-auto mt-3 mb-10 max-w-2xl text-center md:mb-14">
        {text}
      </p>
      {children}
    </section>
  );
}

export default function LandingPage() {
  const { user } = useSession();
  useLightOnly();
  useTitle("Satu ruang kerja untuk tim dan AI");
  useRise();
  const actions = (
    <>
      <Button asChild className={`${press} press-blue`}>
        <Link href={user ? "/app" : "/signup"}>{user ? "Buka app" : "Buat akun"}</Link>
      </Button>
      {!user && (
        <Button asChild className={`${press} press-white`}>
          <Link href="/login">Masuk</Link>
        </Button>
      )}
    </>
  );
  return (
    <div className="landing">
      <Header />
      <main className="overflow-x-clip">
        <section className="hero-tint -mt-16 grid min-h-[min(100svh,70rem)] items-center pt-16 max-sm:items-start">
          <div className="gutter grid w-full items-center gap-x-6 gap-y-8 pt-6 pb-14 lg:grid-cols-[11fr_12fr] lg:pt-2 lg:pb-[clamp(4rem,20svh,14rem)]">
            <div className="min-w-0 max-lg:text-center">
              <Headline
                className="t-display relative z-1 max-sm:text-[min(2.875rem,11vw)] lg:-mr-12"
                parts={["Satu\u00a0ruang\u00a0kerja", "untuk\u00a0tim\u00a0dan\u00a0AI"]}
              />
              <p className="enter t-body mt-4 max-w-md text-balance! max-lg:mx-auto" style={after(0.42)}>
                Tulis brief sekali, lalu susun proposal, slides, dan tugas bareng lewat satu obrolan
              </p>
              <div
                className="enter enter-spring mt-8 flex flex-wrap gap-3 max-lg:justify-center"
                style={after(0.54)}
              >
                {actions}
              </div>
            </div>
            <div
              className="enter max-lg:order-first xl:-mr-12"
              style={
                {
                  ...after(0.2),
                  "--y": "56px",
                  "--s": 0.965,
                  animationDuration: "1.13s, 0.9s",
                } as CSSProperties
              }
            >
              <Stage />
            </div>
          </div>
        </section>
        <div className="dusk">
          <Section
            id="cara"
            title="Kamu tinggal ngobrol"
            text="Mereka sudah membaca brief dan keputusan tim, jadi tidak perlu dijelaskan dari awal"
          >
            <Talk />
          </Section>
        </div>
        <Section
          id="agent"
          title="Panggil AI yang paling cocok"
          text="Setiap agent punya keahlian sendiri, dan kamu bisa membuat yang baru"
        >
          <Agents />
        </Section>
        <section id="fitur" aria-label="Fitur" className="gutter scroll-mt-24 py-14 md:py-20">
          <Features />
        </section>
        <div className="dark night overflow-x-clip text-foreground">
          <section id="kendali" className="text-center">
            <div className="gutter">
              <h2 data-rise className="t-title mx-auto max-w-3xl">
                AI yang mengerjakan, kamu yang memutuskan
              </h2>
              <p data-rise className="t-body mx-auto mt-3 max-w-xl text-foreground/90!">
                Setiap draf menunggu persetujuan Ketua, jadi dokumen tidak pernah berubah diam-diam
              </p>
              <ul className="mt-7 space-y-1.5 text-lg text-muted-foreground">
                {rights.map(([who, what]) => (
                  <li key={who} data-rise>
                    <strong className="font-medium text-foreground">{who}</strong> {what}
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-8 md:mt-4">
              <Garland />
            </div>
          </section>
        </div>
        <section id="tanya" className="gutter scroll-mt-20 py-14 md:py-20">
          <Questions />
        </section>
        <section className="gutter py-14 text-center md:py-20">
          <h2 data-rise className="t-title mx-auto max-w-3xl">
            Siap mulai bareng timmu?
          </h2>
          <div
            data-rise
            className="mx-auto mt-16 flex h-24 max-w-2xl items-end justify-center gap-1 rounded-[2rem] bg-[#15161c] pb-3 md:mt-20 md:h-32 md:gap-5 md:rounded-[2.5rem]"
          >
            {crew.map((role, i) => (
              <span key={role} className="bob" style={{ animationDelay: `${i * -0.35}s` }}>
                <Face role={role} happy className="size-20 max-[22rem]:size-16 md:size-34" />
              </span>
            ))}
          </div>
          <div data-rise className="mt-9 flex flex-wrap justify-center gap-3">
            {actions}
          </div>
        </section>
      </main>
      <footer className="gutter overflow-x-clip pt-10 pb-10 text-[#474b5c] md:pt-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3">
          {footer.map(([name, items]) => (
            <nav key={name} aria-label={name}>
              <p className="mb-3 font-semibold text-foreground">{name}</p>
              <ul className="pointer-fine:space-y-2">
                {items.map(([href, label]) => (
                  <li key={href}>
                    {href[0] === "/" ? (
                      <Link href={href} className={link}>
                        {label}
                      </Link>
                    ) : (
                      <a href={href} className={link}>
                        {label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <svg data-rise aria-hidden viewBox="0 0 1056 288" className="wordmark mt-12 w-full md:mt-16">
          <defs>
            <linearGradient id="merek" x2="0" y2="1">
              <stop stopColor="#5674ff" />
              <stop offset="1" stopColor="#1f3df0" />
            </linearGradient>
          </defs>
          <text
            x="528"
            y="206"
            textAnchor="middle"
            textLength="1050"
            lengthAdjust="spacingAndGlyphs"
            fill="url(#merek)"
          >
            synapse
          </text>
        </svg>
        <div className="mt-8 flex flex-wrap justify-between gap-x-10 gap-y-3">
          <p>© 2026 Synapse</p>
          <p>Dibuat untuk AXIS 2026, kategori Collaborative Digital Enterprise Platform</p>
        </div>
      </footer>
    </div>
  );
}
