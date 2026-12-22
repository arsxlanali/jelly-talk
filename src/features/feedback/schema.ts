import { z } from "zod";
import { travelSceneSchema } from "@/features/characters/travel-scenes";

/**
 * What the feedback model returns for one call, and what the result screen shows. The model is asked for exactly this
 * shape (its JSON Schema is generated from it) and its answer is parsed with it: model output is untrusted and is only
 * ever rendered as text.
 */
export const fixSchema = z.object({
  /** The learner's own words, quoted from the transcript. */
  said: z.string().min(1).max(300),
  /** How a fluent speaker would say it, as close to their meaning as possible. */
  better: z.string().min(1).max(300),
  /** Why, in one short plain sentence. */
  why: z.string().min(1).max(200),
});

export const reportSchema = z.object({
  fluency: z.string().min(1).max(400),
  grammar: z.string().min(1).max(400),
  vocabulary: z.string().min(1).max(400),
  nextTime: z.string().min(1).max(400),
});

/** The CEFR bands, lowest first: their order is what `speakingRange` compares. */
export const cefrBands = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const cefrBandSchema = z.enum(cefrBands);
export type CefrBand = z.infer<typeof cefrBandSchema>;

/**
 * A cautious estimate of spoken interaction from one call: a range, never a level, with the learner's own line that
 * shows it. Kept free of refinements (low ≤ high) because the model's JSON Schema can't express them and a failed
 * parse would lose the fixes too: `speakingRange` orders it and drops a range too wide to mean anything.
 */
export const spokenRangeSchema = z.object({
  low: cefrBandSchema,
  high: cefrBandSchema,
  /** The learner's words, quoted from the transcript, that best show the range. */
  evidence: z.string().min(1).max(300),
});
export type SpokenRange = z.infer<typeof spokenRangeSchema>;

export const modelFeedbackSchema = z.object({
  /** Empty when the learner's English had nothing real to fix: a made-up correction would teach them a wrong rule. */
  fixes: z.array(fixSchema).max(3),
  /** The best thing they said, verbatim, or null if nothing stood out. */
  bestSentence: z.string().max(300).nullable(),
  /** Null when the call gave too little to go on. */
  spokenRange: spokenRangeSchema.nullable(),
  report: reportSchema,
});
export type ModelFeedback = z.infer<typeof modelFeedbackSchema>;

/**
 * How a travel scene with Miso ended (docs/slices/miso-travel.md). Quotes are checked against the transcript in code
 * and set to null when they aren't there; an unproven success is marked `partly`, never `got_it`.
 */
export const sceneOutcomes = ["got_it", "partly", "not_yet"] as const;
export const sceneResultSchema = z.object({
  outcome: z.enum(sceneOutcomes),
  /** The learner's exact words that decided the outcome, or null if no line shows it. */
  evidence: z.string().min(1).max(300).nullable(),
  /** Whether the learner dealt with the surprise themselves, with Miso's help, or not at all. */
  surprise: z.enum(["handled", "helped", "missed"]),
  /** The moment that mattered: what Miso said, what the learner said back (null if nothing), and a line that works. */
  counterLine: z.object({
    heard: z.string().min(1).max(300),
    said: z.string().min(1).max(300).nullable(),
    better: z.string().min(1).max(300),
  }),
  /** One change to try in the replay. */
  tryNext: z.string().min(1).max(200),
});
export type SceneResult = z.infer<typeof sceneResultSchema>;

/** A scene call gets the usual feedback plus how the scene ended. */
export const sceneFeedbackSchema = modelFeedbackSchema.extend({ scene: sceneResultSchema });
export type SceneFeedback = z.infer<typeof sceneFeedbackSchema>;

/** Filler words are counted in code, not by the model: exact, free, and testable. */
export const fillerSchema = z.object({ word: z.string(), count: z.number().int().positive() });
export type Filler = z.infer<typeof fillerSchema>;

export const callFeedbackSchema = modelFeedbackSchema.extend({
  /** Calls saved before the range existed have none. */
  spokenRange: spokenRangeSchema.nullable().optional(),
  fillers: z.array(fillerSchema),
  /** Only Miso's scene calls have one: how the scene ended. */
  scene: sceneResultSchema.optional(),
});
export type CallFeedback = z.infer<typeof callFeedbackSchema>;

/**
 * The feedback as the browser gets it. The full report is the part Plus pays for, so it is left out (null) for free
 * visitors rather than sent and blurred: what reaches the browser can be read.
 */
export const sharedFeedbackSchema = callFeedbackSchema.extend({ report: reportSchema.nullable() });
export type SharedFeedback = z.infer<typeof sharedFeedbackSchema>;

/** What GET /api/sessions/[id] and POST /api/sessions/[id]/finish return. */
export const callResultSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ready"),
    characterId: z.string(),
    /** Which scene a Miso call played, as stored when it started; absent for everyone else. */
    scene: travelSceneSchema.optional(),
    feedback: sharedFeedbackSchema,
  }),
  /** The learner said too little to find real fixes: no model call was made. */
  z.object({ status: z.literal("too_short"), characterId: z.string() }),
  z.object({ status: z.literal("writing"), characterId: z.string() }),
  /** The model failed; `canRetry` says whether attempts are left. */
  z.object({ status: z.literal("failed"), characterId: z.string(), canRetry: z.boolean() }),
]);
export type CallResult = z.infer<typeof callResultSchema>;
