import type { CharacterId } from "./cast";
import { INTERVIEW_STEPS } from "./interview";
import type { TravelScene } from "./travel-scenes";

/**
 * What a friend says while the learner sets up a call: who they will be and what the learner has to do, so the first
 * call needs no instructions. Miso never hints that something will go wrong (miso-scenes.ts keeps that on the server).
 */
const misoLines: Record<TravelScene | "choosing", string> = {
  choosing: "Pick a place. I’ll play whoever works there.",
  cafe: "I’m your server. You just want lunch.",
  hotel: "I’m on the desk tonight. You just want your key.",
};

/** The line for the setup as it stands, or undefined for a friend whose call needs no setup. */
export function setupLine(caller: CharacterId, scene: TravelScene | undefined): string | undefined {
  if (caller === "miso") return misoLines[scene ?? "choosing"];
  return caller === "sterling" ? `${INTERVIEW_STEPS} questions. Answer as you would on the day.` : undefined;
}
