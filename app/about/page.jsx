import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const OFFERS = [
  {
    icon: "🎨",
    title: "Personal Colour Analysis",
    text: "Discover your skin depth, undertone and seasonal colour type from a single photo.",
  },
  {
    icon: "🧠",
    title: "AI Skin Analysis",
    text: "Our analysis engine studies your photo locally to understand your unique colouring.",
  },
  {
    icon: "💄",
    title: "Foundation Shade Matching",
    text: "Get shade recommendations with compatibility scores and plain-language explanations.",
  },
  {
    icon: "🛍️",
    title: "Foundation Brand Discovery",
    text: "Browse demo catalogues from popular brands and explore their shade ranges.",
  },
  {
    icon: "📋",
    title: "Personal Beauty Profile",
    text: "Your colour results and favourite shades saved on your device — no account needed.",
  },
];

const TEAM = [
  { initials: "M1", role: "Frontend Development", placeholder: "Member 1" },
  { initials: "M2", role: "AI Skin Analysis", placeholder: "Member 2" },
  { initials: "M3", role: "Foundation Database & Matching", placeholder: "Member 3" },
];

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main>
        {/* 1 · Hero */}
        <section className="relative overflow-hidden bg-gradient-to-b from-pastel via-cream to-cream">
          <div className="pointer-events-none absolute -top-20 -right-24 h-80 w-80 rounded-full bg-baby/50 blur-3xl" />
          <div className="pointer-events-none absolute top-48 -left-24 h-72 w-72 rounded-full bg-blush/60 blur-3xl" />
          <div className="relative mx-auto max-w-3xl px-6 py-20 text-center md:py-28">
            <span className="section-badge">About SLAYDE AI</span>
            <h1 className="mt-6 font-display text-5xl font-bold leading-tight md:text-6xl">
              Beauty, Powered by <span className="text-rose">You.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-ink/70">
              SLAYDE AI is an AI-powered beauty platform created by students to
              make personal colour analysis and foundation shade discovery
              easier — helping you understand your colours and shop for makeup
              with confidence.
            </p>
          </div>
        </section>

        {/* 2 · Our Story */}
        <section className="mx-auto max-w-6xl px-6 py-16">
          <div className="grid items-center gap-10 md:grid-cols-2">
            <div>
              <span className="section-badge">Our Story</span>
              <h2 className="mt-4 font-display text-4xl font-bold">
                It started with a simple question
              </h2>
              <div className="mt-5 space-y-4 text-sm leading-relaxed text-ink/70">
                <p>
                  “Which colours actually suit me?” — a question almost everyone
                  has asked while standing in a makeup aisle or picking an
                  outfit. Undertones, seasons, shade codes: beauty advice has
                  always felt like a mystery reserved for professionals.
                </p>
                <p>
                  SLAYDE AI began as our hackathon answer. We wanted to turn
                  that confusion into clarity — a friendly tool that looks at
                  your photo, explains your colouring in plain language, and
                  guides you toward shades that genuinely flatter you.
                </p>
                <p>
                  No more guessing at counters, no more wasted products. Just
                  you, your colours, and the confidence to slay them.
                </p>
              </div>
            </div>
            <div className="relative mx-auto hidden h-80 w-80 md:block">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-baby to-pastel shadow-soft" />
              <div className="absolute left-6 top-12 flex h-24 w-24 rotate-6 items-center justify-center rounded-3xl bg-white shadow-card">
                <span className="text-4xl">🌷</span>
              </div>
              <div className="absolute right-4 top-28 flex h-20 w-20 -rotate-3 items-center justify-center rounded-full bg-blush shadow-card">
                <span className="text-3xl">💄</span>
              </div>
              <div className="absolute bottom-8 left-16 flex h-24 w-24 rotate-3 items-center justify-center rounded-3xl bg-white shadow-card">
                <span className="text-4xl">✨</span>
              </div>
            </div>
          </div>
        </section>

        {/* 3 · Our Mission */}
        <section className="bg-pastel/60 py-16">
          <div className="mx-auto max-w-3xl px-6 text-center">
            <span className="section-badge">Our Mission</span>
            <h2 className="mt-4 font-display text-4xl font-bold">
              Personal, accessible, confidence-building
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-ink/70">
              We believe beauty discovery should be about you — not trial and
              error. Our mission is to make understanding your colours
              personalised and accessible to everyone, and to turn every
              foundation purchase from a gamble into a confident choice.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {["Personalised", "Accessible", "Confidence-building"].map((m) => (
                <div key={m} className="rounded-3xl bg-white px-6 py-4 shadow-card">
                  <p className="font-display text-lg font-semibold text-rose">{m}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4 · What SLAYDE AI Offers */}
        <section className="mx-auto max-w-6xl px-6 py-16">
          <div className="text-center">
            <span className="section-badge">What We Offer</span>
            <h2 className="mt-4 font-display text-4xl font-bold">
              Everything in one beauty companion
            </h2>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {OFFERS.map((o) => (
              <div
                key={o.title}
                className="rounded-4xl border border-blush bg-white p-7 shadow-card transition hover:-translate-y-1 hover:shadow-soft"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pastel text-2xl">
                  {o.icon}
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold">{o.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/70">{o.text}</p>
              </div>
            ))}
            {/* Fill card to balance the grid */}
            <div className="rounded-4xl bg-gradient-to-br from-baby via-blush to-pastel p-7 shadow-soft">
              <h3 className="font-display text-lg font-semibold">
                Built for learning
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">
                SLAYDE AI is a university hackathon project — a demo built to
                explore how AI could make beauty tech friendlier.
              </p>
            </div>
          </div>
        </section>

        {/* 5 · Meet the Team */}
        <section className="bg-pastel/60 py-16">
          <div className="mx-auto max-w-6xl px-6 text-center">
            <span className="section-badge">Meet the Team</span>
            <h2 className="mt-4 font-display text-4xl font-bold">Ctrl Freaks</h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-ink/70">
              A three-member university team combining frontend craft, AI
              analysis and data engineering to bring SLAYDE AI to life.
            </p>
            <div className="mt-10 grid gap-6 sm:grid-cols-3">
              {TEAM.map((t) => (
                <div
                  key={t.initials}
                  className="rounded-4xl border border-blush bg-white p-8 shadow-card"
                >
                  <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-baby to-rose font-display text-2xl font-bold text-white shadow-soft">
                    {t.initials}
                  </div>
                  <p className="mt-4 font-display text-lg font-semibold">
                    {t.placeholder}
                  </p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-rose">
                    {t.role}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-xs text-ink/50">
              Member profiles are placeholders — real names and photos to come.
            </p>
          </div>
        </section>

        {/* 6 · Closing CTA */}
        <section className="mx-auto max-w-6xl px-6 py-16">
          <div className="rounded-4xl bg-gradient-to-r from-baby via-blush to-pastel p-12 text-center shadow-soft">
            <h2 className="font-display text-3xl font-bold md:text-4xl">
              Ready to discover your colours?
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm text-ink/70">
              Your beauty journey starts with one photo. Find the shades and
              colours that make you glow.
            </p>
            <Link href="/colour-analysis" className="btn-primary mt-8 bg-white !text-rose !px-10 !py-4 text-base">
              Start Colour Analysis →
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
