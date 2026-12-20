import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cast, characterIdSchema } from "@/features/characters/cast";
import { Jelly } from "@/features/jelly/components/jelly";
import { SpikeCall } from "@/features/voice/components/spike-call";

// Cache Components needs at least one known param; any other value is resolved at request time and 404s below.
export function generateStaticParams() {
  return characterIdSchema.options.map((character) => ({ character }));
}

/** Same shape as the page, so nothing jumps when it arrives (only seen for names not known at build time). */
function TalkSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <div className="size-72 self-center rounded-full bg-world-soft motion-safe:animate-pulse" />
      <div className="h-9 w-56 rounded-md bg-world-soft" />
      <div className="h-6 w-full rounded-md bg-world-soft" />
    </div>
  );
}

async function Talk({ params }: Pick<PageProps<"/talk/[character]">, "params">) {
  const parsed = characterIdSchema.safeParse((await params).character);
  if (!parsed.success) notFound();
  const { name, mode } = cast[parsed.data];

  return (
    <>
      <Jelly character={parsed.data} className="size-72 self-center" />
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-world-muted">{mode}</p>
        <h1 className="font-display text-3xl">Talk to {name}</h1>
        <p className="text-world-muted">
          Voice test build. Use headphones or a quiet room, and speak when {name} asks.
        </p>
      </header>
      <SpikeCall character={parsed.data} name={name} />
    </>
  );
}

// params are read inside Suspense so the shell can prerender (node_modules/next/dist/docs/messages/blocking-route.md).
export default function TalkPage({ params }: PageProps<"/talk/[character]">) {
  return (
    <main className="mx-auto flex w-full max-w-160 flex-1 flex-col gap-6 px-6 py-16">
      <Suspense fallback={<TalkSkeleton />}>
        <Talk params={params} />
      </Suspense>
    </main>
  );
}
