import { Suspense } from "react";
import type { Metadata } from "next";
import { reportTabOf } from "@/features/practice/report-tabs";
import { PracticeView } from "./practice-view";

export const metadata: Metadata = {
  title: "Your practice · Jelly Talk",
  robots: { index: false, follow: false },
};

/** The tab to open (`?with=`, Pip's by default) and any word about a sign-in that didn't finish. */
async function Practice({ searchParams }: Pick<PageProps<"/practice">, "searchParams">) {
  const query = await searchParams;
  const notice =
    query.auth === "failed" ? (
      <p role="alert">Google sign-in didn’t finish. Your current practice is still here. Please try again.</p>
    ) : null;
  return <PracticeView first={reportTabOf(query.with)} notice={notice} />;
}

export default function PracticePage({ searchParams }: PageProps<"/practice">) {
  return (
    // The address is read per request: until then, Pip's wall, so the first paint is already the right colour.
    <Suspense fallback={<div data-world="pip" className="min-h-dvh bg-world-wall" />}>
      <Practice searchParams={searchParams} />
    </Suspense>
  );
}
