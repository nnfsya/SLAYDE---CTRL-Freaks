import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const features = [
  {
    icon: "🎨",
    title: "Personal Colour Analysis",
    text: "Upload a photo and our AI studies your skin undertone, hair and eye colours to reveal the palette that makes you glow.",
  },
  {
    icon: "💄",
    title: "Foundation Shade Matching",
    text: "Get matched to your exact foundation shade across popular brands — no more guessing at the counter.",
  },
  {
    icon: "📋",
    title: "My Beauty Profile",
    text: "Your results saved in one beautiful profile, ready every time you shop for makeup or plan a new look.",
  },
];

const steps = [
  { n: "01", title: "Upload Your Photo", text: "Take a selfie in natural light — no filters." },
  { n: "02", title: "AI Colour Analysis", text: "Our engine reads your undertone and season." },
  { n: "03", title: "Discover Your Palette", text: "See the colours that flatter you most." },
  { n: "04", title: "Match Your Shade", text: "Find your foundation match across brands." },
];

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-b from-pastel via-cream to-cream">
          <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-baby/50 blur-3xl" />
          <div className="pointer-events-none absolute top-64 -left-32 h-80 w-80 rounded-full bg-blush/60 blur-3xl" />

          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 py-20 md:grid-cols-2 md:py-28">
            <div>
              <span className="section-badge">AI Beauty Studio</span>
              <h1 className="mt-6 font-display text-5xl font-bold leading-tight md:text-6xl">
                Slay your look with{" "}
                <span className="text-rose">SLAYDE AI</span>
              </h1>
              <p className="mt-6 max-w-md text-base leading-relaxed text-ink/70">
                Discover your personal colour palette and your perfect
                foundation shade — analysed from a single photo by AI. Beauty
                tech that knows you.
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <Link href="/colour-analysis" className="btn-primary">
                  Start Colour Analysis →
                </Link>
                <Link href="/shade-matcher" className="btn-secondary">
                  Match My Shade
                </Link>
              </div>
              <p className="mt-6 text-xs text-ink/50">
                Created by team <strong>Ctrl Freaks</strong> · Free demo analysis
              </p>
            </div>

            {/* Hero visual */}
            <div className="relative mx-auto hidden h-[420px] w-[420px] md:block">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-baby to-pastel shadow-soft" />
              <div className="absolute left-8 top-10 flex h-28 w-28 rotate-6 items-center justify-center rounded-3xl bg-white shadow-card">
                <span className="text-5xl">🎨</span>
              </div>
              <div className="absolute right-6 top-32 flex h-24 w-24 -rotate-3 items-center justify-center rounded-full bg-blush shadow-card">
                <span className="text-4xl">💄</span>
              </div>
              <div className="absolute bottom-14 left-16 flex h-32 w-32 rotate-3 items-center justify-center rounded-3xl bg-white shadow-card">
                <span className="text-5xl">✨</span>
              </div>
              <div className="absolute bottom-6 right-14 rounded-2xl bg-white px-5 py-3 shadow-card">
                <p className="text-xs text-ink/60">Undertone detected</p>
                <p className="font-display text-lg font-semibold text-rose">Warm · Spring</p>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-6 py-20">
          <div className="text-center">
            <span className="section-badge">What We Do</span>
            <h2 className="mt-4 font-display text-4xl font-bold">
              Beauty intelligence, made personal
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm text-ink/70">
              Two AI-powered tools that take the guesswork out of your makeup
              routine.
            </p>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {features.map((f) => (
              <div
                key={f.title}
                className="rounded-4xl border border-blush bg-white p-8 shadow-card transition hover:-translate-y-1 hover:shadow-soft"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-pastel text-3xl">
                  {f.icon}
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold">{f.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink/70">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="bg-pastel/60 py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="text-center">
              <span className="section-badge">How It Works</span>
              <h2 className="mt-4 font-display text-4xl font-bold">
                Four steps to your perfect shade
              </h2>
            </div>
            <div className="mt-12 grid gap-8 md:grid-cols-4">
              {steps.map((s) => (
                <div key={s.n} className="text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-baby font-display text-xl font-bold text-ink shadow-soft">
                    {s.n}
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-ink/70">{s.text}</p>
                </div>
              ))}
            </div>
            <div className="mt-12 text-center">
              <Link href="/colour-analysis" className="btn-primary">
                Begin Your Journey →
              </Link>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-6 py-20">
          <div className="rounded-4xl bg-gradient-to-r from-baby via-blush to-pastel p-12 text-center shadow-soft">
            <h2 className="font-display text-3xl font-bold md:text-4xl">
              Ready to meet your most flattering self?
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm text-ink/70">
              One photo. Two powerful analyses. A beauty profile that&apos;s
              yours forever.
            </p>
            <Link
              href="/colour-analysis"
              className="mt-8 inline-flex items-center justify-center rounded-full bg-white px-10 py-3 text-sm font-semibold text-rose shadow-card transition hover:bg-pastel"
            >
              Try SLAYDE AI — It&apos;s Free
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
