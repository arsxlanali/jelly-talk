"use client";

import { useRef, type KeyboardEvent } from "react";
import { choiceChipClass } from "@/components/ui/choice-chip";
import { LockIcon } from "@/components/ui/icons";
import { cast, castIds, type CastId } from "@/features/characters/cast";

export const reportPanelId = "report-panel";
export const reportTabId = (id: CastId) => `report-tab-${id}`;

/** The tab the arrow keys, Home and End lead to from `at` (the WAI-ARIA tabs pattern: arrows wrap around). */
function tabFor(key: string, at: number): CastId | undefined {
  const last = castIds.length - 1;
  const index: Record<string, number> = {
    ArrowRight: at === last ? 0 : at + 1,
    ArrowLeft: at === 0 ? last : at - 1,
    Home: 0,
    End: last,
  };
  const to = index[key];
  return to === undefined ? undefined : castIds[to];
}

type Props = {
  open: CastId;
  /** Friends this visitor can't use: their tab shows a padlock (it still opens, to say what Plus gives). */
  locked: readonly CastId[];
  onOpen: (id: CastId) => void;
};

/** One tab per friend, in the cast's order, each with its colour; the open one fills with the page's ink. */
export function ReportTabBar({ open, locked, onOpen }: Props) {
  const tabs = useRef<Partial<Record<CastId, HTMLButtonElement | null>>>({});
  const onKeyDown = (event: KeyboardEvent) => {
    const next = tabFor(event.key, castIds.indexOf(open));
    if (!next) return;
    event.preventDefault();
    onOpen(next);
    tabs.current[next]?.focus();
  };
  return (
    // Four equal tabs in one row, even on a phone: there the dot and padlock sit over the name.
    <div
      role="tablist"
      aria-label="Reports by friend"
      className="grid grid-cols-4 gap-2"
      onKeyDown={onKeyDown}
    >
      {castIds.map((id) => (
        <button
          key={id}
          ref={(tab) => {
            tabs.current[id] = tab;
          }}
          type="button"
          role="tab"
          id={reportTabId(id)}
          aria-selected={id === open}
          aria-controls={reportPanelId}
          tabIndex={id === open ? 0 : -1}
          data-chosen={id === open || undefined}
          className={`${choiceChipClass} justify-center`}
          onClick={() => onOpen(id)}
        >
          <span className="flex flex-col items-center gap-1 md:flex-row md:gap-2">
            <span className="flex items-center gap-1">
              <span data-world={id} aria-hidden="true" className="size-3 rounded-full bg-world-fill" />
              {locked.includes(id) && <LockIcon className="size-3.5" />}
            </span>
            <span className="text-xs md:text-sm">{cast[id].name}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
