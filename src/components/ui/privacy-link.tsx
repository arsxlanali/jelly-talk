import Link from "next/link";
import type { ReactNode } from "react";

/** The way to /privacy from a line of small print; it wears the line's own size and colour. */
export function PrivacyLink({ children }: { children: ReactNode }) {
  return (
    <Link href="/privacy" className="font-semibold whitespace-nowrap underline underline-offset-4">
      {children}
    </Link>
  );
}
