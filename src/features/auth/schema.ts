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
export type AccountState = { status: "idle" | "error" | "signed_out"; message: string };
