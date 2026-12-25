import { Menu, X } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
import { Link } from "wouter";
import { useSession } from "@/lib/session";
import { Letter } from "../Letter";
import { Logo } from "../Logo";
import { Button } from "../ui/button";

const links = [
  ["#cara", "Cara kerja"],
  ["#agent", "Agent"],
  ["#fitur", "Fitur"],
  ["#kendali", "Kendali"],
  ["#tanya", "Tanya jawab"],
];

const cta = "press press-blue press-small text-[0.9375rem]";

/** Logo yang membawa pengunjung kembali ke atas halaman. */
const Home = ({ className }: { className: string }) => (
  <Link
    href="/"
    onClick={() =>
      scrollTo({
        top: 0,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      })
    }
    className={`home flex min-h-11 cursor-pointer items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring ${className}`}
  >
    <Logo />
  </Link>
);

/** Dua kapsul yang sejajar dengan isi halaman. Di HP menyatu menjadi satu, dan bayangannya baru muncul saat digulir. */
export function Header() {
  const { user } = useSession();
  const [away, setAway] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const check = () => setAway(scrollY > 24);
    check();
    addEventListener("scroll", check, { passive: true });
    return () => removeEventListener("scroll", check);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [open]);
  const face = `pill enter flex items-center rounded-full bg-white ${away ? "pill-away" : ""}`;
  return (
    <header className="sticky top-0 z-30 h-16">
      <div data-away={away} className="gutter relative flex translate-y-3 justify-between gap-2 max-md:px-3">
        <div
          style={{ "--d": "0.66s", "--y": "-14px" } as CSSProperties}
          className={`${face} h-11 pr-3 pl-4 max-md:hidden`}
        >
          <Home className="mr-3" />
          <nav aria-label="Bagian halaman" className="flex text-base">
            {links.map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-full px-3 py-1.5 pointer-coarse:py-3 outline-none hover:text-ai-ink focus-visible:ring-3 focus-visible:ring-ring"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
        <div
          style={{ "--d": "0.71s", "--y": "-14px" } as CSSProperties}
          className={`${face} h-14 w-full gap-1 pr-2 pl-5 md:h-11 md:w-auto md:pr-1 md:pl-2`}
        >
          <Home className="mr-auto md:hidden" />
          {user ? (
            <>
              <Link
                href="/settings/profil"
                title="Buka profil"
                className="mr-1 flex h-9 items-center gap-2 rounded-full pr-2.5 pl-0.5 text-base outline-none hover:text-ai-ink focus-visible:ring-3 focus-visible:ring-ring max-md:hidden"
              >
                <Letter of={user} />
                <span className="max-w-32 truncate">{user.name.split(" ")[0]}</span>
              </Link>
              <Button asChild className={cta}>
                <Link href="/app">Buka app</Link>
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" className="rounded-full text-base font-normal max-md:hidden">
                <Link href="/login">Masuk</Link>
              </Button>
              <Button asChild className={cta}>
                <Link href="/signup">Buat akun</Link>
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full md:hidden"
            aria-expanded={open}
            aria-controls="menu-landing"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
        {open && (
          <nav
            id="menu-landing"
            aria-label="Menu"
            className="pop absolute inset-x-3 top-full mt-2 flex flex-col rounded-[1.75rem] bg-white p-2 shadow-[0_0_0_1px_#1415180f,0_18px_40px_#14151824] md:hidden"
          >
            {[...links, user ? ["/settings/profil", "Profil"] : ["/login", "Masuk"]].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className="rounded-full px-5 py-3 outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring"
              >
                {label}
              </a>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
