import { connection } from "next/server";
import { planOf } from "@/server/services/entitlements";
import { minutesLeft } from "@/server/services/minutes-left";
import { signedInVisitor } from "@/server/services/visitor";

/**
 * What the visitor has left to talk, so the talk screen can say so before a setup and the mic prompt. Asking never
 * creates a user, so a visitor with no session gets null. The call's own reservation still decides.
 */
export async function GET() {
  // Per visitor, never prerendered (as in /api/plan).
  await connection();
  const visitor = await signedInVisitor();
  const minutes = visitor.ok ? await minutesLeft(visitor.userId, await planOf(visitor.userId)) : null;
  return Response.json({ minutes }, { headers: { "Cache-Control": "no-store" } });
}
