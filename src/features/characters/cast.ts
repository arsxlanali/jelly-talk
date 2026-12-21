import { z } from "zod";
import type { CharacterLook } from "@/features/jelly/look";
import { bodyColours, type PaletteSeed } from "./palette";

/**
 * The cast: single source of truth for who the characters are. Safe for the browser: the voice prompts live in
 * src/server/services/character-prompts.ts so they never ship to the client. All four are shown; Sterling, Bloop and
 * Miso are Plus. Pip (free chats), Sterling (mock interviews) and Miso (travel scenes) take calls; Bloop plays.
 */
export const castIdSchema = z.enum(["pip", "sterling", "bloop", "miso"]);
export type CastId = z.infer<typeof castIdSchema>;
/** Everyone, in the order they stand in a row or a character select. */
export const castIds = castIdSchema.options;
/** The characters a call can be started with. */
export const characterIdSchema = z.enum(["pip", "sterling", "miso"]);
export type CharacterId = z.infer<typeof characterIdSchema>;

export type Character = {
  id: CastId;
  name: string;
  mode: string;
  /** The mode in one word, where space is short (the practice page's filter). */
  niche: string;
  tier: "free" | "plus";
  /** What practising with them is like, in one line. */
  pitch: string;
  /** The giant word on their wall, behind them. */
  word: string;
  /**
   * What they say under themselves on the talk screen, in their voice: a line and a quieter aside. Pip asks for your
   * ears; a locked friend asks to be let out.
   */
  invite: { line: string; aside: string };
  look: CharacterLook;
  /** Body and wall colours: the seed for everything else on their page and their body. */
  palette: PaletteSeed;
};

/**
 * Every character's colours, from two values each: their body and their wall (palette.ts derives the rest, for the
 * page and the 3D body, with contrast enforced). Retune a character here and nowhere else. Walls are the body's own
 * hue, tone on tone (body ~60% towards white in OKLab; DESIGN.md §2).
 */
const palettes = {
  pip: { body: "#ff9a70", wall: "#ffd8c6" },
  sterling: { body: "#7473c8", wall: "#c4c6eb" },
  bloop: { body: "#b8e05a", wall: "#e2f4c3" },
  miso: { body: "#3cc2b4", wall: "#bce7e0" },
} satisfies Record<CastId, PaletteSeed>;

/**
 * Pip: a squat peach gummy on stubby feet, with two long floppy ears that do most of its acting (perked when it
 * listens, pinned back when cross, drooping when sad, flopping after every hop).
 */
const pipLook: CharacterLook = {
  parts: [
    { shape: "roundCone", at: [0, -0.24, 0], bottomRadius: 0.58, topRadius: 0.46, height: 0.28, blend: 0 },
    { shape: "sphere", at: [-0.27, -0.72, 0.2], radius: 0.14, blend: 0.07 },
    { shape: "sphere", at: [0.27, -0.72, 0.2], radius: 0.14, blend: 0.07 },
  ],
  floorY: -0.82,
  // Tall enough to take in the ears: touching one flicks it.
  hitArea: { x: 0, y: -0.02, radiusX: 0.72, radiusY: 0.95 },
  colors: bodyColours(palettes.pip),
  face: {
    eyeSpacing: 0.21,
    eyeY: -0.1,
    eyeWidth: 0.075,
    eyeHeight: 0.1,
    eyeDepth: 0.53,
    mouthY: -0.33,
    mouthWidth: 0.15,
  },
  ears: { root: [0.24, 0.34], length: 0.64, radius: 0.16 },
  density: 2.4,
  // Milkier than the others: clear orange jelly deepens to tomato red where it is thick, and Pip is peach.
  milk: 0.65,
  personality: {
    springiness: 1,
    wobble: 1,
    breathSeconds: 3.2,
    blinkEvery: [2.2, 5.5],
    hop: 1,
    energy: 1,
  },
  // Every outline runs clockwise, so where ears and feet overlap the body they add up instead of punching holes.
  posterPath:
    "M65 38 C84 38 97 56 97 76 C97 96 83 109 65 109 C47 109 33 96 33 76 C33 56 46 38 65 38 Z " +
    "M72 46 C74 34 84 24 98 19 C106 17 107 26 100 30 C92 35 88 40 84 48 Z " +
    "M46 48 C42 40 38 35 30 30 C23 26 24 17 32 19 C46 24 56 34 58 46 Z " +
    "M43 104 a8 8 0 1 1 16 0 a8 8 0 1 1 -16 0 Z M71 104 a8 8 0 1 1 16 0 a8 8 0 1 1 -16 0 Z",
};

/**
 * Sterling: an upright navy-plum block with a collar, calm and warmly strict. Firm jelly: it barely hops and settles
 * fast, like someone who has done a hundred interviews.
 */
const sterlingLook: CharacterLook = {
  parts: [
    { shape: "roundBox", at: [0, -0.1, 0], halfSize: [0.46, 0.66, 0.4], rounding: 0.36, blend: 0 },
    { shape: "roundBox", at: [0, -0.02, 0.02], halfSize: [0.5, 0.07, 0.43], rounding: 0.07, blend: 0.04 },
  ],
  floorY: -0.76,
  hitArea: { x: 0, y: -0.08, radiusX: 0.55, radiusY: 0.75 },
  colors: bodyColours(palettes.sterling),
  face: {
    eyeSpacing: 0.18,
    eyeY: 0.3,
    eyeWidth: 0.065,
    eyeHeight: 0.085,
    eyeDepth: 0.38,
    mouthY: 0.13,
    mouthWidth: 0.12,
  },
  density: 2.0,
  personality: {
    springiness: 1.3,
    wobble: 0.6,
    breathSeconds: 4.2,
    blinkEvery: [3, 6.5],
    hop: 0.4,
    energy: 0.5,
  },
  posterPath:
    "M59.5 34.6 H70.5 A19.5 19.5 0 0 1 90 54 V86.7 A19.5 19.5 0 0 1 70.5 106.2 H59.5 A19.5 19.5 0 0 1 40 86.7 " +
    "V54 A19.5 19.5 0 0 1 59.5 34.6 Z M41.8 62.2 H88.2 A3.8 3.8 0 0 1 88.2 69.8 H41.8 A3.8 3.8 0 0 1 41.8 62.2 Z",
};

/** Bloop: a wide lime bean, lopsided and bouncy: the playful one, for pronunciation. */
const bloopLook: CharacterLook = {
  parts: [
    { shape: "roundBox", at: [0, -0.36, 0], halfSize: [0.72, 0.42, 0.42], rounding: 0.4, blend: 0 },
    { shape: "sphere", at: [0.25, -0.1, -0.14], radius: 0.36, blend: 0.25 },
  ],
  floorY: -0.78,
  hitArea: { x: 0, y: -0.3, radiusX: 0.8, radiusY: 0.55 },
  colors: bodyColours(palettes.bloop),
  face: {
    eyeSpacing: 0.26,
    eyeY: -0.2,
    eyeWidth: 0.075,
    eyeHeight: 0.1,
    eyeDepth: 0.4,
    mouthY: -0.42,
    mouthWidth: 0.16,
  },
  density: 2.1,
  personality: {
    springiness: 0.8,
    wobble: 1.4,
    breathSeconds: 2.6,
    blinkEvery: [1.8, 4.5],
    hop: 1.3,
    energy: 1.3,
  },
  posterPath:
    "M47.7 61.75 H82.3 A22.75 22.75 0 0 1 82.3 107.25 H47.7 A22.75 22.75 0 0 1 47.7 61.75 Z " +
    "M59 70.4 a19.5 19.5 0 1 1 39 0 a19.5 19.5 0 1 1 -39 0 Z",
};

/** Miso: a low teal puddle with a dome for a head and a backpack bump, easygoing: travel talk. */
const misoLook: CharacterLook = {
  parts: [
    { shape: "roundBox", at: [0, -0.55, 0], halfSize: [0.75, 0.27, 0.5], rounding: 0.27, blend: 0 },
    { shape: "sphere", at: [0, -0.38, 0], radius: 0.42, blend: 0.25 },
    { shape: "sphere", at: [0.38, -0.2, -0.3], radius: 0.26, blend: 0.12 },
  ],
  floorY: -0.82,
  hitArea: { x: 0, y: -0.45, radiusX: 0.8, radiusY: 0.45 },
  colors: bodyColours(palettes.miso),
  face: {
    eyeSpacing: 0.2,
    eyeY: -0.36,
    eyeWidth: 0.07,
    eyeHeight: 0.09,
    eyeDepth: 0.48,
    mouthY: -0.56,
    mouthWidth: 0.13,
  },
  density: 2.1,
  personality: {
    springiness: 0.7,
    wobble: 1.1,
    breathSeconds: 4,
    blinkEvery: [2.5, 6],
    hop: 0.6,
    energy: 0.7,
  },
  posterPath:
    "M39 80.2 H91 A14.6 14.6 0 0 1 91 109.4 H39 A14.6 14.6 0 0 1 39 80.2 Z " +
    "M42.25 85.6 a22.75 22.75 0 1 1 45.5 0 a22.75 22.75 0 1 1 -45.5 0 Z " +
    "M71.6 75.8 a14 14 0 1 1 28 0 a14 14 0 1 1 -28 0 Z",
};

export const cast: Record<CastId, Character> = {
  pip: {
    id: "pip",
    name: "Pip",
    mode: "Everyday conversation",
    niche: "Everyday",
    tier: "free",
    pitch: "Wants to hear about your day, and laughs at your jokes.",
    word: "Chit-chat",
    invite: { line: "I need ears. Yours, specifically.", aside: "Three minutes, out loud, about your day." },
    look: pipLook,
    palette: palettes.pip,
  },
  sterling: {
    id: "sterling",
    name: "Sterling",
    mode: "Job interviews",
    niche: "Interviews",
    tier: "plus",
    pitch: "Asks the follow-up question you were hoping to skip, then helps you answer it.",
    word: "Interview",
    invite: {
      line: "Your next interview, rehearsed until it feels easy.",
      aside: "Let me out and we start.",
    },
    look: sterlingLook,
    palette: palettes.sterling,
  },
  bloop: {
    id: "bloop",
    name: "Bloop",
    mode: "Pronunciation",
    niche: "Pronunciation",
    tier: "plus",
    // Promises only what a model can honestly do: train the ear, and say which word it heard (bloop-sounds.md).
    pitch: "Ship or sheep? Plays with the words people mix up, until your ear can tell.",
    word: "Ship-sheep",
    invite: { line: "Ship or sheep? Bet your ear can tell.", aside: "Let me out and we start." },
    look: bloopLook,
    palette: palettes.bloop,
  },
  miso: {
    id: "miso",
    name: "Miso",
    mode: "Travel",
    niche: "Travel",
    tier: "plus",
    pitch: "Plays the waiter and the hotel desk, so you can rehearse the trip before you take it.",
    word: "Tickets",
    invite: {
      line: "Bags packed, tickets ready.",
      aside: "Let me out and we’ll order lunch together.",
    },
    look: misoLook,
    palette: palettes.miso,
  },
};

/** The Plus characters, in the order the landing shows them. */
export const lockedCast = (["sterling", "bloop", "miso"] as const).map((id) => cast[id]);
/** Their ids: locked until the visitor has Plus. */
export const lockedIds: readonly CastId[] = lockedCast.map((character) => character.id);

/** Bloop plays a sound game instead of taking calls (docs/slices/bloop-sounds.md): the Ear round, for Plus. */
export const playsSoundGame = (id: CastId): boolean => id === "bloop";
/** Whether a call with them can be started today; the others are shown and say they are on the way. */
export const takesCalls = (id: CastId): id is CharacterId => characterIdSchema.safeParse(id).success;
/** Usable today: a call can be started, or (Bloop) his game can be played. The others say they are on the way. */
export const isReady = (id: CastId): boolean => takesCalls(id) || playsSoundGame(id);
/** The way to a ready friend, on a button: Bloop is played with, the others are talked to. */
export const goLabel = (id: CastId): string =>
  playsSoundGame(id) ? `Play with ${cast[id].name}` : `Talk to ${cast[id].name}`;
/** The Plus friends who are ready today: what Plus can honestly be sold with. */
export const readyPlusCast = lockedCast.filter(({ id }) => isReady(id));
/** On the way: part of the cast, not ready yet. */
export const comingCast = castIds.filter((id) => !isReady(id)).map((id) => cast[id]);
