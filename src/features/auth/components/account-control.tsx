"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { buttonClass } from "@/components/ui/button";
import type { AccountState } from "../schema";
import { useAccount } from "./account-provider";

const initial: AccountState = { status: "idle", message: "" };

/** A native disclosure: Tab reaches its actions, Escape/outside click close it without a menu keyboard trap. */
function AccountDetails({ name }: { name: string }) {
  const { logout } = useAccount();
  const [state, submit, pending] = useActionState(logout, initial);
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
    <details ref={details} className="relative">
      <summary
        aria-label={`Account for ${name}`}
        className={`account-summary list-none ${buttonClass({ kind: "soft", size: "icon" })}`}
      >
        <span aria-hidden="true">{Array.from(name)[0]?.toLocaleUpperCase()}</span>
      </summary>
      <div className="jelly-surface absolute top-full right-0 mt-3 flex w-64 flex-col gap-3 p-5 text-world-ink shadow-overlay jelly-card jelly-panel">
        <p className="text-sm text-world-muted">
          Signed in as <span className="block truncate font-semibold text-world-ink">{name}</span>
        </p>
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
      <span className="flex items-center gap-1 sm:pl-3">
        <span
          id="account-unavailable"
          className="sr-only text-sm whitespace-nowrap text-world-muted sm:not-sr-only"
        >
          Account didn’t load.
        </span>
        <button
          type="button"
          className={buttonClass({ kind: "quiet", size: "sm" })}
          onClick={reload}
          aria-describedby="account-unavailable"
        >
          Try again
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
      <AccountDetails name={status.account.name} />
    </div>
  );
}
