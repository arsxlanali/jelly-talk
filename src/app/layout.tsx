import type { Metadata, Viewport } from "next";
import { Nunito, Titan_One } from "next/font/google";
import "./globals.css";

// Titan One has a single weight; Nunito is variable. Exposed as CSS variables for the font tokens in globals.css.
const titanOne = Titan_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-titan-one",
  display: "swap",
});
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  title: "Talk with Pip: speaking practice that feels like a chat",
  description:
    "Practise speaking English out loud with Pip. Talk for 3 minutes, then see 3 things to fix in your own sentences.",
};

export const viewport: Viewport = {
  themeColor: "#ffede3",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full ${titanOne.variable} ${nunito.variable}`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
