import { z } from "zod";

/**
 * Google profile photos, the only remote images the app shows. next.config.ts allows exactly this prefix for
 * next/image, and the server passes a photo on only if it matches, so a changed or odd URL falls back to the initial
 * instead of breaking the header.
 */
export const GOOGLE_AVATAR_PREFIX = "https://lh3.googleusercontent.com/a/";

export const avatarUrlSchema = z
  .string()
  .max(2048)
  .refine((url) => url.startsWith(GOOGLE_AVATAR_PREFIX) && !/[?#\s]/.test(url));
