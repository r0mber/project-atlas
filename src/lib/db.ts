import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Db = { supabase: SupabaseClient; user: CurrentUser };

/**
 * Database access outside a browser session (the coach's MCP endpoint).
 * Set by `runWithDb`; the data layer then uses this client instead of the cookie one.
 */
const store = new AsyncLocalStorage<() => Promise<Db>>();

/**
 * Runs `fn` with the database from `connect` as the data layer's database.
 * `connect` is called at most once, and only when something reads data.
 */
export function runWithDb<T>(connect: () => Promise<Db>, fn: () => Promise<T>): Promise<T> {
  let pending: Promise<Db> | null = null;
  return store.run(() => (pending ??= connect()), fn);
}

/**
 * The database for the current request: the signed-in user with their cookie client
 * (redirects to /login when signed out), or the client set by `runWithDb`.
 *
 * The client from `runWithDb` uses the secret key and skips RLS. The project has a single
 * user (sign-ups are off), and every insert sets `user_id` explicitly.
 */
export async function db(): Promise<Db> {
  const scoped = store.getStore();
  if (scoped) return scoped();
  const user = await requireUser();
  const supabase = await createClient();
  return { supabase, user };
}
