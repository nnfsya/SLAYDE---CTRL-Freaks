import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-blush bg-pastel">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-baby font-display text-lg font-bold text-ink">
              S
            </span>
            <span className="font-display text-xl font-bold">SLAYDE AI</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink/70">
            Personal colour analysis and foundation shade matching, powered by
            AI. Built with love by team Ctrl Freaks.
          </p>
        </div>

        <div>
          <h4 className="font-display text-lg font-semibold">Explore</h4>
          <ul className="mt-4 space-y-2 text-sm text-ink/70">
            <li><Link href="/colour-analysis" className="hover:text-rose">Colour Analysis</Link></li>
            <li><Link href="/shade-matcher" className="hover:text-rose">Shade Matcher</Link></li>
            <li><Link href="/foundation-brands" className="hover:text-rose">Foundation Brands</Link></li>
            <li><Link href="/my-beauty-profile" className="hover:text-rose">My Beauty Profile</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display text-lg font-semibold">Team</h4>
          <ul className="mt-4 space-y-2 text-sm text-ink/70">
            <li><Link href="/about" className="hover:text-rose">About Ctrl Freaks</Link></li>
            <li><Link href="/about" className="hover:text-rose">Our Story</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-blush py-5 text-center text-xs text-ink/60">
        © {new Date().getFullYear()} SLAYDE AI · Created by Ctrl Freaks · Hackathon Project
      </div>
    </footer>
  );
}
