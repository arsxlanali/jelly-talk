import Link from "next/link";
import { lockedCast, type Character } from "@/features/characters/cast";
import { Jelly } from "@/features/jelly/components/jelly";
import { HeroPip } from "./hero-pip";

const steps = [
  {
    title: "Talk for 3 minutes",
    body: "About your day, out loud. Pip listens, asks, and laughs at your jokes.",
  },
  { title: "See 3 fixes", body: "Taken from your own sentences, each with the better way to say it." },
  { title: "Come back tomorrow", body: "Three minutes a day are free. Plus brings the rest of the cast." },
];

function LockIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** A Plus character in its own world, alive and pokeable, with what it practises and a lock. */
function LockedCharacter({ character }: { character: Character }) {
  return (
    <li
      data-world={character.id}
      className="flex flex-col items-center rounded-md bg-world-tint px-6 pt-4 pb-8 text-center text-world-ink"
    >
      <Jelly character={character.id} className="size-48 lg:size-56" />
      <h3 className="mt-2 font-display text-2xl font-semibold">{character.name}</h3>
      <p className="font-semibold text-world-muted">{character.mode}</p>
      <p className="mt-3 max-w-64 text-pretty">{character.pitch}</p>
      <p className="mt-4 inline-flex items-center gap-1 rounded-sm border-2 border-world-rim px-2 py-1 text-sm font-semibold">
        <LockIcon />
        With Plus
      </p>
    </li>
  );
}

/**
 * The landing: Pip and one button above the fold (DESIGN.md §1, "show, don't explain"), then how a session goes
 * and the rest of the cast, locked but alive.
 */
export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <header className="px-6 pt-6 lg:px-12">
        <p className="font-display text-xl font-semibold">Jelly Talk</p>
      </header>

      <section className="mx-auto grid w-full max-w-6xl items-center gap-8 px-6 pt-8 pb-16 lg:grid-cols-2 lg:px-12 lg:pt-16">
        <div className="flex justify-center lg:order-last">
          <HeroPip />
        </div>
        <div className="flex flex-col items-center gap-6 text-center lg:items-start lg:text-left">
          <h1 className="font-display text-4xl leading-none font-semibold text-balance lg:text-5xl">
            Say it out loud. Pip’s listening.
          </h1>
          <p className="max-w-md text-lg text-pretty text-world-muted">
            3 minutes of real talk, then 3 fixes to your own English. No sign-up.
          </p>
          <Link
            href="/talk/pip"
            className="jelly inline-flex min-h-14 items-center px-8 font-display text-xl font-semibold"
          >
            Talk to Pip
          </Link>
          <p className="text-sm text-world-muted">
            Free, uses your microphone. Go on, give Pip a poke first.
          </p>
        </div>
      </section>

      <section aria-labelledby="how" className="mx-auto w-full max-w-6xl px-6 pb-16 lg:px-12">
        <h2 id="how" className="font-display text-3xl font-semibold">
          How a session goes
        </h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-full bg-world-soft font-display text-lg font-semibold"
              >
                {i + 1}
              </span>
              <div>
                <h3 className="font-semibold">{step.title}</h3>
                <p className="text-pretty text-world-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="cast" className="mx-auto w-full max-w-6xl px-6 pb-24 lg:px-12">
        <h2 id="cast" className="font-display text-3xl font-semibold">
          The rest of the cast
        </h2>
        <p className="mt-2 max-w-xl text-pretty text-world-muted">
          Each one practises something different. Poke them: they’re waiting for you to get Plus.
        </p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-3">
          {lockedCast.map((character) => (
            <LockedCharacter key={character.id} character={character} />
          ))}
        </ul>
      </section>
    </main>
  );
}
