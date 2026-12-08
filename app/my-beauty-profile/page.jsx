"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { readFavourites } from "@/lib/favourites";
import { getShade, getBrands, getProducts } from "@/lib/foundationDb";
import {
  SEASON_DATA,
  DEPTH_INFO,
  UNDERTONE_INFO,
} from "@/lib/colourAnalysis";
import { SEASONS } from "@/lib/colourAnalysis";

export default function BeautyProfilePage() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [favourites, setFavourites] = useState([]);

  useEffect(() => {
    try {
      setProfile(JSON.parse(window.localStorage.getItem("slayde-profile")));
    } catch {
      setProfile(null);
    }
    try {
      setFavourites(readFavourites());
    } catch {
      setFavourites([]);
    }
    setLoading(false);
  }, []);

  const seasonData = profile?.season ? SEASON_DATA[profile.season] : null;

  const favShades = useMemo(() => {
    // Favourite keys are "BrandName|ProductName|ShadeName|shadeId".
    // Resolve each against the real foundation database — swatches shown
    // only when the database publishes one; never invented.
    const brands = getBrands();
    const products = getProducts();
    return favourites
      .map((key) => {
        const parts = key.split("|");
        const shadeId = parts[3];
        if (!shadeId) return null;
        const shade = getShade(shadeId);
        if (!shade) return null;
        const brand = brands.find((b) => b.brand_id === shade.brand_id);
        const product = products.find((p) => p.product_id === shade.product_id);
        return {
          key,
          brandName: brand?.brand_name ?? parts[0],
          productName: product?.official_product_name ?? parts[1],
          shadeName: shade.shade_name,
          shadeCode: shade.shade_code ?? shade.shade_name,
          hex: shade.hex_swatch,
        };
      })
      .filter(Boolean);
  }, [favourites]);

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-6xl px-6 py-14">
        {/* Header */}
        <div className="text-center">
          <span className="section-badge">My Beauty Profile</span>
          <h1 className="mt-4 font-display text-5xl font-bold">
            Your Beauty Journey
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink/70">
            Everything SLAYDE AI has learned about your colours and favourite
            shades — saved on this device, always yours. No account needed.
          </p>
        </div>

        {loading ? (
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
              Loading your profile…
            </p>
          </div>
        ) : (
          <div className="mt-12 space-y-10">
            {/* ── Personal Colour Profile ─────────────────── */}
            <section className="rounded-4xl border border-blush bg-gradient-to-r from-pastel to-cream p-8 shadow-card">
              <h2 className="font-display text-2xl font-semibold">
                Personal Colour Profile
              </h2>

              {!profile ? (
                <div className="mt-5 rounded-3xl bg-white p-8 text-center">
                  <p className="text-4xl">🎨</p>
                  <p className="mt-3 font-display text-lg font-semibold">
                    No colour analysis yet
                  </p>
                  <p className="mx-auto mt-2 max-w-md text-sm text-ink/70">
                    Complete your AI Colour Analysis to discover your skin
                    depth, undertone and seasonal colour type.
                  </p>
                  <Link href="/colour-analysis" className="btn-primary mt-5">
                    Start Colour Analysis →
                  </Link>
                </div>
              ) : (
                <>
                  <div className="mt-5 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-3xl bg-white p-5 text-center shadow-card">
                      <p className="text-xs font-semibold uppercase tracking-widest text-rose">
                        Skin Depth
                      </p>
                      <p className="mt-2 font-display text-2xl font-bold">
                        {profile.skinDepth}
                      </p>
                      <div className="mx-auto mt-2 h-5 w-10 rounded-full border border-white shadow" style={{ backgroundColor: DEPTH_INFO[profile.skinDepth]?.swatch }} />
                      <p className="mt-2 text-xs text-ink/60">
                        {DEPTH_INFO[profile.skinDepth]?.note}
                      </p>
                    </div>
                    <div className="rounded-3xl bg-white p-5 text-center shadow-card">
                      <p className="text-xs font-semibold uppercase tracking-widest text-rose">
                        Undertone
                      </p>
                      <p className="mt-2 font-display text-2xl font-bold">
                        {profile.undertone}
                      </p>
                      <div className="mx-auto mt-2 h-5 w-10 rounded-full border border-white shadow" style={{ backgroundColor: UNDERTONE_INFO[profile.undertone]?.swatch }} />
                      <p className="mt-2 text-xs text-ink/60">
                        {UNDERTONE_INFO[profile.undertone]?.note}
                      </p>
                    </div>
                    <div className="rounded-3xl bg-white p-5 text-center shadow-card">
                      <p className="text-xs font-semibold uppercase tracking-widest text-rose">
                        Colour Season
                      </p>
                      <p className="mt-2 font-display text-2xl font-bold">
                        {profile.season}
                      </p>
                      <p className="mt-2 text-xs text-ink/60">
                        {seasonData?.tagline}
                      </p>
                    </div>
                  </div>

                  {/* Palette */}
                  {seasonData && (
                    <div className="mt-6 rounded-3xl bg-white p-6 shadow-card">
                      <p className="text-xs font-semibold uppercase tracking-widest text-rose">
                        Your Recommended Palette
                      </p>
                      <div className="mt-3 flex flex-wrap gap-3">
                        {seasonData.palette.map((c) => (
                          <div key={c.hex} className="text-center">
                            <div
                              className="h-14 w-14 rounded-2xl border border-white shadow-card transition hover:scale-105"
                              style={{ backgroundColor: c.hex }}
                              title={`${c.name} · ${c.hex}`}
                            />
                            <p className="mt-1 text-[11px] font-semibold">{c.name}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="mt-4 text-xs text-ink/50">
                    Saved from your colour analysis on this device
                  </p>
                </>
              )}
            </section>

            {/* ── Foundation Matches (favourites) ─────────── */}
            <section className="rounded-4xl border border-blush bg-white p-8 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-semibold">
                  Foundation Matches
                </h2>
                <Link href="/shade-matcher" className="btn-secondary !px-5 !py-2 text-xs">
                  Find My Shade →
                </Link>
              </div>

              {favourites.length === 0 ? (
                <div className="mt-5 rounded-3xl bg-cream p-8 text-center">
                  <p className="text-4xl">💄</p>
                  <p className="mt-3 font-display text-lg font-semibold">
                    No saved shades yet
                  </p>
                  <p className="mx-auto mt-2 max-w-md text-sm text-ink/70">
                    Tap “♡ Save” on any shade in the Shade Matcher and it will
                    appear here.
                  </p>
                  <Link href="/shade-matcher" className="btn-primary mt-5">
                    Open Shade Matcher →
                  </Link>
                </div>
              ) : (
                <ul className="mt-5 flex flex-wrap gap-3">
                  {favShades.map((f) => (
                    <li
                      key={f.key}
                      className="flex items-center gap-3 rounded-full bg-cream py-2 pl-2 pr-5 shadow-card"
                    >
                      <span
                        className="h-9 w-9 rounded-full border border-white shadow"
                        style={f.hex ? { backgroundColor: f.hex } : undefined}
                      />
                      <div>
                        <p className="text-xs font-semibold">
                          {f.brandName} · {f.shadeName} ({f.shadeCode})
                        </p>
                        <p className="text-[11px] text-ink/60">{f.productName}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* ── Beauty Recommendations ──────────────────── */}
            <section>
              <h2 className="font-display text-2xl font-semibold">
                Beauty Recommendations
              </h2>
              <p className="mt-1 text-xs text-ink/50">
                {profile?.season
                  ? `Curated for your ${profile.season} palette`
                  : "Demonstration recommendations — complete a colour analysis to personalise"}{" "}
                · demo content
              </p>
              <div className="mt-5 grid gap-6 md:grid-cols-2">
                {(seasonData?.suggestions ??
                  SEASON_DATA.Spring.suggestions).map((s) => (
                  <div
                    key={s.title}
                    className="rounded-4xl border border-blush bg-white p-7 shadow-card"
                  >
                    <h3 className="font-display text-lg font-semibold">{s.title}</h3>
                    <ul className="mt-3 space-y-2">
                      {s.items.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-sm text-ink/80">
                          <span className="mt-0.5 text-rose">✿</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              {!profile?.season && (
                <p className="mt-3 text-center text-xs text-ink/50">
                  Showing demonstration recommendations — run your colour
                  analysis for personalised suggestions.
                </p>
              )}
            </section>

            {/* ── Quick Actions ───────────────────────────── */}
            <section className="rounded-4xl bg-gradient-to-r from-baby via-blush to-pastel p-10 shadow-soft">
              <h2 className="text-center font-display text-2xl font-bold">
                Quick Actions
              </h2>
              <div className="mt-6 flex flex-wrap justify-center gap-4">
                <Link href="/colour-analysis" className="btn-primary bg-white !text-rose">
                  ↺ Retake Colour Analysis
                </Link>
                <Link href="/shade-matcher" className="btn-secondary bg-white">
                  ✨ Find My Shade
                </Link>
                <Link href="/foundation-brands" className="btn-secondary bg-white">
                  💄 Browse Foundation Brands
                </Link>
              </div>
            </section>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
