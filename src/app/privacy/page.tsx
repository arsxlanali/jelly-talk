import type { Metadata } from "next";
import type { ReactNode } from "react";
import { HomePill } from "@/components/ui/home-pill";
import { ConsentSwitch } from "@/features/consent/components/consent-switch";
import { contactEnv } from "@/lib/env";

export const metadata: Metadata = {
  title: "Privacy · Jelly Talk",
  description: "What Jelly Talk stores when you practise, who handles it, and how to have it deleted.",
};

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** Who else touches the data, and for what. Keep in step with the services in docs/architecture.md. */
const helpers = [
  ["Google", "runs the calls, writes the fixes (Gemini) and signs you in if you choose to."],
  ["Supabase", "keeps the database: accounts, calls and minutes used."],
  ["Stripe", "takes payments."],
  ["Vercel", "runs this website."],
  ["PostHog", "counts visits in the US, only if you allow it."],
] as const;

/** How to have data deleted. Nothing without an address: a promise nobody can use is worse than none. */
function Deleting() {
  const { CONTACT_EMAIL: email } = contactEnv();
  if (!email) return null;
  return (
    <Part title="Deleting your data">
      <p>
        Write to{" "}
        <a href={`mailto:${email}`} className="font-semibold break-words underline underline-offset-4">
          {email}
        </a>{" "}
        from the Google address you signed in with, to see what we hold or have it deleted. A guest account
        has no name on it, so sign in with Google first, in the same browser: your calls move to that account,
        and then we can find them.
      </p>
    </Part>
  );
}

/** What we store and why, in the words of the rest of the app. It describes the code: change them together. */
export default function PrivacyPage() {
  return (
    <div data-world="pip" className="min-h-dvh bg-world-wall text-world-ink">
      <HomePill />
      <main className="mx-auto flex max-w-2xl flex-col gap-10 px-6 py-12 text-lg text-pretty md:py-16">
        <header className="flex flex-col gap-3">
          <h1 className="font-display text-4xl font-semibold md:text-5xl">What we keep, and why</h1>
          <p className="text-world-muted">Last changed on 21 December 2026.</p>
        </header>

        <Part title="When you talk">
          <p>
            Your voice goes from your browser to Google’s Gemini, which answers as Pip, Sterling or Miso. We
            don’t record it. We keep the words of the call as text, and Gemini reads that text to write your
            fixes. Both stay with your practice.
          </p>
          <p>
            For an interview with Sterling we also keep the role, your level and a short summary of the job
            ad. Gemini gets the full ad once to write that summary. We don’t keep it; your browser does, for
            next time.
          </p>
          <p>
            For a scene with Miso we also keep which scene you picked. The booking and the name on its card
            are made up, so you never need to say your own.
          </p>
        </Part>

        <Part title="Your account">
          <p>
            Your first call opens a guest account: a random number, no name, no email. If you sign in with
            Google, we also keep your name, email address and the link to your photo.
          </p>
          <p>
            We count the minutes you use, and the calls from each internet address, so free calls can stay
            free. The address itself is never stored, only a scrambled code that changes every day.
          </p>
          <p>
            If you get Plus, Stripe handles your card and we never see its number. We keep Stripe’s reference
            for you, your plan and when it ends.
          </p>
        </Part>

        <Part title="Measuring your visits">
          <p>
            If you allow it, we count steps like “started a call” under a random id, with the site you came
            from, your browser and device, and roughly where you are (from your internet address). Never your
            words, name or email. If you say no, nothing is counted, and any id we made is deleted from this
            browser.
          </p>
          <ConsentSwitch />
        </Part>

        <Part title="In your browser">
          <p>
            A login cookie keeps you signed in, as a guest too. Your last interview setup is saved so you can
            practise it again, and so is your answer about measuring.
          </p>
        </Part>

        <Part title="Who helps us">
          <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-world-muted">
            {helpers.map(([name, job]) => (
              <li key={name}>
                <strong className="font-semibold">{name}</strong> {job}
              </li>
            ))}
          </ul>
        </Part>

        <Deleting />
      </main>
    </div>
  );
}
