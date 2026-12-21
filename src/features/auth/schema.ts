import { z } from "zod";
import { avatarUrlSchema } from "@/lib/avatar";

export const accountSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("guest") }),
  z.object({
    status: z.literal("signed_in"),
    name: z.string().min(1).max(80),
    avatarUrl: avatarUrlSchema.optional(),
  }),
]);
export type Account = z.infer<typeof accountSchema>;
/**
 * Why a visitor went to Google, kept in a cookie until they are back: to save this guest's practice (link), to sign in
 * with nobody here yet (login), or to leave this guest for an account that already exists (switch).
 */
export const googleIntentSchema = z.enum(["link", "login", "switch"]);
export type GoogleIntent = z.infer<typeof googleIntentSchema>;
export type AccountState = { status: "idle" | "error" | "signed_out"; message: string };
