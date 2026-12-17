import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getAllowedEmails, getSupabaseEnv } from "@/lib/env";
import type { CurrentUser } from "@/lib/auth";

/**
 * Settings of the coach's MCP endpoint. Both are server-only secrets (never NEXT_PUBLIC_*).
 * ATLAS_MCP_TOKEN: the key the coach's connector sends as "Authorization: Bearer <key>".
 * SUPABASE_SECRET_KEY: Supabase secret key (sb_secret_...), the endpoint has no browser session.
 * Set them for Production only: previews share the production database.
 */
export function getMcpEnv() {
  const supabase = getSupabaseEnv();
  const token = process.env.ATLAS_MCP_TOKEN;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabase || !token || token.length < 32 || !secretKey) return null;
  return { url: supabase.url, token, secretKey };
}

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Compares the bearer token in constant time. */
export function isValidToken(header: string | null, token: string) {
  const match = header?.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  return timingSafeEqual(digest(match[1].trim()), digest(token));
}

let cachedUser: CurrentUser | null = null;

/**
 * Client with the secret key (skips RLS) and the app's user: the first e-mail in ALLOWED_EMAILS.
 * The user is looked up once per server instance.
 */
export async function createMcpDb(env: { url: string; secretKey: string }): Promise<{
  supabase: SupabaseClient;
  user: CurrentUser;
}> {
  const supabase = createClient(env.url, env.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  if (cachedUser) return { supabase, user: cachedUser };

  const email = getAllowedEmails()[0];
  if (!email) throw new Error("ALLOWED_EMAILS is empty.");
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw new Error(`Cannot read users: ${error.message}`);
    const found = data.users.find((u) => u.email?.toLowerCase() === email);
    if (found) {
      cachedUser = { id: found.id, email };
      return { supabase, user: cachedUser };
    }
    if (data.users.length < 100) break;
  }
  throw new Error(`User ${email} not found in Supabase Auth.`);
}
