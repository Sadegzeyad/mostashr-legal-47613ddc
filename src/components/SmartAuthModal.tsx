import { useEffect } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AuthScreen } from "./AuthScreen";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
interface SmartAuthModalProps { open: boolean; onClose: () => void; title: string; description: string; actionLabel?: string; onAuthenticated: (user: User) => void | Promise<void>; }
export function SmartAuthModal({ open, onClose, title, description, actionLabel, onAuthenticated }: SmartAuthModalProps) {
  useEffect(() => { if (!open) return; const close = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, [open, onClose]);
  if (!open) return null;
  async function finish() { const { data, error } = await supabase.auth.getUser(); if (error || !data.user) return; onClose(); await onAuthenticated(data.user); }
  return <div role="dialog" aria-modal="true" aria-labelledby="smart-auth-modal-title" className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-3 backdrop-blur-sm" onClick={onClose}><div className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-lg border border-gold-border bg-card p-3" onClick={e => e.stopPropagation()}><header className="flex items-start justify-between gap-2 p-2"><div><h2 id="smart-auth-modal-title" className="text-sm font-bold text-text-gold">{title}</h2><p className="mt-1 text-xs text-muted-foreground">{description}</p></div><Button variant="ghost" size="icon" aria-label="إغلاق نافذة تسجيل الدخول" onClick={onClose}><X /></Button></header><AuthScreen compact {...(actionLabel ? { actionLabel } : {})} onSuccess={() => void finish()} /></div></div>;
}
