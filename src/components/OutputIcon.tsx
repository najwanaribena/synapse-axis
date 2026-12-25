import type { Output } from "@/shared";
import { FileText, Globe, Presentation, Table2 } from "lucide-react";

const icons = { doc: FileText, slides: Presentation, sheet: Table2, web: Globe };
export const OutputIcon = ({ type, className }: { type: Output["type"]; className?: string }) => {
  const Icon = icons[type];
  return <Icon aria-hidden className={className} />;
};
