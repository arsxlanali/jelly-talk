"use client";

import Image from "next/image";
import { useState } from "react";

const sizes = {
  sm: { px: 36, box: "size-9 text-base" },
  lg: { px: 56, box: "size-14 text-2xl" },
} as const;

/**
 * The learner's Google photo in a jelly rim, or their initial on the world's soft tint when there is no photo or it
 * fails to load (a revoked or expired Google URL must never leave a broken image in the header).
 */
export function AccountAvatar({ name, url, size }: { name: string; url?: string; size: keyof typeof sizes }) {
  const [failed, setFailed] = useState(false);
  const { px, box } = sizes[size];
  const frame = `${box} shrink-0 rounded-full border-2 border-world-rim`;
  if (url && !failed)
    return (
      <Image
        src={url}
        alt=""
        width={px}
        height={px}
        className={`${frame} object-cover`}
        onError={() => setFailed(true)}
      />
    );
  return (
    <span
      aria-hidden="true"
      data-testid="avatar-initial"
      className={`${frame} grid place-items-center bg-world-soft font-display font-semibold text-world-ink`}
    >
      {Array.from(name)[0]?.toLocaleUpperCase()}
    </span>
  );
}
