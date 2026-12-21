import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Fredoka } from "next/font/google";
import { cast, castIds } from "@/features/characters/cast";
import { worldCss } from "@/features/characters/palette";
import { AccountProvider } from "@/features/auth/components/account-provider";
import { continueWithGoogle } from "./auth/actions";
import "./globals.css";

// Both variable; Fredoka keeps its width axis so display type can squash with the jelly (DESIGN.md §3).
// Exposed as CSS variables for the font tokens in globals.css.
const fredoka = Fredoka({ subsets: ["latin"], axes: ["wdth"], variable: "--font-fredoka", display: "swap" });
const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  variable: "--font-atkinson",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Talk with Pip: speaking practice that feels like a chat",
  description:
    "Practise speaking English out loud with Pip. Talk for 3 minutes, then see 3 things to fix in your own sentences.",
};

export const viewport: Viewport = {
  themeColor: "#ffede3",
};

/** Every character's world as `[data-world]` rules, generated from their palette (DESIGN.md §2). */
const worlds = worldCss(Object.fromEntries(castIds.map((id) => [id, cast[id].palette])));

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`h-full ${fredoka.variable} ${atkinson.variable}`}
    >
      <head>
        <style>{worlds}</style>
      </head>
      <body className="flex min-h-full flex-col">
        <AccountProvider login={continueWithGoogle}>{children}</AccountProvider>
      </body>
    </html>
  );
}
