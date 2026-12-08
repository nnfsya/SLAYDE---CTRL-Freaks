"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ShadeCard from "@/components/shade/ShadeCard";
import ComparisonTray from "@/components/shade/ComparisonTray";
import ComparisonModal from "@/components/shade/ComparisonModal";
import { recommendShades } from "@/lib/ai/foundationShadeMatching.js";
import {
  getBrands,
  getProducts,
  getShades,
  getShade,
  getDatabaseStats,
} from "@/lib/foundationDb.js";

// ── Demo profile used when no Colour Analysis has been done ──────
// Honest placeholder: clearly labelled in the UI when active.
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
  const [usingDemoProfile, setUsingDemoProfile] = useState(false);
  const [brandId, setBrandId] = useState(null);
  const [productId, setProductId] = useState(null);
  const [coverage, setCoverage] = useState(null);
  const [finish, setFinish] = useState(null);
  const [recs, setRecs] = useState(null);
  const [loading, setLoading] = useState(false);
  const [matchError, setMatchError] = useState("");
  const [compare, setCompare] = useState([]);
  const [showCompare, setShowCompare] = useState(false);
  const [favourites, setFavourites] = useState([]);
  const [showFavourites, setShowFavourites] = useState(false);

  const brands = useMemo(() => getBrands(), []);
  const dbStats = useMemo(() => getDatabaseStats(), []);
  const brandProducts = useMemo(
    () => (brandId ? getProducts(brandId) : []),
    [brandId],
  );

  // Load colour-analysis profile (saved by the results page with
  // representativeLab + confidenceFacets). Falls back to a labelled demo
  // profile only when no analysis has been completed on this device.
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("slayde-profile"));
      if (saved && saved.skinDepth && saved.undertone && saved.representativeLab) {
        setProfile({
          skinDepth: saved.skinDepth,
          undertone: saved.undertone,
          season: saved.season ?? null,
          representativeLab: saved.representativeLab,
          confidenceFacets: saved.confidenceFacets ?? null,
        });
        setUsingDemoProfile(false);
      } else {
        setProfile(DEMO_PROFILE);
        setUsingDemoProfile(true);
      }
    } catch {
      setProfile(DEMO_PROFILE);
      setUsingDemoProfile(true);
    }
    setFavourites(JSON.parse(window.localStorage.getItem("slayde-favourites") ?? "[]"));
    // Deep-link preselection from the Brands Directory (?brand=&product=)
    const b = searchParams.get("brand");
    const p = searchParams.get("product");
    if (b && getBrands().some((x) => x.brand_id === b)) {
      setBrandId(b);
      if (p && getProducts(b).some((x) => x.product_id === p)) setProductId(p);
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
    setMatchError("");
  };

  const selectProduct = (id) => {
    setProductId(id);
    setRecs(null);
    setMatchError("");
  };

  const getRecommendations = async () => {
    if (!brandId || !productId) return;
    setLoading(true);
    setRecs(null);
    setMatchError("");
    setCompare([]);
    // ───────────────────────────────────────────────────────
    // REAL ENGINE (Member 2) + REAL DATABASE (Member 3).
    // recommendShades() reads shade records via lib/foundationDb.js
    // and returns Colour-strategy (ΔE00 vs the user's representativeLab)
    // or Descriptor-strategy matches with honest confidence + warnings.
    // ─────────────────────────────────────────────────────────
    try {
      const result = await recommendShades({
        profile: {
          skinDepth: profile.skinDepth,
          undertone: profile.undertone,
          representativeLab: profile.representativeLab ?? undefined,
          confidence: {
            depth: profile.confidenceFacets?.depth ?? undefined,
            undertone: profile.confidenceFacets?.undertone ?? undefined,
          },
        },
        brandId,
        productId,
        preferences: {
          coverage: coverage ?? undefined,
          finish: finish ?? undefined,
          maxResults: 12,
        },
      });
      setRecs(result);
    } catch (e) {
      setMatchError(
        e?.message ||
          "Shade matching could not be completed for this selection.",
      );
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

  const favEntries = useMemo(() => {
    // Favourite keys are "BrandName|ProductName|ShadeName|shadeId".
    // Resolve swatches/descriptors from the real database — never invented.
    return favourites
      .map((key) => {
        const parts = key.split("|");
        const shadeId = parts[3];
        const shade = shadeId ? getShade(shadeId) : null;
        if (!shade) return null;
        const brand = brands.find((b) => b.brand_id === shade.brand_id);
        const product = getProducts().find((p) => p.product_id === shade.product_id);
        return {
          key,
          brandName: brand?.brand_name ?? parts[0],
          productName: product?.official_product_name ?? parts[1],
          shadeName: shade.shade_name,
          shadeCode: shade.shade_code ?? shade.shade_name,
          hex: shade.hex_swatch, // may be null — no swatch in the database
          undertone: shade.undertone,
        };
      })
      .filter(Boolean);
  }, [favourites, brands]);

  const reset = () => {
    setBrandId(null);
    setProductId(null);
    setCoverage(null);
    setFinish(null);
    setRecs(null);
    setCompare([]);
    setShowCompare(false);
    setShowFavourites(false);
    setMatchError("");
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
            will recommend foundation shades for your profile — matched from{" "}
            {dbStats.shades} real shade records across {dbStats.brands} brands.
          </p>
          {usingDemoProfile && (
            <p className="mx-auto mt-3 max-w-xl rounded-2xl bg-pastel px-5 py-2 text-xs font-medium text-ink/70">
              No colour analysis found on this device — colour matching needs
              your analysed skin tone.{" "}
              <Link href="/colour-analysis" className="font-semibold text-rose hover:underline">
                Run your analysis first →
              </Link>
            </p>
          )}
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
                  {profile.season && (
                    <span className="rounded-full bg-white px-4 py-1.5 shadow-card">
                      Season: <span className="text-rose">{profile.season}</span>
                    </span>
                  )}
                  {profile.representativeLab && (
                    <span className="rounded-full bg-white px-4 py-1.5 shadow-card">
                      Lab: L{profile.representativeLab.L} a{profile.representativeLab.a} b{profile.representativeLab.b}
                    </span>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-sm text-ink/60">Loading…</p>
              )}
            </div>
            <Link href="/colour-analysis" className="btn-secondary !px-6 !py-2">
              ↺ Re-run Colour Analysis
            </Link>
          </div>
          {profile?.confidenceFacets && (
            <p className="mt-4 text-xs text-ink/50">
              Analysis confidence — depth {profile.confidenceFacets.depth ?? "—"}%,
              undertone {profile.confidenceFacets.undertone ?? "—"}%.{" "}
              {profile.undertone === "Uncertain" &&
                "Undertone was Uncertain, so matches are indicative only."}
            </p>
          )}
        </section>

        {/* 2 · Brand selection */}
        <section className="mt-12">
          <h2 className="font-display text-2xl font-semibold">1 · Choose a Brand</h2>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {brands.map((b) => {
              const active = brandId === b.brand_id;
              return (
                <button
                  key={b.brand_id}
                  onClick={() => selectBrand(b.brand_id)}
                  className={`rounded-4xl border-2 p-5 text-center transition ${
                    active
                      ? "border-rose bg-pastel shadow-soft"
                      : "border-blush bg-white shadow-card hover:-translate-y-0.5 hover:shadow-soft"
                  }`}
                >
                  <div
                    className="mx-auto flex h-12 w-12 items-center justify-center rounded-full font-display text-lg font-bold text-white"
                    style={{ backgroundColor: "#D9A6B5" }}
                  >
                    {b.brand_name.charAt(0)}
                    {active && <span className="ml-0.5 text-xs">✓</span>}
                  </div>
                  <p className="mt-3 text-sm font-semibold">{b.brand_name}</p>
                  <p className="mt-0.5 text-[11px] text-ink/60">
                    {b.category === "local" ? "Local brand" : "International"} ·{" "}
                    {getProducts(b.brand_id).length} products
                  </p>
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
              {brandProducts.map((p) => {
                const active = productId === p.product_id;
                return (
                  <button
                    key={p.product_id}
                    onClick={() => selectProduct(p.product_id)}
                    className={`flex items-center justify-between rounded-4xl border-2 p-6 text-left transition ${
                      active
                        ? "border-rose bg-pastel shadow-soft"
                        : "border-blush bg-white shadow-card hover:-translate-y-0.5"
                    }`}
                  >
                    <div>
                      <p className="font-display text-lg font-semibold">
                        {p.official_product_name}
                      </p>
                      <p className="mt-1 text-xs text-ink/60">
                        {p.product_type.replace(/_/g, " ")} ·{" "}
                        {getShades({ productId: p.product_id }).length} shades
                        {p.is_placeholder ? " · placeholder listing" : ""}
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
                  {["Light", "Medium", "Full"].map((c) => (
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
                  {["Matte", "Natural", "Radiant"].map((f) => (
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
            <p className="mt-3 text-center text-xs text-ink/50">
              Coverage and finish are recorded with your request — the current
              database does not yet carry this data, so no shades are filtered
              by it.
            </p>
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

        {/* Error */}
        {matchError && !loading && (
          <div className="mt-12 rounded-4xl border border-blush bg-white p-10 text-center shadow-card">
            <p className="text-3xl">😔</p>
            <p className="mt-3 font-display text-xl font-semibold">
              Matching could not be completed
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink/70">{matchError}</p>
            {!profile?.representativeLab && (
              <p className="mx-auto mt-3 max-w-md text-xs text-ink/50">
                This product&apos;s shades are matched by colour distance, which
                needs your analysed skin tone (representativeLab). Complete the
                Colour Analysis first, then return here.
              </p>
            )}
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
              {recs.brandName} · {recs.productName ?? "whole brand"} —{" "}
              {recs.strategy === "colour"
                ? "colour-distance matching against your analysed skin tone"
                : "descriptor matching from published shade information"}
              .
            </p>

            {/* Engine warnings — honesty layer */}
            {recs.warnings?.length > 0 && (
              <div className="mt-4 rounded-3xl border border-blush bg-pastel/60 p-5">
                <ul className="space-y-1.5">
                  {recs.warnings.map((w, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-ink/70">
                      <span className="mt-0.5 text-rose">ℹ</span>
                      <span>{w.message}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Favourites panel */}
            {showFavourites && (
              <div className="mt-5 rounded-4xl border border-rose bg-pastel/50 p-6">
                <h3 className="font-display text-lg font-semibold">
                  Saved Shades
                </h3>
                {favEntries.length === 0 ? (
                  <p className="mt-2 text-sm text-ink/60">
                    No favourites yet — tap “♡ Save” on any shade card.
                  </p>
                ) : (
                  <ul className="mt-3 flex flex-wrap gap-3">
                    {favEntries.map((f) => (
                      <li
                        key={f.key}
                        className="flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4 shadow-card"
                      >
                        {f.hex ? (
                          <span
                            className="h-7 w-7 rounded-full border border-white shadow"
                            style={{ backgroundColor: f.hex }}
                          />
                        ) : (
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-pastel text-[10px] text-ink/50">
                            n/a
                          </span>
                        )}
                        <span className="text-xs font-semibold">{f.shadeName}</span>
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

            {/* Match cards */}
            {recs.matches.length === 0 ? (
              <p className="mt-6 rounded-3xl bg-cream px-5 py-6 text-center text-sm text-ink/60">
                No eligible shades could be matched for this selection —{" "}
                {recs.quality?.reason ?? "the database has no interpretable records for it"}.
              </p>
            ) : (
              <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {recs.matches.map((m, i) => {
                  const key = `${recs.brandName}|${recs.productName ?? ""}|${m.shadeName}|${m.shadeId}`;
                  const entry = {
                    key,
                    brand: recs.brandName,
                    product: recs.productName ?? "",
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
                      productName={recs.productName ?? ""}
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
            )}

            <p className="mt-6 rounded-3xl bg-cream px-5 py-3 text-center text-xs text-ink/50">
              Shade records come from the SLAYDE foundation database
              ({dbStats.shadesByVerificationStatus?.brand_swatch_data ?? 0} with official
              swatches,{" "}
              {dbStats.shadesByVerificationStatus?.digitally_derived_estimate ?? 0} digital
              estimates,{" "}
              {dbStats.shadesByVerificationStatus?.brand_listed_only ?? 0} descriptor-only).
              Scores are relative rankings, not guarantees — always test foundation in
              natural light before buying.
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
