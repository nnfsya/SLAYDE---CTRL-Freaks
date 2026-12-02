"use client";

import Link from "next/link";
import { useState } from "react";

const links = [
  { href: "/", label: "Home" },
  { href: "/colour-analysis", label: "Colour Analysis" },
  { href: "/shade-matcher", label: "Shade Matcher" },
  { href: "/foundation-brands", label: "Foundation Brands" },
  { href: "/my-beauty-profile", label: "My Beauty Profile" },
  { href: "/about", label: "About" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-blush bg-white/90 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-baby font-display text-lg font-bold text-ink">
            S
          </span>
          <span className="font-display text-xl font-bold tracking-wide">
            SLAYDE&nbsp;AI
          </span>
        </Link>

        <ul className="hidden items-center gap-7 text-sm font-medium lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="text-ink/80 transition hover:text-rose"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        <Link href="/colour-analysis" className="btn-primary hidden lg:inline-flex !px-6 !py-2">
          Get Started
        </Link>

        <button
          className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 lg:hidden"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
        >
          <span className={`h-0.5 w-6 bg-ink transition ${open ? "translate-y-2 rotate-45" : ""}`} />
          <span className={`h-0.5 w-6 bg-ink transition ${open ? "opacity-0" : ""}`} />
          <span className={`h-0.5 w-6 bg-ink transition ${open ? "-translate-y-2 -rotate-45" : ""}`} />
        </button>
      </nav>

      {open && (
        <ul className="border-t border-blush bg-white px-6 py-4 lg:hidden">
          {links.map((l) => (
            <li key={l.href} className="py-2">
              <Link
                href={l.href}
                className="block text-sm font-medium text-ink/80 hover:text-rose"
                onClick={() => setOpen(false)}
              >
                {l.label}
              </Link>
            </li>
          ))}
          <li className="pt-3">
            <Link href="/colour-analysis" className="btn-primary w-full" onClick={() => setOpen(false)}>
              Get Started
            </Link>
          </li>
        </ul>
      )}
    </header>
  );
}
