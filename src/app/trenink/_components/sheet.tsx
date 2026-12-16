"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Bottom sheet on phones, centered panel on desktop. Closes on Escape and backdrop tap. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="presentation">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex max-h-[88dvh] w-full max-w-xl flex-col rounded-t-3xl border border-border bg-card pb-[env(safe-area-inset-bottom)] md:rounded-3xl"
      >
        <header className="flex items-center justify-between gap-3 py-2 pr-2 pl-5">
          <h2 className="font-heading text-lg font-bold">{title}</h2>
          <Button variant="ghost" size="icon" className="size-11 rounded-full" onClick={onClose} aria-label="Zavřít">
            <X aria-hidden="true" />
          </Button>
        </header>
        <div className="flex flex-col gap-4 overflow-y-auto px-5 pb-5">{children}</div>
      </section>
    </div>
  );
}
