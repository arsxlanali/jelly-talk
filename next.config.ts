import type { NextConfig } from "next";
import { POSTHOG_HOST } from "./src/lib/analytics-events";
import { GOOGLE_AVATAR_PREFIX } from "./src/lib/avatar";
import { securityHeaders } from "./src/lib/security-headers";

// Read when the config loads, after Next has loaded the .env files (src/lib/security-headers.ts).
const headers = securityHeaders({
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST || POSTHOG_HOST,
  dev: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Signed-in learners' Google photos, and nothing else remote (src/lib/avatar.ts).
  images: { remotePatterns: [new URL(`${GOOGLE_AVATAR_PREFIX}**`)] },
  // Every response, pages and API alike: the policy, no sniffing, the mic for this site only.
  headers: () => Promise.resolve([{ source: "/:path*", headers }]),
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
