"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, Settings, Target, TrendingUp, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { AtlasWordmark } from "@/components/atlas-logo";

const ITEMS = [
  { href: "/", label: "Domů", icon: House },
  { href: "/historie", label: "Historie", icon: CalendarDays },
  { href: "/progres", label: "Progres", icon: TrendingUp },
  { href: "/cile", label: "Cíle", icon: Target },
  { href: "/profil", label: "Profil", icon: Trophy },
  { href: "/nastaveni", label: "Nastavení", icon: Settings },
] as const;

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
}

/** Bottom tab bar on phones. */
export function BottomNav() {
  const isActive = useIsActive();
  return (
    <nav
      aria-label="Hlavní navigace"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-border bg-nav pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className={cn(
            "flex h-[72px] min-w-0 flex-col items-center justify-center gap-1 text-[10.5px]",
            isActive(href) ? "text-primary" : "text-muted-foreground",
          )}
        >
          <Icon className="size-[22px]" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Sidebar on tablets and desktop. */
export function SideNav() {
  const isActive = useIsActive();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-8 border-r border-border bg-nav px-4 py-8 md:flex">
      <Link href="/" aria-label="Atlas – přehled" className="self-start px-3 text-2xl">
        <AtlasWordmark />
      </Link>
      <nav aria-label="Hlavní navigace" className="flex flex-col gap-1">
        {ITEMS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={cn(
              "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
              isActive(href)
                ? "bg-secondary text-primary"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
