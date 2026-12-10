import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { profile } from "@/profile";
import { resolvedTheme } from "@/theme";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: `${profile.displayName} — Decision Services`,
  description: profile.tagline,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const theme = resolvedTheme();
  // Your palette and fonts become CSS variables here; globals.css maps them
  // into Tailwind utilities. One theme file, zero CSS edits.
  const themeVars = {
    "--paper": theme.paper,
    "--surface": theme.surface,
    "--ink": theme.ink,
    "--muted": theme.muted,
    "--line": theme.line,
    "--accent": theme.accent,
    "--accent-ink": theme.accentInk,
    "--highlight": theme.highlight,
    "--heading-font": theme.headingFont,
    "--body-font": theme.bodyFont,
  } as CSSProperties;

  return (
    <html lang="en" className={fontVariables} style={themeVars}>
      <body className="flex min-h-screen flex-col">
        <header className="border-b-4 border-highlight bg-accent text-accent-ink">
          <div className="mx-auto flex max-w-3xl flex-col gap-2 px-6 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6 sm:py-5">
            <Link href="/" className="font-heading text-xl font-semibold tracking-tight">
              {profile.displayName}
            </Link>
            <nav className="-mx-1 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-accent-ink/80 sm:mx-0 sm:gap-x-5">
              <Link href="/" className="px-1 py-1 transition hover:text-highlight sm:px-0">
                Home
              </Link>
              <Link href="/about" className="px-1 py-1 transition hover:text-highlight sm:px-0">
                About
              </Link>
              <Link href="/reasoning" className="px-1 py-1 transition hover:text-highlight sm:px-0">
                Reasoning
              </Link>
              <Link href="/simulator" className="px-1 py-1 transition hover:text-highlight sm:px-0">
                Simulator
              </Link>
              <Link href="/causality" className="px-1 py-1 transition hover:text-highlight sm:px-0">
                Causality
              </Link>
              <Link href="/capstone" className="px-1 py-1 transition hover:text-highlight sm:px-0">
                Capstone
              </Link>
            </nav>
          </div>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="border-t-4 border-highlight bg-accent text-accent-ink/80">
          <div className="mx-auto max-w-3xl px-6 py-6 text-sm">
            <p>
              {profile.displayName} · a portfolio of decision services ·{" "}
              <span className="text-highlight">Good Decisions at Any Scale</span>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
