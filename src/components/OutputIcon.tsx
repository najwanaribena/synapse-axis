import type { Output } from "@/shared";
import { FileText, Globe, Presentation } from "lucide-react";

const icons = { doc: FileText, slides: Presentation, web: Globe };
export const OutputIcon = ({ type, className }: { type: Output["type"]; className?: string }) => { const Icon = icons[type]; return <Icon aria-hidden className={className} />; };
