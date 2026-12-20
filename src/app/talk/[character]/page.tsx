import { notFound } from "next/navigation";
import { cast, characterIdSchema } from "@/features/characters/cast";
import { SpikeCall } from "@/features/voice/components/spike-call";

// Cache Components needs at least one known param; any other value is resolved at request time and 404s below.
export function generateStaticParams() {
  return characterIdSchema.options.map((character) => ({ character }));
}

export default async function TalkPage({ params }: PageProps<"/talk/[character]">) {
  const parsed = characterIdSchema.safeParse((await params).character);
  if (!parsed.success) notFound();
  const { name, mode } = cast[parsed.data];

  return (
    <main className="mx-auto flex w-full max-w-160 flex-1 flex-col gap-6 px-6 py-16">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-ink-muted">{mode}</p>
        <h1 className="font-display text-3xl font-semibold">Talk to {name}</h1>
        <p className="text-ink-muted">
          Voice test build. Use headphones or a quiet room, and speak when {name} asks.
        </p>
      </header>
      <SpikeCall character={parsed.data} name={name} />
    </main>
  );
}
