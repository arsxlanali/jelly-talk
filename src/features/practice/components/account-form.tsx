"use client";

import { useActionState } from "react";
import { buttonClass } from "@/components/ui/button";
import type { AccountState } from "../schema";

type Props = { guest: boolean; action: (previous: AccountState) => Promise<AccountState> };
const initial: AccountState = { status: "idle", message: "" };

export function GoogleAccount({ guest, action }: Props) {
  const [state, submit, pending] = useActionState(action, initial);
  return (
    <section
      aria-labelledby="account-title"
      className="jelly-surface flex flex-col gap-4 p-6 jelly-card jelly-panel"
    >
      <h2 id="account-title" className="font-display text-2xl font-semibold">
        {guest ? "Keep your practice with you" : "Pick up where you left off"}
      </h2>
      <p className="text-world-muted">
        {guest
          ? "Continue with Google to save these calls and return on another device."
          : "Sign in with Google to open your saved calls and phrases."}
      </p>
      <form action={submit} className="flex flex-col items-start gap-3">
        <button className={buttonClass()} disabled={pending}>
          {pending ? "Opening Google…" : "Continue with Google"}
        </button>
        <p role={state.status === "error" ? "alert" : "status"} className="text-sm text-world-muted">
          {state.message}
        </p>
      </form>
      {guest && (
        <p className="text-sm text-world-muted">
          You can keep practising as a guest. Until you connect an account, these calls stay in this browser.
        </p>
      )}
    </section>
  );
}

export function SignOut({ action }: { action: Props["action"] }) {
  const [state, submit, pending] = useActionState(action, initial);
  return (
    <form action={submit} className="flex flex-col items-start gap-2">
      <button className={buttonClass({ kind: "quiet" })} disabled={pending}>
        {pending ? "Signing out…" : "Sign out"}
      </button>
      <p role="status" className="text-sm text-world-muted">
        {state.message}
      </p>
    </form>
  );
}
