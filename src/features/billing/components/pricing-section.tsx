import type { ReactNode } from "react";

type Props = {
  id: string;
  title: string;
  /** A sentence or two under the title, when what follows needs it. */
  lead?: string;
  children: ReactNode;
};

/** A part of the pricing page under the first screen: its heading, and on wide screens what it is about beside it. */
export function PricingSection({ id, title, lead, children }: Props) {
  return (
    <section aria-labelledby={id} className="grid gap-6 lg:grid-cols-3 lg:gap-12">
      <div className="flex flex-col gap-4">
        <h2 id={id} className="font-display text-4xl leading-none font-semibold text-balance">
          {title}
        </h2>
        {lead && <p className="max-w-xl text-lg text-pretty">{lead}</p>}
      </div>
      <div className="lg:col-span-2">{children}</div>
    </section>
  );
}
