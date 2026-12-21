import { useEffect } from "react";
import type { CastId } from "@/features/characters/cast";
import bloop from "../icons/bloop.png";
import miso from "../icons/miso.png";
import pip from "../icons/pip.png";
import sterling from "../icons/sterling.png";

/** Drawn from each friend's look by scripts/draw-icons.mjs. */
const icons = { pip, sterling, bloop, miso } satisfies Record<CastId, unknown>;

function showIcon(id: CastId) {
  let link = document.head.querySelector<HTMLLinkElement>("link[rel=icon]");
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/png";
    document.head.append(link);
  }
  link.href = icons[id].src;
}

/**
 * Makes the browser tab's icon this friend, and Pip again once the stage is gone. By hand, not a rendered `<link>`: on a
 * page that streams in (/plus, a result) React leaves that link in the body, where a browser need not look for icons.
 * It is the only icon link, since with two each browser picks its own favourite; before it, or without scripts, the
 * tab gets public/favicon.ico, which is Pip.
 */
export function useTabIcon(id: CastId) {
  useEffect(() => showIcon(id), [id]);
  useEffect(() => () => showIcon("pip"), []);
}
