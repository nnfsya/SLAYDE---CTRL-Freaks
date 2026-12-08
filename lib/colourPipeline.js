// ─────────────────────────────────────────────────────────────
// SLAYDE AI · lib/colourPipeline.js
// Colour Analysis pipeline orchestrator (Member 1 — frontend)
//
// Connects Member 2's five AI modules (lib/ai/) in the confirmed
// order and maps their outputs onto the ColourAnalysisResult shape
// the existing Results UI consumes (components/colour/ResultsStep).
//
// Call order (from the integration audit):
//   1. loadImageFile(file)                    — Module 1
//   2. validateImageQuality(image)            — Module 1 (gate)
//   3. analyseSkinDepth(image, quality.face,  — Module 2
//        { imageStats: quality.stats })
//   4. analyseUndertone(depthResult,          — Module 3
//        quality.illumination)
//   5. analyseSeason({ depthResult,           — Module 4
//        undertoneResult, image, face,
//        imageStats })
//   6. recommendPalette(seasonResult)         — Module 5
//
// Behaviour:
//   · Quality-gate failure  → returns { ok:false, stage:"quality",
//     errors } with user-friendly messages — never throws for those.
//   · "Uncertain" undertone/season results are preserved as-is and
//     are NOT converted to any other value.
//   · Module throws (no usable pixels etc.) are surfaced as
//     { ok:false, stage, message } rather than crashing the UI.
//   · The mapped result matches ColourAnalysisResult exactly and
//     additionally carries representativeLab + per-facet confidence
//     for the future Module 6 (Shade Matcher) integration.
//   · Untouched demo path: demoAnalysePhoto() in
//     lib/colourAnalysis.js remains available for fallback.
//
// NOTE: Modules 3–5 are synchronous; only 1–2 await real promises.
// Everything below awaits uniformly so the caller has one contract.
// ─────────────────────────────────────────────────────────────

import { loadImageFile, validateImageQuality } from "./ai/imageQuality.js";
import { analyseSkinDepth } from "./ai/skinDepthAnalysis.js";
import { analyseUndertone } from "./ai/underToneAnalysis.js";
import { analyseSeason } from "./ai/seasonAnalysis.js";
import { recommendPalette } from "./ai/paletteRecommendation.js";

/**
 * Run the full Colour Analysis pipeline on an uploaded photo.
 *
 * @param {File|Blob} file — the user's uploaded photo.
 * @returns {Promise<object>}
 *   Success:
 *   { ok: true,
 *     stage: "complete",
 *     result:  ColourAnalysisResult-compatible object (see
 *              lib/colourAnalysis.js — skinDepth, undertone, season,
 *              confidence, characteristics, palette, suggestions),
 *     quality: Module 1 QualityReport (face, stats, illumination),
 *     depthResult, undertoneResult, seasonResult, paletteResult,
 *     warnings: [ {module, code, message} … ] — every warning from
 *               modules 1–5, preserved verbatim,
 *     narrative: string — Module 5 palette narrative,
 *     representativeLab: {L,a,b} — for future Shade Matcher (Module 6),
 *     confidenceFacets: { depth, undertone, season } }
 *
 *   Quality-gate failure:
 *   { ok: false, stage: "quality",
 *     errors: [ {code, message} … ],   // user-facing, from Module 1
 *     warnings: [ {module, code, message} … ] }
 *
 *   Module exception:
 *   { ok: false, stage: "skinDepth"|"undertone"|"season"|"palette",
 *     message: string,                 // user-friendly
 *     warnings: [ … anything collected so far ] }
 */
export async function analyseColourPhoto(file) {
  const collectedWarnings = [];
  const collect = (moduleName, list) => {
    for (const w of list ?? []) collectedWarnings.push({ module: moduleName, ...w });
  };

  // ── 1 · Load the photo into an HTMLImageElement ───────────────
  let image;
  try {
    ({ image } = await loadImageFile(file));
  } catch {
    return {
      ok: false,
      stage: "load",
      message: "The photo could not be opened. Please upload a valid JPG, JPEG or PNG image.",
      warnings: collectedWarnings,
    };
  }

  // ── 2 · Quality gate (resolution, face, brightness, sharpness) ─
  const quality = await validateImageQuality(image);
  collect("imageQuality", quality.warnings);
  if (!quality.ok) {
    return {
      ok: false,
      stage: "quality",
      errors: quality.errors, // [{code, message}] — already user-facing
      warnings: collectedWarnings,
    };
  }

  // ── 3 · Skin depth (Module 2) ─────────────────────────────────
  let depthResult;
  try {
    depthResult = await analyseSkinDepth(image, quality.face, {
      imageStats: quality.stats,
    });
  } catch (e) {
    return {
      ok: false,
      stage: "skinDepth",
      message:
        e?.message ||
        "Skin tone analysis could not be completed. Please retake the photo in even, natural light.",
      warnings: collectedWarnings,
    };
  }
  collect("skinDepth", depthResult.warnings);

  // ── 4 · Undertone (Module 3) — "Uncertain" preserved as-is ────
  let undertoneResult;
  try {
    undertoneResult = analyseUndertone(depthResult, quality.illumination);
  } catch (e) {
    return {
      ok: false,
      stage: "undertone",
      message:
        e?.message ||
        "Undertone analysis could not be completed. Please try a different photo.",
      warnings: collectedWarnings,
    };
  }
  collect("undertone", undertoneResult.warnings);

  // ── 5 · Season (Module 4) — "Uncertain" preserved as-is ───────
  let seasonResult;
  try {
    seasonResult = analyseSeason({
      depthResult,
      undertoneResult,
      image,
      face: quality.face,
      imageStats: quality.stats,
    });
  } catch (e) {
    return {
      ok: false,
      stage: "season",
      message:
        e?.message ||
        "Season analysis could not be completed. Please try a different photo.",
      warnings: collectedWarnings,
    };
  }
  collect("season", seasonResult.warnings);

  // ── 6 · Palette recommendation (Module 5) ─────────────────────
  let paletteResult;
  try {
    paletteResult = recommendPalette(seasonResult);
  } catch (e) {
    return {
      ok: false,
      stage: "palette",
      message:
        e?.message ||
        "Palette generation could not be completed. Please try a different photo.",
      warnings: collectedWarnings,
    };
  }
  collect("palette", paletteResult.warnings);

  // ── Map to the existing ColourAnalysisResult shape ────────────
  // Flat swatch grid for the existing palette UI: every validated
  // palette entry across all four categories.
  const paletteEntries = Object.values(paletteResult.palette.categories)
    .flat()
    .map(({ name, hex }) => ({ name, hex }));

  // Suggestion groups for the existing suggestion cards: one card per
  // category, items as "Colour — explanation" (narrative kept separate).
  const suggestionTitles = {
    hijab: "Hijab Colour Suggestions",
    clothing: "Clothing Suggestions",
    lipstick: "Lipstick Suggestions",
    makeup: "Makeup Suggestions",
  };
  const suggestions = paletteResult.categories.map((cat) => ({
    title: suggestionTitles[cat] ?? cat,
    items: paletteResult.palette.categories[cat].map(
      (e) => `${e.name} — ${e.explanation}`
    ),
  }));

  // Per-facet confidence for transparency + future Module 6 use.
  const confidenceFacets = {
    depth: depthResult.confidence?.score ?? null,
    undertone: undertoneResult.confidence ?? null,
    season: seasonResult.confidence ?? null,
  };
  // Single headline confidence: weighted mean, floor 0.
  const confWeights = { depth: 0.3, undertone: 0.4, season: 0.3 };
  const headlineConfidence = Math.round(
    (confidenceFacets.depth ?? 0) * confWeights.depth +
      (confidenceFacets.undertone ?? 0) * confWeights.undertone +
      (confidenceFacets.season ?? 0) * confWeights.season
  );

  return {
    ok: true,
    stage: "complete",
    result: {
      // Existing UI contract (components/colour/ResultsStep):
      skinDepth: depthResult.skinDepth,
      undertone: undertoneResult.undertone, // may be "Uncertain" — preserved
      season: seasonResult.season, // may be "Uncertain" — preserved
      confidence: headlineConfidence,
      characteristics: seasonResult.characteristics ?? [],
      palette: paletteEntries,
      suggestions,
    },
    // Extras for enhanced UI + future Shade Matcher integration:
    quality: {
      face: quality.face,
      stats: quality.stats,
      illumination: quality.illumination,
    },
    depthResult,
    undertoneResult,
    seasonResult,
    paletteResult,
    narrative: paletteResult.palette.narrative,
    representativeLab: depthResult.representativeLab, // {L,a,b} — Module 6 input
    confidenceFacets,
    warnings: collectedWarnings,
  };
}
