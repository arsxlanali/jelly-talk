import type { NextConfig } from "next";
import { GOOGLE_AVATAR_PREFIX } from "./src/lib/avatar";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Signed-in learners' Google photos, and nothing else remote (src/lib/avatar.ts).
  images: { remotePatterns: [new URL(`${GOOGLE_AVATAR_PREFIX}**`)] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
