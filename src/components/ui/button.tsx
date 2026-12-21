import type { ButtonHTMLAttributes } from "react";

/** What a button is for. The looks themselves live in `button.css`. */
export type ButtonKind = "jelly" | "pale" | "quiet" | "soft" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-lg" | "icon-xl";
export type ButtonLook = { kind?: ButtonKind; size?: ButtonSize };

// Whole class names, written out, so Tailwind finds them when it scans the source.
const kinds: Record<ButtonKind, string> = {
  jelly: "jelly-surface jelly",
  // `button-answer` only shows once a `data-answer` is set: right or wrong, in green or red.
  pale: "jelly-surface jelly jelly-card button-answer",
  quiet: "button-quiet squish",
  soft: "button-soft squish",
  danger: "button-danger squish",
};
const sizes: Record<ButtonSize, string> = {
  sm: "button-sm",
  md: "button-md",
  lg: "button-lg",
  icon: "button-icon",
  "icon-lg": "button-icon-lg",
  "icon-xl": "button-icon-xl",
};

/** The classes for a button, or a link that looks like one (`<Link className={buttonClass(…)}>`). */
export function buttonClass({ kind = "jelly", size = "md" }: ButtonLook = {}): string {
  return `button ${sizes[size]} ${kinds[kind]}`;
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & ButtonLook;

/** A button. Extra classes are for placement only (margins, visibility); never restyle one here. */
export function Button({ kind, size, className = "", type = "button", ...props }: Props) {
  return <button type={type} className={`${buttonClass({ kind, size })} ${className}`} {...props} />;
}
