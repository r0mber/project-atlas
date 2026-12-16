import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return (
    <header className="mb-6 flex items-center justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        {eyebrow ? <span className="text-[13px] text-muted-foreground">{eyebrow}</span> : null}
        <h1 className="font-heading text-[28px] font-bold tracking-tight md:text-4xl">{title}</h1>
      </div>
      {action}
    </header>
  );
}

export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-border bg-card p-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">Brzy</p>
      <h2 className="mt-2 font-heading text-xl font-bold">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
    </div>
  );
}
