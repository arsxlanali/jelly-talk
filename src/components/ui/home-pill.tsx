import Link from "next/link";
import { AccountControl } from "@/features/auth/components/account-control";

/** The way home on screens outside the landing: the name, on a jelly pill at the top. */
export function HomePill() {
  return (
    <nav
      aria-label="Page"
      className="relative z-30 flex flex-wrap items-center justify-center gap-3 px-4 pt-4"
    >
      <Link href="/" className="jelly-surface px-5 py-2 font-display text-xl font-semibold jelly-card">
        Jelly Talk
      </Link>
      <div className="jelly-surface flex items-center rounded-full p-1 jelly-card">
        <AccountControl />
      </div>
    </nav>
  );
}
