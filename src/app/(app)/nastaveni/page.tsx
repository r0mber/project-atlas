import type { Metadata } from "next";
import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { signOut } from "@/app/login/actions";

export const metadata: Metadata = { title: "Nastavení" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Nastavení" />
      <section className="flex flex-col gap-4 rounded-[20px] border border-border bg-card p-5">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Přihlášen jako</span>
          <Suspense fallback={<span className="text-base font-semibold">…</span>}>
            <UserEmail />
          </Suspense>
        </div>
        <form action={signOut}>
          <Button type="submit" variant="secondary" className="h-11 rounded-xl">
            <LogOut aria-hidden="true" />
            Odhlásit se
          </Button>
        </form>
      </section>
    </>
  );
}

async function UserEmail() {
  const user = await requireUser();
  return <span className="text-base font-semibold break-all">{user.email}</span>;
}
