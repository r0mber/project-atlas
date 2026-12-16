import type { ReactNode } from "react";
import { BottomNav, SideNav } from "@/components/app-nav";

/** Shell for signed-in screens. The proxy already sends guests to /login. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <SideNav />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-3xl flex-1 px-5 pt-7 pb-[calc(96px+env(safe-area-inset-bottom))] md:px-10 md:pt-12 md:pb-12">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
