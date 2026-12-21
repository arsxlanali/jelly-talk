import type { ReactNode } from "react";

/**
 * Outline icons for buttons: 24 px, 1.5 px stroke, round joins (DESIGN.md §4). Decorative: the button names them.
 * They never shrink, so a long word squeezes its own space, not the icon.
 */
function Icon({ children, className = "size-6" }: { children: ReactNode; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={`${className} shrink-0`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const SoundIcon = () => (
  <Icon>
    <path d="M4 9.5h3l5-4v13l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
  </Icon>
);

export const SoundOffIcon = () => (
  <Icon>
    <path d="M4 9.5h3l5-4v13l-5-4H4zM16 9.5l5 5M21 9.5l-5 5" />
  </Icon>
);

export const MicIcon = () => (
  <Icon>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </Icon>
);

export const MicOffIcon = () => (
  <Icon>
    <path d="M15 9.3V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 5 2.2M5 11a7 7 0 0 0 11.5 5.4M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18" />
  </Icon>
);

export const HangUpIcon = () => (
  <Icon>
    <path d="M3.5 14.5c4.7-4.2 12.3-4.2 17 0l-1.8 2.6a1 1 0 0 1-1.3.3l-2.5-1.3a1 1 0 0 1-.5-1v-1.6a11 11 0 0 0-4.8 0v1.6a1 1 0 0 1-.5 1l-2.5 1.3a1 1 0 0 1-1.3-.3z" />
  </Icon>
);

export const CaptionsIcon = () => (
  <Icon>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M10 10.5a2 2 0 1 0 0 3M16 10.5a2 2 0 1 0 0 3" />
  </Icon>
);

/** A tick: an answer that was right. Paired with `CloseIcon` for wrong, so colour is never the only sign. */
export const CheckIcon = () => (
  <Icon>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);

export const CloseIcon = () => (
  <Icon>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);

export const BackIcon = () => (
  <Icon>
    <path d="M15 5l-7 7 7 7" />
  </Icon>
);

/** A person inside a reload arrow: the account didn't load, ask again. */
export const AccountRetryIcon = () => (
  <Icon>
    <path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1M20.5 3v4h-4" />
    <circle cx="12" cy="10" r="2.25" />
    <path d="M8 16.2a4.2 4.2 0 0 1 8 0" />
  </Icon>
);

export const ChevronIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M9 5l7 7-7 7" />
  </Icon>
);

/** This friend, or this report, comes with Plus. Smaller beside a label than on its own. */
export const LockIcon = ({ className = "size-5" }: { className?: string }) => (
  <Icon className={className}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Icon>
);
