"use client";

import Link from "next/link";
import {
  SKIN_DEPTHS,
  UNDERTONES,
  SEASONS,
  DEPTH_INFO,
  UNDERTONE_INFO,
} from "@/lib/colourAnalysis";

function SelectorRow({ label, options, infoMap, value }) {
  return (
    <div className="rounded-4xl border border-blush bg-white p-6 shadow-card">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-rose">
        {label}
      </h3>
      <div className="mt-4 flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = opt === value;
          return (
            <span
              key={opt}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
                active
                  ? "bg-rose text-white shadow-soft"
                  : "bg-pastel/70 text-ink/60"
              }`}
            >
              {active && "✓ "}
              {opt}
            </span>
          );
        })}
      </div>
      {value && infoMap[value] && (
        <p className="mt-3 flex items-center gap-2 text-sm text-ink/70">
          <span
            className="h-4 w-4 rounded-full border border-white shadow"
            style={{ backgroundColor: infoMap[value].swatch }}
          />
          {infoMap[value].note}
        </p>
      )}
    </div>
  );
}

export default function ResultsStep({ result, preview, onRestart }) {
  const season = result.season;

  // Save profile for the Shade Matcher (Phase 3 integration)
  if (typeof window !== "undefined") {
    window.localStorage.setItem(
      "slayde-profile",
      JSON.stringify({
        skinDepth: result.skinDepth,
        undertone: result.undertone,
        season,
        confidence: result.confidence,
      }),
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      {/* Header */}
      <div className="text-center">
        <span className="section-badge">Your Results</span>
        <h2 className="mt-4 font-display text-4xl font-bold">
          You are a {season} ✨
        </h2>
        <p className="mt-3 text-sm text-ink/60">
          SLAYDE AI colour analysis · {result.confidence}% confidence
        </p>
      </div>

      {/* Summary cards */}
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        <SelectorRow
          label="Skin Depth"
          options={SKIN_DEPTHS}
          infoMap={DEPTH_INFO}
          value={result.skinDepth}
        />
        <SelectorRow
          label="Undertone"
          options={UNDERTONES}
          infoMap={UNDERTONE_INFO}
          value={result.undertone}
        />
        <div className="rounded-4xl border border-blush bg-white p-6 shadow-card">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-rose">
            Colour Season
          </h3>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {SEASONS.map((s) => {
              const active = s === season;
              return (
                <span
                  key={s}
                  className={`rounded-2xl px-4 py-2 text-center text-sm font-semibold ${
                    active
                      ? "bg-rose text-white shadow-soft"
                      : "bg-pastel/70 text-ink/60"
                  }`}
                >
                  {active && "✓ "}
                  {s}
                </span>
              );
            })}
          </div>
          <p className="mt-3 text-sm text-ink/70">
            Warm, cool or neutral — the palette family that flatters you most.
          </p>
        </div>
      </div>

      {/* Characteristics */}
      <div className="mt-6 rounded-4xl border border-blush bg-gradient-to-r from-pastel to-cream p-8">
        <h3 className="font-display text-xl font-semibold">
          Your Colour Characteristics
        </h3>
        <ul className="mt-4 flex flex-wrap gap-3">
          {(result.characteristics ?? []).map((c) => (
            <li
              key={c}
              className="rounded-full bg-white px-4 py-2 text-sm font-medium text-ink/80 shadow-card"
            >
              {c}
            </li>
          ))}
        </ul>
      </div>

      {/* Personal palette */}
      <div className="mt-10">
        <h3 className="font-display text-2xl font-semibold">
          Your Personal Palette
        </h3>
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
          {(result.palette ?? []).map((c) => (
            <div key={c.hex} className="text-center">
              <div
                className="h-24 rounded-3xl border border-white shadow-card transition hover:scale-105"
                style={{ backgroundColor: c.hex }}
                title={c.hex}
              />
              <p className="mt-2 text-sm font-semibold">{c.name}</p>
              <p className="text-xs text-ink/50">{c.hex}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Suggestions grid */}
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {(result.suggestions ?? []).map((s) => (
          <div
            key={s.title}
            className="rounded-4xl border border-blush bg-white p-8 shadow-card"
          >
            <h4 className="font-display text-xl font-semibold">{s.title}</h4>
            <ul className="mt-4 space-y-3">
              {s.items.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-ink/80">
                  <span className="mt-0.5 text-rose">✿</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Next step */}
      <div className="mt-12 rounded-4xl bg-gradient-to-r from-baby via-blush to-pastel p-10 text-center shadow-soft">
        <h3 className="font-display text-2xl font-bold">
          Ready for your foundation match?
        </h3>
        <p className="mt-2 text-sm text-ink/70">
          Use your {result.undertone.toLowerCase()} undertone to find your exact
          shade.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-4">
          <Link href="/shade-matcher" className="btn-primary bg-white !text-rose">
            Match My Shade →
          </Link>
          <button className="btn-secondary" onClick={onRestart}>
            ↺ Analyse Again
          </button>
        </div>
      </div>
    </div>
  );
}
