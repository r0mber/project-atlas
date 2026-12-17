import { createMcpHandler } from "mcp-handler";
import { runWithDb } from "@/lib/db";
import { createMcpDb, getMcpEnv, isValidToken } from "@/lib/mcp/context";
import { registerCoachTools } from "@/lib/mcp/tools";

/**
 * MCP endpoint for the AI coach (Claude custom connector), see docs/features/11-napojeni-coache.md.
 * Auth: "Authorization: Bearer <ATLAS_MCP_TOKEN>". Excluded from the login proxy (src/proxy.ts).
 */
const mcp = createMcpHandler(registerCoachTools, {
  serverInfo: { name: "atlas", version: "1.0.0" },
  instructions:
    "Atlas is the athlete's workout log. Start with atlas_overview. Plans use atlas.plan/v1 and catalog codes " +
    "(get_catalog). Write only via queue_workouts / remove_from_queue.",
});

const plain = (status: number, message: string) =>
  new Response(JSON.stringify({ error: message }), { status, headers: { "content-type": "application/json" } });

async function handler(request: Request) {
  const env = getMcpEnv();
  if (!env) return plain(503, "MCP is not configured (ATLAS_MCP_TOKEN, SUPABASE_SECRET_KEY).");
  if (!isValidToken(request.headers.get("authorization"), env.token)) return plain(401, "Unauthorized");

  // The database is opened only when a tool reads or writes data.
  return runWithDb(() => createMcpDb(env), () => mcp(request));
}

export const maxDuration = 60;
export { handler as GET, handler as POST, handler as DELETE };
