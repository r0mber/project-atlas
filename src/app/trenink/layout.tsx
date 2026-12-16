import type { ReactNode } from "react";

/** Workout mode is full screen: no tab bar, one column for one hand. */
export default function WorkoutLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pt-[calc(16px+env(safe-area-inset-top))] pb-[calc(24px+env(safe-area-inset-bottom))] md:px-6 md:pt-10">
      {children}
    </main>
  );
}
