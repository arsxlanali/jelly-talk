import { notFound } from "next/navigation";
import { Suspense } from "react";
import { characterIdSchema } from "@/features/characters/cast";
import { TalkStage } from "./talk-stage";

// Cache Components needs at least one known param; any other value is resolved at request time and 404s below.
export function generateStaticParams() {
  return characterIdSchema.options.map((character) => ({ character }));
}

/** Same shape as the call screen, so nothing jumps when it arrives (only seen for names not known at build time). */
function TalkSkeleton() {
  return (
    <div aria-hidden className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6">
      <div className="size-72 rounded-full bg-world-soft motion-safe:animate-pulse sm:size-80 lg:size-96" />
      <div className="h-14 w-56 rounded-full bg-world-soft" />
    </div>
  );
}

async function Talk({ params }: Pick<PageProps<"/talk/[character]">, "params">) {
  const parsed = characterIdSchema.safeParse((await params).character);
  if (!parsed.success) notFound();
  return <TalkStage character={parsed.data} />;
}

// params are read inside Suspense so the shell can prerender (node_modules/next/dist/docs/messages/blocking-route.md).
export default function TalkPage({ params }: PageProps<"/talk/[character]">) {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<TalkSkeleton />}>
        <Talk params={params} />
      </Suspense>
    </main>
  );
}
