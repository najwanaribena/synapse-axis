import { Moon, Sun } from "lucide-react";
import { setTheme, useDark } from "@/lib/theme";
import { Button } from "./ui/button";

export function ThemeToggle() {
  const dark = useDark();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={dark ? "Pakai mode terang" : "Pakai mode gelap"}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}
