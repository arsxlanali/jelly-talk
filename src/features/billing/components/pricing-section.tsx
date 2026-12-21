import type { ReactNode } from "react";

/** A part of the pricing page under the first screen: its heading, and on wide screens what it is about beside it. */
export function PricingSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-6 lg:grid-cols-3 lg:gap-12">
      <h2 id={id} className="font-display text-4xl leading-none font-semibold text-balance">
        {title}
      </h2>
      <div className="lg:col-span-2">{children}</div>
    </section>
  );
}
