"use client";

import { useSearchParams } from "next/navigation";
import {
  addTransitionType,
  startTransition,
  Suspense,
  useState,
  ViewTransition,
  type ReactNode,
} from "react";
import { HomePill } from "@/components/ui/home-pill";
import { usePlan } from "@/features/billing/hooks/use-plan";
import { comingCast, lockedIds, takesCalls, type CastId } from "@/features/characters/cast";
import type { Mood } from "@/features/jelly/brain/expressions";
import { JellyStage } from "@/features/jelly/components/jelly-stage";
import type { Beat } from "@/features/jelly/stage/director";
import { GoogleAccount } from "@/features/practice/components/account-form";
import { ExistingAccount } from "@/features/practice/components/existing-account";
import { ReportPanel } from "@/features/practice/components/report-panel";
import { ReportTabBar, reportPanelId, reportTabId } from "@/features/practice/components/report-tab-bar";
import { usePractice, type Shelf } from "@/features/practice/hooks/use-practice";
import { turnBetween } from "@/features/practice/report-tabs";
import type { PracticeHistory } from "@/features/practice/schema";
import { continueWithGoogle, openExistingAccount } from "@/app/auth/actions";

/** The tab's friend beside its reports: opposite the text on wide screens, above it on a phone (as on a result). */
const practiceBeat = (friend: CastId, mood: Mood): Beat => ({
  id: `practice-${friend}-${mood}`,
  cast: [friend],
  world: friend,
  word: "",
  wide: { x: 0.5, y: 0.02, size: 0.44 },
  narrow: { x: 0, y: 0.56, size: 0.22 },
  mood,
});

/** Glad to show calls, encouraging over an empty list, thinking while they load, sad when they won't. */
function moodOf(shelf: Shelf | undefined): Mood {
  if (!shelf) return "happy";
  if (shelf.state.kind === "loading") return "thinking";
  if (shelf.state.kind === "error") return "sad";
  return shelf.state.history.entries.length ? "happy" : "encouraging";
}

/** Who this visitor is to us, from whichever friend's reports came back first. */
function accountOf(shelves: Record<"pip" | "sterling", Shelf>): PracticeHistory["account"] | undefined {
  for (const { state } of Object.values(shelves)) if (state.kind === "ready") return state.history.account;
  return undefined;
}

/** The way to a saved account, or, back from Google with one that already exists, the choice to open that one. */
function AccountCard({ guest }: { guest: boolean }) {
  const existing = useSearchParams().get("auth") === "existing";
  return guest && existing ? (
    <ExistingAccount open={openExistingAccount} save={continueWithGoogle} />
  ) : (
    <GoogleAccount guest={guest} action={continueWithGoogle} />
  );
}

function Account({ account }: { account: PracticeHistory["account"] }) {
  if (account === "saved")
    return (
      <p role="status" className="text-world-muted">
        Your practice is saved to your account.
      </p>
    );
  return (
    <Suspense fallback={null}>
      <AccountCard guest={account === "guest"} />
    </Suspense>
  );
}

/** The tab's panel slides out one way and the next slides in from the other (globals.css, `.tab-next`). */
const slide = { "tab-next": "tab-next", "tab-back": "tab-back", default: "none" };
const comingIds = comingCast.map(({ id }) => id);

/**
 * Your practice, one tab per friend: the page wears the open friend's world, the friend stands beside their reports,
 * and switching tabs fades the wall to the next friend's colour while the reports slide over.
 */
export function PracticeView({ first, notice }: { first: CastId; notice: ReactNode }) {
  // The tab, the wall and the friend follow a tap at once (quick arrow keys keep counting from the newest tab); the
  // reports follow in a transition, which is what slides them.
  const [friend, setFriend] = useState(first);
  const [shown, setShown] = useState(first);
  const { shelves, reload, more } = usePractice();
  const { plan } = usePlan();
  const shelf = takesCalls(friend) ? shelves[friend] : undefined;
  const shownShelf = takesCalls(shown) ? shelves[shown] : undefined;
  const account = accountOf(shelves);
  const locked = plan === "plus" ? comingIds : lockedIds;
  const open = (next: CastId) => {
    if (next === friend) return;
    // The address keeps the tab, for a reload or a link back, without a trip to the server.
    window.history.replaceState(null, "", `/practice?with=${next}`);
    setFriend(next);
    startTransition(() => {
      addTransitionType(turnBetween(friend, next));
      setShown(next);
    });
  };
  return (
    <div
      data-world={friend}
      className="relative flex min-h-dvh flex-col bg-world-wall text-world-ink transition-colors duration-slow"
    >
      <JellyStage beat={practiceBeat(friend, moodOf(shelf))} locked={locked} scrollsWithPage />
      <HomePill />
      <main className="pointer-events-none relative z-10 flex-1 px-6 pt-64 pb-16 md:px-16 md:pt-16">
        <div className="pointer-events-auto flex max-w-xl flex-col gap-8">
          <header className="flex flex-col gap-3">
            <h1 className="font-display text-4xl font-semibold md:text-5xl">Your practice</h1>
          </header>
          {notice}
          {account && <Account account={account} />}
          <ReportTabBar open={friend} locked={locked} onOpen={open} />
          <div role="tabpanel" id={reportPanelId} aria-labelledby={reportTabId(shown)}>
            <ViewTransition key={shown} enter={slide} exit={slide} default="none">
              <ReportPanel
                friend={shown}
                shelf={shownShelf}
                plan={plan}
                onMore={() => {
                  if (takesCalls(shown)) void more(shown);
                }}
                onReload={reload}
              />
            </ViewTransition>
          </div>
        </div>
      </main>
    </div>
  );
}
