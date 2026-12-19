// Placeholder until the landing slice (docs/implementation-plan.md §4). Uses only design tokens.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-160 flex-1 flex-col justify-center gap-4 px-6 py-24">
      <span aria-hidden className="size-16 rounded-full bg-pip" />
      <h1 className="font-display text-3xl font-semibold">Pip is warming up.</h1>
      <p className="text-ink-muted">
        Soon you&rsquo;ll be able to practise speaking English out loud, right here.
      </p>
    </main>
  );
}
