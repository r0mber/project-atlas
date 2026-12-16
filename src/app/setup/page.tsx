import type { Metadata } from "next";

export const metadata: Metadata = { title: "Nastavení chybí" };

export default function SetupPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Nastavení</p>
        <h1 className="mt-2 font-heading text-2xl font-bold">Chybí napojení na Supabase</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Ve Vercelu doplň proměnné prostředí <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
          <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> a <code>ALLOWED_EMAILS</code> a spusť
          nový deploy. Návod je v <code>docs/ARCHITECTURE.md</code>.
        </p>
      </div>
    </main>
  );
}
