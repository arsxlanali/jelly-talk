import { z } from "zod";
import { startAnalytics } from "@/lib/analytics";

// Our Content Security Policy forbids eval in the browser (src/lib/security-headers.ts). Zod probes for it with
// `Function("")` to compile schemas faster, and the blocked probe prints a CSP error in every page's console; jitless
// skips the probe and the compiling, which our small schemas don't need.
z.config({ jitless: true });

startAnalytics();
