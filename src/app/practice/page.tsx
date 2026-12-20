import { Suspense } from "react";
import type { Metadata } from "next";
import { HomePill } from "@/components/ui/home-pill";
import { PracticeView } from "./practice-view";

export const metadata: Metadata = {
  title: "Your practice · Jelly Talk",
  robots: { index: false, follow: false },
};

async function AuthNotice({ searchParams }: Pick<PageProps<"/practice">, "searchParams">) {
  const query = await searchParams;
  return query.auth === "failed" ? (
    <p role="alert">
      Google sign-in didn’t finish. Your current practice is still here. Try again. If this Google account
      already has saved practice, open it in another browser; we haven’t moved or merged any calls.
    </p>
  ) : null;
}

export default function PracticePage({ searchParams }: PageProps<"/practice">) {
  return (
    <div data-world="pip" className="min-h-dvh bg-world-wall text-world-ink">
      <HomePill />
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-12 md:py-16">
        <header className="flex flex-col gap-3">
          <h1 className="font-display text-4xl font-semibold md:text-5xl">Your practice</h1>
          <p className="text-lg text-world-muted">
            Your words, a little clearer. Pick up a phrase from your last call.
          </p>
        </header>
        <Suspense fallback={null}>
          <AuthNotice searchParams={searchParams} />
        </Suspense>
        <PracticeView />
      </main>
    </div>
  );
}
