"use client";

import Link from "next/link";
import {
  SKIN_DEPTHS,
  UNDERTONES,
  SEASONS,
  DEPTH_INFO,
  UNDERTONE_INFO,
} from "@/lib/colourAnalysis";

function SelectorRow({ label, options, infoMap, value, uncertainNote }) {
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
      {value && infoMap[value] ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-ink/70">
          <span
            className="h-4 w-4 rounded-full border border-white shadow"
            style={{ backgroundColor: infoMap[value].swatch }}
          />
          {infoMap[value].note}
        </p>
      ) : uncertainNote ? (
        <p className="mt-3 text-sm text-ink/70">{uncertainNote}</p>
      ) : null}
    </div>
  );
}

export default function ResultsStep({ result, extras, preview, onRestart }) {
  const season = result.season;

  // Save profile for the Shade Matcher — includes representativeLab and
  // per-facet confidences so the future recommendShades() call (AI
  // Module 6) has everything it requires. Values come straight from the
  // AI pipeline; nothing is substituted or defaulted here.
  if (typeof window !== "undefined") {
    window.localStorage.setItem(
      "slayde-profile",
      JSON.stringify({
        skinDepth: result.skinDepth,
        undertone: result.undertone,
        season,
        confidence: result.confidence,
        confidenceFacets: extras?.confidenceFacets ?? null,
        representativeLab: extras?.representativeLab ?? null,
        savedAt: new Date().toISOString(),
      }),
    );
  }

  // AI honesty layer: warnings and narrative straight from the modules.
  const warnings = extras?.warnings ?? [];
  const narrative = extras?.narrative ?? null;
  const facets = extras?.confidenceFacets ?? null;
  const alternativeSeason = extras?.seasonResult?.alternativeSeason ?? null;
  // "Uncertain" outputs are displayed honestly: no chip is highlighted.
  const isUndertoneUncertain = result.undertone === "Uncertain";
  const isSeasonUncertain = season === "Uncertain";
  // CTA sentence needs a lowercase form; "uncertain" reads awkwardly, so
  // phrase it neutrally rather than pretending a classification exists.
  const undertonePhrase = isUndertoneUncertain
    ? "your analysed colouring"
    : `your ${result.undertone.toLowerCase()} undertone`;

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
          {facets && (facets.depth ?? facets.undertone ?? facets.season) !== null && (
            <> · depth {facets.depth ?? "—"}% / undertone {facets.undertone ?? "—"}% / season {facets.season ?? "—"}%</>
          )}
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
          uncertainNote="Your undertone could not be determined confidently from this photo — no classification is forced. A new selfie in bright, natural daylight usually resolves it."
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
          {isSeasonUncertain ? (
            <p className="mt-3 text-sm text-ink/70">
              Your season could not be determined confidently from this photo.
              The palette below is an exploratory selection — retake the photo
              in bright, natural daylight for a personal season.
            </p>
          ) : (
            <p className="mt-3 text-sm text-ink/70">
              Warm, cool or neutral — the palette family that flatters you most.
            </p>
          )}
        </div>
      </div>

      {/* AI warnings — honesty layer from the modules themselves */}
      {warnings.length > 0 && (
        <div className="mt-6 rounded-4xl border border-blush bg-pastel/60 p-6">
          <h3 className="font-display text-lg font-semibold">
            Analysis Notes
          </h3>
          <ul className="mt-3 space-y-2">
            {warnings.map((w, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-ink/70">
                <span className="mt-0.5 text-rose">ℹ</span>
                <span>{w.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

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

      {/* Palette narrative — the AI's "why" for this palette */}
      {narrative && (
        <div className="mt-6 rounded-4xl border border-blush bg-white p-6 shadow-card">
          <h3 className="font-display text-lg font-semibold">
            Why these colours?
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-ink/70">{narrative}</p>
          {alternativeSeason && (
            <p className="mt-2 text-xs text-ink/50">
              &ldquo;{alternativeSeason}&rdquo; also scored close — colours from that
              palette may suit you too.
            </p>
          )}
        </div>
      )}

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
          Use {undertonePhrase} to find your exact shade.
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
