import type { ReactNode } from "react";

type Props<Key extends string> = {
  shown: Key;
  versions: Record<Key, ReactNode>;
  className?: string;
};

/**
 * One slot with several versions (a hint or an error, a phrase or its hidden recall): every version sits in the same
 * grid cell and only `shown` is visible, so the slot is always as tall as its tallest version and nothing around it
 * jumps when it changes. Hidden versions are `invisible`, so they are not read out or focused; changes are announced
 * politely.
 */
export function SameHeight<Key extends string>({ shown, versions, className = "" }: Props<Key>) {
  return (
    <div aria-live="polite" className={`grid ${className}`}>
      {Object.entries<ReactNode>(versions).map(([key, version]) => (
        <div key={key} className={`col-start-1 row-start-1 ${key === shown ? "" : "invisible"}`}>
          {version}
        </div>
      ))}
    </div>
  );
}
