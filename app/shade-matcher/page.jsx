"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ShadeCard from "@/components/shade/ShadeCard";
import ComparisonTray from "@/components/shade/ComparisonTray";
import ComparisonModal from "@/components/shade/ComparisonModal";
import {
  BRANDS,
  PRODUCTS,
  COVERAGE_OPTIONS,
  FINISH_OPTIONS,
  demoMatchShades,
} from "@/lib/shadeMatcher";
import { SKIN_DEPTHS, UNDERTONES, SEASONS } from "@/lib/colourAnalysis";

// ── Demo profile used when no Colour Analysis has been done ──────
const DEMO_PROFILE = { skinDepth: "Light", undertone: "Warm", season: "Spring" };

export default function ShadeMatcherPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-cream" aria-label="Loading Shade Matcher" />
      }
    >
      <ShadeMatcherContent />
    </Suspense>
  );
}

function ShadeMatcherContent() {
  const searchParams = useSearchParams();
  const [profile, setProfile] = useState(null);
  const [brandId, setBrandId] = useState(null);
  const [productId, setProductId] = useState(null);
  const [coverage, setCoverage] = useState(null);
  const [finish, setFinish] = useState(null);
  const [recs, setRecs] = useState(null);
  const [loading, setLoading] = useState(false);
  const [compare, setCompare] = useState([]); // [{key, brand, product, shadeName, shadeCode, hex, undertone, skinDepth, score}]
  const [showCompare, setShowCompare] = useState(false);
  const [favourites, setFavourites] = useState([]);
  const [showFavourites, setShowFavourites] = useState(false);

  // Load colour-analysis profile (saved by results page in Phase 2 →
  // demo fallback if the user hasn't completed an analysis yet)
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("slayde-profile"));
      setProfile(saved ?? DEMO_PROFILE);
    } catch {
      setProfile(DEMO_PROFILE);
    }
    setFavourites(JSON.parse(window.localStorage.getItem("slayde-favourites") ?? "[]"));
    // Deep-link preselection from the Brands Directory (?brand=&product=)
    const b = searchParams.get("brand");
    const p = searchParams.get("product");
    if (b && PRODUCTS[b]) {
      setBrandId(b);
      if (p && PRODUCTS[b].some((x) => x.id === p)) setProductId(p);
    }
  }, [searchParams]);

  const persistFavourites = (next) => {
    setFavourites(next);
    window.localStorage.setItem("slayde-favourites", JSON.stringify(next));
  };

  const selectBrand = (id) => {
    setBrandId(id);
    setProductId(null);
    setRecs(null);
  };

  const selectProduct = (id) => {
    setProductId(id);
    setRecs(null);
  };

  const getRecommendations = async () => {
    if (!brandId || !productId) return;
    setLoading(true);
    setRecs(null);
    setCompare([]);
    // ───────────────────────────────────────────────────────
    // INTEGRATION POINT (Member 3 — database & matching)
    // Replace demoMatchShades() with the real engine. Input and
    // output contracts are documented in lib/shadeMatcher.js.
    // ───────────────────────────────────────────────────────
    try {
      const result = await demoMatchShades({ profile, brandId, productId, coverage, finish });
      setRecs(result);
    } finally {
      setLoading(false);
    }
  };

  const toggleCompare = (entry) => {
    setCompare((prev) =>
      prev.some((s) => s.key === entry.key)
        ? prev.filter((s) => s.key !== entry.key)
        : [...prev, entry].slice(0, 4),
    );
  };

  const favShades = useMemo(() => {
    // Expand favourite keys into shade objects for the favourites panel
    if (!recs) return [];
    return favourites
      .map((k) => {
        const [brandName, productName, shadeCode] = k.split("|");
        const m = recs.matches?.find((x) => x.shadeCode === shadeCode);
        return m
          ? { key: k, brandName, productName, ...m, hex: m.hex }
          : null;
      })
      .filter(Boolean);
  }, [favourites, recs]);

  const reset = () => {
    setBrandId(null);
    setProductId(null);
    setCoverage(null);
    setFinish(null);
    setRecs(null);
    setCompare([]);
    setShowCompare(false);
    setShowFavourites(false);
  };

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-6xl px-6 py-14 pb-32">
        {/* Header */}
        <div className="text-center">
          <span className="section-badge">Foundation Shade Matcher</span>
          <h1 className="mt-4 font-display text-5xl font-bold">
            Find Your Perfect Shade
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink/70">
            Pick a brand and product, tell us your preferences, and SLAYDE AI
            will recommend foundation shades for your profile.{" "}
            <strong className="text-rose">Demo mode:</strong> shades shown are
            illustrative samples — not official product data or verified
            matches.
          </p>
        </div>

        {/* 1 · Skin profile summary */}
        <section className="mt-10 rounded-4xl border border-blush bg-gradient-to-r from-pastel to-cream p-8 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold">
                Your Beauty Profile
              </h2>
              {profile ? (
                <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
                  <span className="rounded-full bg-white px-4 py-1.5 shadow-card">
                    Skin Depth: <span className="text-rose">{profile.skinDepth}</span>
                  </span>
                  <span className="rounded-full bg-white px-4 py-1.5 shadow-card">
                    Undertone: <span className="text-rose">{profile.undertone}</span>
                  </span>
                  <span className="rounded-full bg-white px-4 py-1.5 shadow-card">
                    Season: <span className="text-rose">{profile.season}</span>
                  </span>
                </div>
              ) : (
                <p className="mt-2 text-sm text-ink/60">Loading…</p>
              )}
            </div>
            <Link href="/colour-analysis" className="btn-secondary !px-6 !py-2">
              ↺ Re-run Colour Analysis
            </Link>
          </div>
          <p className="mt-4 text-xs text-ink/50">
            {profile && profile.season
              ? `Based on your ${profile.season} colour analysis.`
              : "Complete a colour analysis to personalise these results."}
          </p>
        </section>

        {/* 2 · Brand selection */}
        <section className="mt-12">
          <h2 className="font-display text-2xl font-semibold">1 · Choose a Brand</h2>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {BRANDS.map((b) => {
              const active = brandId === b.id;
              return (
                <button
                  key={b.id}
                  onClick={() => selectBrand(b.id)}
                  className={`rounded-4xl border-2 p-6 text-center transition ${
                    active
                      ? "border-rose bg-pastel shadow-soft"
                      : "border-blush bg-white shadow-card hover:-translate-y-0.5 hover:shadow-soft"
                  }`}
                >
                  <div
                    className="mx-auto flex h-12 w-12 items-center justify-center rounded-full font-display text-lg font-bold text-white"
                    style={{ backgroundColor: b.accent }}
                  >
                    {b.name.charAt(0)}
                    {active && <span className="ml-0.5 text-xs">✓</span>}
                  </div>
                  <p className="mt-3 text-sm font-semibold">{b.name}</p>
                  <p className="mt-0.5 text-[11px] text-ink/60">{b.tagline}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3 · Product selection */}
        {brandId && (
          <section className="mt-12">
            <h2 className="font-display text-2xl font-semibold">
              2 · Choose a Product
            </h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {PRODUCTS[brandId].map((p) => {
                const active = productId === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => selectProduct(p.id)}
                    className={`flex items-center justify-between rounded-4xl border-2 p-6 text-left transition ${
                      active
                        ? "border-rose bg-pastel shadow-soft"
                        : "border-blush bg-white shadow-card hover:-translate-y-0.5"
                    }`}
                  >
                    <div>
                      <p className="font-display text-lg font-semibold">{p.name}</p>
                      <p className="mt-1 text-xs text-ink/60">
                        {p.finish} finish · {p.shades} shades in range
                      </p>
                    </div>
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        active ? "bg-rose text-white" : "bg-pastel text-rose"
                      }`}
                    >
                      {active ? "✓" : "→"}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 4 · Preferences */}
        {productId && (
          <section className="mt-12">
            <h2 className="font-display text-2xl font-semibold">
              3 · Your Preferences{" "}
              <span className="text-sm font-normal text-ink/50">(optional)</span>
            </h2>
            <div className="mt-5 grid gap-6 md:grid-cols-2">
              <div className="rounded-4xl border border-blush bg-white p-6 shadow-card">
                <p className="text-xs font-semibold uppercase tracking-widest text-rose">
                  Coverage
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {COVERAGE_OPTIONS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setCoverage(coverage === c ? null : c)}
                      className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                        coverage === c
                          ? "bg-rose text-white shadow-soft"
                          : "bg-pastel/70 text-ink/70 hover:bg-blush"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-4xl border border-blush bg-white p-6 shadow-card">
                <p className="text-xs font-semibold uppercase tracking-widest text-rose">
                  Finish
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {FINISH_OPTIONS.map((f) => (
                    <button
                      key={f}
                      onClick={() => setFinish(finish === f ? null : f)}
                      className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                        finish === f
                          ? "bg-rose text-white shadow-soft"
                          : "bg-pastel/70 text-ink/70 hover:bg-blush"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-8 text-center">
              <button className="btn-primary !px-12 !py-4 text-base" onClick={getRecommendations}>
                ✨ Find My Shades
              </button>
            </div>
          </section>
        )}

        {/* Loading */}
        {loading && (
          <div className="mt-12 rounded-4xl border border-blush bg-white p-12 text-center shadow-card">
            <div className="flex justify-center gap-2">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-3.5 w-3.5 animate-bounce rounded-full bg-rose"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </div>
            <p className="mt-4 font-display text-xl font-semibold">
              Matching shades for you…
            </p>
          </div>
        )}

        {/* 5 · Recommendations */}
        {recs && !loading && (
          <section className="mt-12">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold">
                4 · Your Shade Recommendations
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowFavourites((v) => !v)}
                  className="rounded-full border border-rose bg-white px-5 py-2 text-xs font-semibold text-rose transition hover:bg-pastel"
                >
                  ♥ My Favourites ({favourites.length})
                </button>
                <button
                  onClick={reset}
                  className="rounded-full border border-blush bg-white px-5 py-2 text-xs font-semibold text-ink/60 transition hover:bg-pastel"
                >
                  ↺ Start Over
                </button>
              </div>
            </div>
            <p className="mt-2 text-sm text-ink/60">
              {recs.brandName} · {recs.productName} — best matches for your{" "}
              {profile.undertone.toLowerCase()} undertone and{" "}
              {profile.skinDepth.toLowerCase()} depth.
            </p>

            {/* Favourites panel */}
            {showFavourites && (
              <div className="mt-5 rounded-4xl border border-rose bg-pastel/50 p-6">
                <h3 className="font-display text-lg font-semibold">
                  Saved Shades
                </h3>
                {favShades.length === 0 ? (
                  <p className="mt-2 text-sm text-ink/60">
                    No favourites yet — tap “♡ Save” on any shade card.
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-wrap gap-3">
                    {favShades.map((f) => (
                      <li
                        key={f.key}
                        className="flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 shadow-card"
                      >
                        <span
                          className="h-7 w-7 rounded-full border border-white shadow"
                          style={{ backgroundColor: f.hex }}
                        />
                        <span className="text-xs font-semibold">{f.shadeName}</span>
                        <span className="text-[11px] text-ink/50">{f.shadeCode}</span>
                        <button
                          onClick={() =>
                            persistFavourites(favourites.filter((k) => k !== f.key))
                          }
                          className="text-ink/40 hover:text-rose"
                          aria-label={`Remove ${f.shadeName} from favourites`}
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {recs.matches.map((m, i) => {
                const key = `${recs.brandName}|${recs.productName}|${m.shadeCode}`;
                const entry = {
                  key,
                  brand: recs.brandName,
                  product: recs.productName,
                  shadeName: m.shadeName,
                  shadeCode: m.shadeCode,
                  hex: m.hex,
                  undertone: m.undertone,
                  skinDepth: m.skinDepth,
                  score: m.score,
                };
                return (
                  <ShadeCard
                    key={key}
                    brandName={recs.brandName}
                    productName={recs.productName}
                    match={m}
                    rank={i + 1}
                    favourites={favourites}
                    onFavouritesChange={persistFavourites}
                    selected={compare.some((s) => s.key === key)}
                    onToggleCompare={() => toggleCompare(entry)}
                  />
                );
              })}
            </div>

            <p className="mt-6 rounded-3xl bg-cream px-5 py-3 text-center text-xs text-ink/50">
              Demo mode — shade names, codes and swatches are illustrative
              samples only, not official product specifications or verified
              matches.
            </p>
          </section>
        )}
      </main>

      <ComparisonTray
        selected={compare}
        favourites={favourites}
        onFavouritesChange={persistFavourites}
        onRemove={(key) => setCompare(compare.filter((s) => s.key !== key))}
      />
      {showCompare && (
        <ComparisonModal shades={compare} onClose={() => setShowCompare(false)} />
      )}
      {/* Compare CTA appears once 2+ shades are selected */}
      {compare.length >= 2 && !showCompare && (
        <div className="fixed bottom-20 inset-x-0 z-40 flex justify-center">
          <button className="btn-primary shadow-soft" onClick={() => setShowCompare(true)}>
            Compare {compare.length} Shades →
          </button>
        </div>
      )}

      <Footer />
    </>
  );
}
