import * as L from "lucide-react";
import type { LucideIcon } from "lucide-react";

export function getIcon(name?: string | null): LucideIcon {
  const icon = name ? (L as unknown as Record<string, LucideIcon>)[name] : undefined;
  return icon ?? L.Scale;
}
