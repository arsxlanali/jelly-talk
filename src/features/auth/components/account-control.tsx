"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { AccountRetryIcon } from "@/components/ui/icons";
import { usePlan } from "@/features/billing/hooks/use-plan";
import type { AccountState } from "../schema";
import { AccountAvatar } from "./account-avatar";
import { useAccount } from "./account-provider";

const initial: AccountState = { status: "idle", message: "" };

/** The plan, asked for only once the panel opens, so the header itself never waits on billing. */
function PlanLine() {
  const { plan } = usePlan();
  if (plan === "loading")
    return (
      <p role="status" className="text-sm text-world-muted">
        Checking your plan…
      </p>
    );
  return (
    <div className="flex items-center justify-between gap-3 rounded-sm bg-world-soft px-3 py-2">
      <p className="text-sm">
        <span className="block text-world-muted">Your plan</span>
        <span className="font-semibold">{plan === "plus" ? "Plus" : "Free"}</span>
      </p>
      <Link href="/plus" className="text-sm font-semibold underline underline-offset-4">
        {plan === "plus" ? "Manage" : "Get Plus"}
      </Link>
    </div>
  );
}

/** A native disclosure: Tab reaches its actions, Escape/outside click close it without a menu keyboard trap. */
function AccountDetails({ name, avatarUrl }: { name: string; avatarUrl?: string }) {
  const { logout } = useAccount();
  const [state, submit, pending] = useActionState(logout, initial);
  const [open, setOpen] = useState(false);
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !details.current?.contains(event.target) && details.current)
        details.current.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !details.current?.open) return;
      details.current.open = false;
      details.current.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return (
    <details ref={details} className="relative" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary
        aria-label={`Account for ${name}`}
        className={`account-summary list-none ${buttonClass({ kind: "soft", size: "icon" })}`}
      >
        <AccountAvatar name={name} url={avatarUrl} size="sm" />
      </summary>
      <div className="jelly-surface absolute top-full right-0 mt-3 flex w-72 flex-col gap-4 p-5 text-world-ink shadow-overlay jelly-card jelly-panel">
        <div className="flex items-center gap-3">
          <AccountAvatar name={name} url={avatarUrl} size="lg" />
          <p className="min-w-0">
            <span className="block truncate font-display text-xl font-semibold">{name}</span>
            <span className="block text-sm text-world-muted">Signed in with Google</span>
          </p>
        </div>
        {open && <PlanLine />}
        <Link
          href="/practice"
          className={buttonClass({ kind: "soft", size: "sm" })}
          onClick={() => {
            if (details.current) details.current.open = false;
          }}
        >
          Your practice
        </Link>
        <form action={submit} className="flex flex-col gap-2">
          <button className={buttonClass({ kind: "quiet", size: "sm" })} disabled={pending}>
            {pending ? "Signing out…" : "Sign out"}
          </button>
          {state.message && (
            <p role={state.status === "error" ? "alert" : "status"} className="text-sm text-world-muted">
              {state.message}
            </p>
          )}
        </form>
      </div>
    </details>
  );
}

function LoginControl() {
  const { login } = useAccount();
  const [state, submit, pending] = useActionState(login, initial);
  return (
    <form action={submit} className="relative">
      <button className={buttonClass({ kind: "quiet", size: "sm" })} disabled={pending}>
        {pending ? "Opening…" : "Sign in"}
      </button>
      {state.status === "error" && (
        <p
          role="alert"
          className="jelly-surface absolute top-full right-0 mt-3 w-64 p-4 text-sm shadow-overlay jelly-card jelly-panel"
        >
          {state.message}
        </p>
      )}
    </form>
  );
}

export function AccountControl() {
  const { status, reload } = useAccount();
  if (status.kind === "loading")
    return (
      <span
        role="status"
        className="inline-flex min-h-11 w-20 items-center justify-center text-sm text-world-muted"
        aria-label="Checking account"
      >
        …
      </span>
    );
  if (status.kind === "error")
    return (
      <span className="flex items-center gap-1 px-2 sm:pr-0 sm:pl-3">
        <span
          id="account-unavailable"
          className="sr-only text-sm whitespace-nowrap text-world-muted sm:not-sr-only"
        >
          Account didn’t load.
        </span>
        {/* On a phone "Try again" alone doesn't say what failed, and the sentence doesn't fit: a round icon instead. */}
        <button
          type="button"
          className={`${buttonClass({ kind: "quiet", size: "sm" })} max-sm:button-icon max-sm:px-0`}
          onClick={reload}
          aria-describedby="account-unavailable"
        >
          <span className="sm:hidden">
            <AccountRetryIcon />
          </span>
          <span className="sr-only sm:not-sr-only">Try again</span>
        </button>
      </span>
    );
  if (status.account.status === "guest") return <LoginControl />;
  return (
    <div className="flex items-center gap-1">
      <Link
        href="/practice"
        aria-label="Your practice"
        className={buttonClass({ kind: "quiet", size: "sm" })}
      >
        <span className="hidden md:inline">Your practice</span>
        <span className="md:hidden">Practice</span>
      </Link>
      <AccountDetails name={status.account.name} avatarUrl={status.account.avatarUrl} />
    </div>
  );
}
