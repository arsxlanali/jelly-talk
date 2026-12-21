import { z } from "zod";

/**
 * What a learner can ask Pip to chat about, chosen on the talk screen. A fixed list, never free text, so the choice
 * reaches Pip's instructions without anything a learner typed. Job interviews are not here on purpose: they are
 * Sterling's (Plus), and the talk screen sends that wish to him instead.
 */
export const pipTopicSchema = z.enum(["day", "work"]);
export type PipTopic = z.infer<typeof pipTopicSchema>;

export const pipTopics: Record<PipTopic, { label: string }> = {
  day: { label: "My day" },
  work: { label: "Work small talk" },
};

export const DEFAULT_PIP_TOPIC: PipTopic = "day";
