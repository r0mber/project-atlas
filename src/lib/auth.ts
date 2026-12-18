import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isEmailAllowed } from "@/lib/env";

export type CurrentUser = { id: string; email: string };

/**
 * Returns the signed-in user or redirects to /login.
 * Call it in every server page/action that touches data (Data Access Layer).
 * Cached per request: a page that loads data in many parallel calls checks the session once.
 */
export const requireUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const email = claims?.email as string | undefined;

  if (!claims?.sub || !email || !isEmailAllowed(email)) {
    redirect("/login");
  }

  return { id: claims.sub, email };
});
