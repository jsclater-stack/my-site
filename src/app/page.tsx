import Link from "next/link";
import { profile } from "@/profile";
import { Guestbook } from "@/components/Guestbook";

/**
 * Your home page. It's already personalized: everything here reads from
 * src/profile.ts. The "portfolio of decision services" section below is the
 * scaffold the course expects: each lane's challenge fills in one slot.
 */

const SERVICES = [
  {
    title: "Reasoning & Uncertainty",
    href: "/reasoning",
    blurb: "Checks whether an argument holds, updates the odds on new evidence, and values a simple bet.",
  },
  {
    title: "Decision Simulator",
    href: "/simulator",
    blurb: "How much to invest each year in a risky coin-flip game.",
  },
  {
    title: "Causality Audit",
    href: "/causality",
    blurb: "Tells whether a pattern in data is real, and when to split the data to find out.",
  },
  {
    title: "Capstone: Decision Service",
    href: "/capstone",
    blurb: "A one-page report telling a bakery owner how many loaves to bake.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <div className="grid items-center gap-8 sm:grid-cols-[1fr_15rem]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">
            {profile.tagline}
          </p>
          <h1 className="mt-3 text-5xl font-bold">{profile.displayName}</h1>
          <p className="mt-5 max-w-prose text-lg text-muted">{profile.bio}</p>
        </div>
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/tennis.jpg"
            alt="James on court for Delaware Men's Tennis, holding a racket and two balls"
            width={861}
            height={955}
            className="w-full rounded-2xl object-cover shadow-[10px_10px_0_0_var(--highlight)]"
          />
        </figure>
      </div>

      {/* ── Decision tools ───────────────────────────────────────────── */}
      <section className="mt-14">
        <h2 className="text-2xl font-bold">Decision Tools</h2>
        <p className="mt-2 max-w-prose text-muted">A portfolio of automated decision makers.</p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {SERVICES.map((s) => (
            <li key={s.href}>
              <Link
                href={s.href}
                className="group block h-full rounded-xl border border-line border-t-4 border-t-accent bg-surface p-5 transition hover:border-t-highlight hover:shadow-sm"
              >
                <h3 className="font-bold transition group-hover:text-accent">{s.title}</h3>
                <p className="mt-1.5 text-sm text-muted">{s.blurb}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Guestbook: the live database round-trip ──────────────────── */}
      <section className="mt-14">
        <h2 className="text-2xl font-bold">Guestbook</h2>
        <p className="mt-2 max-w-prose text-muted">
          Signed entries live in my own database: proof this site does a real round-trip.
        </p>
        <Guestbook />
      </section>
    </main>
  );
}
