import Link from "next/link";
import { AccountControl } from "@/features/auth/components/account-control";

/** The way home on screens outside the landing: the same jelly pill as the landing's nav, with the name and account. */
export function HomePill() {
  return (
    <nav aria-label="Page" className="relative z-30 flex justify-center px-4 pt-4">
      <div className="jelly-surface flex items-center gap-1 py-1 pr-1 pl-5 jelly-card">
        <Link href="/" className="mr-3 font-display text-xl font-semibold whitespace-nowrap">
          Jelly Talk
        </Link>
        <AccountControl />
      </div>
    </nav>
  );
}
