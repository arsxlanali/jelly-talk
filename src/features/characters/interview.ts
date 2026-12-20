import { z } from "zod";

/** How senior the job is: Sterling pitches his questions at this level. */
export const interviewLevels = [
  { id: "first_job", label: "First job", hint: "Your studies, projects and part-time work" },
  { id: "mid", label: "A few years in", hint: "Real results from the jobs you've had" },
  { id: "senior", label: "Senior", hint: "Leading people, hard calls and their impact" },
] as const;
export const interviewLevelSchema = z.enum(["first_job", "mid", "senior"]);
export type InterviewLevel = z.infer<typeof interviewLevelSchema>;

export const ROLE_MAX_CHARS = 60;

/** Sterling asks this many main questions, announcing each ("Question two."); the call screen counts them. */
export const INTERVIEW_STEPS = 5;

const numberWords = ["one", "two", "three", "four", "five"];

/** The highest main question Sterling has announced so far in his lines, or 0 before the first. */
export function questionReached(characterLines: readonly string[]): number {
  let reached = 0;
  for (const line of characterLines) {
    for (const match of line.matchAll(/question (one|two|three|four|five|[1-5])\b/gi)) {
      const word = match[1]?.toLowerCase() ?? "";
      const step = numberWords.includes(word) ? numberWords.indexOf(word) + 1 : Number(word);
      reached = Math.max(reached, Math.min(step, INTERVIEW_STEPS));
    }
  }
  return reached;
}

/** Quick picks under the role field: jobs English learners most often interview for abroad. */
export const roleSuggestions = ["Software engineer", "Nurse", "Sales", "Teacher"] as const;

/**
 * The job a learner is preparing for. The role is free text that ends up inside Sterling's instructions, so it is
 * reduced to one plain line of letters, numbers and simple punctuation before anything else sees it.
 */
export const interviewSchema = z.object({
  role: z
    .string()
    .transform((role) =>
      role
        .replace(/[^\p{L}\p{N} &/,.+#()-]/gu, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .pipe(z.string().min(2).max(ROLE_MAX_CHARS)),
  level: interviewLevelSchema,
});
export type Interview = z.infer<typeof interviewSchema>;
