import { Link } from "wouter";
import { useTitle } from "@/lib/useTitle";
import { Button } from "./ui/button";

/** Halaman atau project yang tidak bisa dibuka. */
export function Missing({
  title,
  text,
  href,
  action,
}: {
  title: string;
  text: string;
  href: string;
  action: string;
}) {
  useTitle(title);
  return (
    <main className="mx-auto max-w-md px-6 py-24">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 mb-5 text-muted-foreground">{text}</p>
      <Button asChild>
        <Link href={href}>{action}</Link>
      </Button>
    </main>
  );
}
