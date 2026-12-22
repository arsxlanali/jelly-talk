import { cast, castIds, type CastId, type CharacterId } from "@/features/characters/cast";
import type { TravelScene } from "@/features/characters/travel-scenes";
import type { Beat } from "@/features/jelly/stage/director";
import type { RoomId } from "@/features/jelly/stage/furniture";

/**
 * The scene for whoever is picked: the whole cast in a character select on the picked one's wall. High on the
 * screen, so the name, the arrows and the call button fit under it.
 */
const pickedBeat = (id: CastId): Beat => ({
  id: `talk-${id}`,
  cast: castIds,
  world: id,
  word: cast[id].word,
  wide: { x: 0, y: 0.36, size: 0.32 },
  narrow: { x: 0, y: 0.33, size: 0.23 },
});

/**
 * A call is just the two of you, at the caller's place: the friends, the podiums and the giant word leave, the
 * caller's jelly furniture pops in, and the caller stands alone in the middle, bigger, with its speech bubble
 * hanging under it (DESIGN.md §4). Bloop's Ear round takes the stage the same way.
 */
const callBeat = (id: CastId, room: RoomId = id): Beat => ({
  id: `call-${room}`,
  cast: [id],
  world: id,
  word: "",
  room,
  wide: { x: 0, y: 0.4, size: 0.4 },
  narrow: { x: 0, y: 0.46, size: 0.3 },
});

/**
 * Setting up a call that needs answers first (Sterling's interview, Miso's scene): the caller on its own wall, in its room (its
 * jelly furniture pops in) with its giant word behind, stepped aside to the right on wide screens and up to the top
 * on a phone, so the setup panel can come in beside it.
 */
const setupBeat = (id: CharacterId, room: RoomId = id): Beat => ({
  id: `setup-${room}`,
  cast: [id],
  world: id,
  word: cast[id].word,
  room,
  wide: { x: 0.62, y: 0.02, size: 0.44 },
  narrow: { x: 0, y: 0.47, size: 0.18 },
});

export type BeatAt = {
  busy: boolean;
  settingUp: boolean;
  playing: boolean;
  caller: CharacterId;
  picked: CastId;
  /** Miso's scene, once picked: the room becomes the place it happens in. */
  scene: TravelScene | undefined;
};

/** The scene for the moment: the call, Bloop's round, the setup before a call, or the character select. */
export function stageBeat(at: BeatAt): Beat {
  const room = at.caller === "miso" ? at.scene : undefined;
  if (at.busy) return callBeat(at.caller, room);
  if (at.playing) return callBeat(at.picked);
  return at.settingUp ? setupBeat(at.caller, room) : pickedBeat(at.picked);
}
