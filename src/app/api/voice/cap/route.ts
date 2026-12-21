import { connection } from "next/server";
import { planOf } from "@/server/services/entitlements";
import { minutesCap } from "@/server/services/minutes-cap";
import { signedInVisitor } from "@/server/services/visitor";

/**
 * Whether the visitor's minutes are used up, so the talk screen can say so before a setup and the mic prompt. Asking
 * never creates a user; a visitor with no session has their minutes. The call's own reservation still decides.
 */
export async function GET() {
  // Per visitor, never prerendered (as in /api/plan).
  await connection();
  const visitor = await signedInVisitor();
  const cap = visitor.ok ? await minutesCap(visitor.userId, await planOf(visitor.userId)) : null;
  return Response.json({ cap }, { headers: { "Cache-Control": "no-store" } });
}
