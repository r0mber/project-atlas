/**
 * Supabase settings from environment variables.
 * Returns null when they are missing (e.g. first Vercel deploy before keys are set),
 * so the app can show a setup screen instead of crashing.
 */
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return { url, key };
}

/** Emails allowed to use the app (comma separated in ALLOWED_EMAILS). */
export function getAllowedEmails(): string[] {
  return (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowed(email: string | undefined | null): boolean {
  if (!email) return false;
  const allowed = getAllowedEmails();
  // Fail closed: with no allowlist configured nobody gets in.
  return allowed.includes(email.toLowerCase());
}
