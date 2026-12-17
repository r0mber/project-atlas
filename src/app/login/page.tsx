import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Přihlášení" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <h1 className="font-heading text-4xl font-bold tracking-tight text-brand-gradient">Atlas</h1>
        <p className="mt-2 mb-8 text-sm text-muted-foreground">Osobní tréninkový deník</p>
        <div className="rounded-3xl border border-border bg-card p-5">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
