import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Dumbbell, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { getGameSettings, getPauses } from "@/lib/data/game";
import { MAX_PAUSES, PAUSE_WINDOW } from "@/lib/game/levels";
import { addDays, todayKey, weekStart } from "@/lib/progress/dates";
import { GameSettings } from "./_components/game-settings";
import { VoiceSettings } from "./_components/voice-settings";

export const metadata: Metadata = { title: "Nastavení" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Nastavení" />
      <Link href="/cviky" className="mb-4 flex min-h-16 items-center gap-3 rounded-[20px] border border-border bg-card px-5 py-3">
        <Dumbbell className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">Číselník cviků</span>
          <span className="text-xs text-muted-foreground">Přidat cvik, soubor pro trenéra</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
      <VoiceSettings />
      <Suspense fallback={null}>
        <GameSection />
      </Suspense>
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

async function GameSection() {
  await requireUser();
  const [settings, pauses] = await Promise.all([getGameSettings(), getPauses()]);
  if (!settings.ok || !pauses.ok) {
    const error = !settings.ok ? settings.error : !pauses.ok ? pauses.error : "";
    return (
      <section id="hra" className="mb-4 rounded-[20px] border border-border bg-card p-5 text-sm text-muted-foreground">
        {error}
      </section>
    );
  }
  const week = weekStart(todayKey());
  const from = addDays(week, -7 * (PAUSE_WINDOW - 1));
  const used = pauses.value.filter((w) => w >= from && w <= week).length;
  return (
    <GameSettings
      weeklyTarget={settings.value.weeklyTarget}
      enabled={settings.value.enabled}
      hiddenGroups={settings.value.hiddenGroups}
      pausedThisWeek={pauses.value.includes(week)}
      pausesUsed={used}
      maxPauses={MAX_PAUSES}
    />
  );
}
