"use client";

import { useActionState } from "react";
import { buttonClass } from "@/components/ui/button";
import { usePlan } from "@/features/billing/hooks/use-plan";
import type { AccountState } from "../schema";

type Action = (previous: AccountState) => Promise<AccountState>;
const initial: AccountState = { status: "idle", message: "" };

type ButtonProps = { action: Action; label: string; waiting?: boolean };

function GoogleButton({ action, label, waiting = false }: ButtonProps) {
  const [state, submit, pending] = useActionState(action, initial);
  return (
    <form action={submit} className="flex flex-col items-start gap-3">
      {/* Its own world: the card around it turns every button pale, and this is the main action. */}
      <button data-world="pip" className={buttonClass()} disabled={pending || waiting}>
        {pending ? "Opening Google…" : label}
      </button>
      {state.message && (
        <p role="alert" className="text-sm text-world-muted">
          {state.message}
        </p>
      )}
    </form>
  );
}

/**
 * A guest picked a Google account that already has its own practice. Opening it leaves this guest behind, so the card
 * says what stays before they do. With Plus it isn't offered: Plus belongs to the guest and would be lost. One button
 * either way, because Google's own picker already lets them choose another account.
 */
export function ExistingAccount({ open, save }: { open: Action; save: Action }) {
  const { plan } = usePlan();
  return (
    <section
      aria-labelledby="account-title"
      className="jelly-surface flex flex-col gap-4 p-6 jelly-card jelly-panel"
    >
      <h2 id="account-title" className="font-display text-2xl font-semibold">
        You already have an account
      </h2>
      {plan === "plus" ? (
        <>
          <p>
            That Google account has its own practice, but your Plus belongs to the practice in this browser.
            To save this one, use a Google account that’s new to Jelly Talk.
          </p>
          <GoogleButton action={save} label="Continue with Google" />
        </>
      ) : (
        <>
          <p>That Google account already has its own practice. Open it to pick up where you left off.</p>
          <p className="text-world-muted">
            The calls you made here as a guest won’t move with you, and you won’t be able to open them again.
          </p>
          <GoogleButton action={open} label="Open my account" waiting={plan === "loading"} />
        </>
      )}
    </section>
  );
}
