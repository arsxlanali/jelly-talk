import { connection } from "next/server";
import { planOf, type Plan } from "@/server/services/entitlements";
import { signedInVisitor } from "@/server/services/visitor";

/**
 * The visitor's plan, for the UI's locks and the welcome screen. A visitor with no session is Free; asking never
 * creates a user. Every paid feature re-checks the plan on the server, so this only decides what the page shows.
 */
export async function GET() {
  // Per visitor, never prerendered: stop the build here, before anything reads env or the session.
  await connection();
  const visitor = await signedInVisitor();
  const plan: Plan = visitor.ok ? await planOf(visitor.userId) : "free";
  return Response.json({ plan }, { headers: { "Cache-Control": "no-store" } });
}
