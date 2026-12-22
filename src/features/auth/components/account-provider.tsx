"use client";

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { forgetSavedInterview } from "@/features/voice/saved-interview";
import { accountSchema, type Account, type AccountState } from "../schema";

type Status = { kind: "loading" } | { kind: "error" } | { kind: "ready"; account: Account };
type Action = (previous: AccountState) => Promise<AccountState>;
type Context = { status: Status; reload: () => void; login: Action; logout: Action };

/** A short drop in the network usually passes by then, so the header only says something failed when it really did. */
const RETRY_AFTER_MS = 2000;

async function readAccount(signal: AbortSignal): Promise<Account> {
  const response = await fetch("/api/account", { cache: "no-store", signal });
  if (!response.ok) throw new Error("unavailable");
  return accountSchema.parse(await response.json());
}

/** Reads the account, and once more after a pause if that fails. */
async function readAccountPatiently(signal: AbortSignal): Promise<Account> {
  try {
    return await readAccount(signal);
  } catch (error) {
    if (signal.aborted) throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
    return readAccount(signal);
  }
}

const AccountContext = createContext<Context | null>(null);

export function AccountProvider({ children, login }: { children: ReactNode; login: Action }) {
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [version, setVersion] = useState(0);
  const activeRequest = useRef<AbortController | null>(null);
  const router = useRouter();
  const reload = useCallback(() => {
    activeRequest.current?.abort();
    setStatus({ kind: "loading" });
    setVersion((n) => n + 1);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    activeRequest.current = controller;
    const read = async () => {
      try {
        const account = await readAccountPatiently(controller.signal);
        if (!controller.signal.aborted) setStatus({ kind: "ready", account });
      } catch {
        if (!controller.signal.aborted) setStatus({ kind: "error" });
      }
    };
    void read();
    return () => controller.abort();
  }, [version]);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") reload();
    };
    window.addEventListener("focus", reload);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", reload);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload]);
  const signOut: Action = async () => {
    let result: AccountState;
    try {
      const response = await fetch("/api/account/signout", { method: "POST" });
      if (!response.ok) throw new Error("unavailable");
      result = { status: "signed_out", message: "You’re signed out." };
    } catch {
      return { status: "error", message: "Couldn’t sign out. Please try again." };
    }
    if (result.status === "signed_out") {
      activeRequest.current?.abort();
      forgetSavedInterview();
      setStatus({ kind: "ready", account: { status: "guest" } });
      router.replace("/");
      router.refresh();
    }
    return result;
  };
  return (
    <AccountContext value={{ status, reload, login, logout: signOut }}>
      <Suspense fallback={null}>
        <AccountRouteObserver reload={reload} />
      </Suspense>
      {children}
    </AccountContext>
  );
}

export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error("Account controls require AccountProvider");
  return value;
}

/** Only this invisible observer needs runtime URL data; the page shell remains prerenderable. */
function AccountRouteObserver({ reload }: { reload: () => void }) {
  const pathname = usePathname();
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    reload();
  }, [pathname, reload]);
  return null;
}
