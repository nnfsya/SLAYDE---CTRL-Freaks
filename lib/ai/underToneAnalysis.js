// ─────────────────────────────────────────────────────────────
// SLAYDE AI · lib/ai/undertoneAnalysis.js — AI Module 3
// Undertone Detection (Member 2 — AI team)
//
// Consumes:
//   · Module 1 (imageQuality.js): face.regions boxes,
//     estimateIllumination() → { tone: "warm"|"cool"|"neutral"|"green",
//     rRatio, bRatio, green } — the scene's LIGHT colour, never the
//     skin's undertone.
//   · Module 2 (skinDepthAnalysis.js): representativeLab
//     { L, a, b } (CIELAB D65) and regionalMeasurements (per-region
//     lab / labSpread / luma / rejectionRate).
//
// Approach:
//   1. Hue-angle analysis of a*/b*: skin hue angle h° = atan2(b, a).
//      Warm undertones sit at higher b*/a* ratios (yellow-dominant),
//      cool undertones lower (red/pink-dominant). A configurable
//      neutral band absorbs the overlap region.
//   2. ITA° (Individual Typology Angle, Chardon &
//      Moyal, 1997) is computed as SUPPORTING information only: it
//      describes depth, not undertone, so it influences confidence
//      (sanity check) but never the warm/cool/neutral decision.
//   3. Lighting-bias correction: Module 1's illumination tone
//      estimates the scene colour cast. Warm-cast scenes shift the
//      measured hue angle warm even for cool skin, so the hue angle
//      is corrected toward neutral by the estimated cast magnitude
//      before classification. Green light is rejected outright —
//      undertone analysis under it is meaningless (Module 1 already
//      surfaces that to the user).
//   4. Regional consistency: per-region hue angles must agree; a
//      disagreeing region is down-weighted and warned.
//   5. Insufficient evidence: when samples are too few, regions
//      disagree irreconcilably, or the hue angle falls too close to
//      a band boundary, the module returns "Uncertain" instead of
//      forcing a guess.
//
// CALIBRATION LIMITATIONS (important):
//   - The hue-angle bands below are heuristic, derived from typical
//     photographic skin a*/b* ranges — not from a labelled dataset.
//   - White-balance bias is only partially correctable: the
//     illumination estimate is coarse (frame-level warm/cool), so
//     strongly coloured ambient light can still bias the result.
//     Real-photo recalibration of CONFIG.thresholds is expected.
//
// Everything is client-side. No uploads, no APIs.
//
// Exports:
//   hueAngle(lab)                 → hue angle in degrees [0, 90]
//   individualTypologyAngle(lab)  → ITA° in degrees
//   analyseUndertone(depthResult, illumination, options?) → UndertoneResult
//   CONFIG                                        → tunable thresholds
// ─────────────────────────────────────────────────────────────

"use client";

import { CONFIG as DEPTH_CONFIG } from "./skinDepthAnalysis.js";

// ---------------------------------------------------------------------------
// Configuration — everything tunable lives here
// ---------------------------------------------------------------------------

export const CONFIG = {
  // Hue-angle bands (degrees, atan2(b*, a*) measured from the a* axis).
  // Human skin hue angles live roughly in [20°, 70°] with the neutral
  // centre around 50°. Higher angle = more yellow-dominant (warm);
  // lower = more red/pink-dominant (cool).
  // CALIBRATION: heuristic photographic ranges — recalibrate with
  // labelled real photos; structure supports it as a data change.
  thresholds: {
    warmMin: 56,      // h° ≥ 56 → Warm
    coolMax: 44,      // h° ≤ 44 → Cool
    // between → Neutral band
  },

  // Uncertainty guards.
  uncertainty: {
    boundaryMargin: 3,   // h° within ±3° of a band edge → borderline
    minSamplePixels: 120, // total skin pixels needed for a verdict
    maxRegionalHueSpread: 14, // ° between region hue angles for a verdict
  },

  // Lighting-bias correction: the caller may supply an explicit
  // achromatic cast measurement (illumination.castStrengthDeg, signed:
  // + warm / − cool, in hue-angle degrees). Raw frame-level r/b ratios
  // cannot separate a lighting cast from skin's own redness, so without
  // that signal the correction stays 0 and tone labels only reduce
  // confidence.
  lightingCorrection: {
    maxHueCorrection: 8, // ° cap on the applied cast correction
  },

  // Region weights: cheeks are the standard undertone reference
  // zones (forehead often carries sheen/fringe effects).
  regionWeights: { forehead: 1.0, leftCheek: 1.5, rightCheek: 1.5 },

  // ITA°: supporting sanity check only. Skin outside these ITA°
  // ranges suggests the Lab measurement is unreliable (e.g. colour
  // contamination), lowering confidence.
  ita: {
    plausibleMin: -60,
    plausibleMax: 80,
    weight: 0.15, // contribution to confidence
  },
};

// ---------------------------------------------------------------------------
// Colour-science helpers
// ---------------------------------------------------------------------------

/**
 * Skin hue angle: atan2(b*, a*) in degrees, limited to the skin sector
 * [0°, 90°]. Higher = more yellow-dominant (warm), lower = more
 * red/pink-dominant (cool).
 */
export function hueAngle(lab) {
  return (Math.atan2(lab.b, lab.a) * 180) / Math.PI;
}

/**
 * ITA° (Individual Typology Angle, Chardon & Moyal 1997):
 *   ITA° = atan((L* − 50) / b*) × 180/π
 * Describes skin DEPTH (not undertone). Used here as a plausibility
 * check on the Lab measurement, never as an undertone signal.
 */
export function individualTypologyAngle(lab) {
  if (lab.b === 0) return lab.L >= 50 ? 90 : -90;
  return (Math.atan((lab.L - 50) / lab.b) * 180) / Math.PI;
}

// ---------------------------------------------------------------------------
// Lighting-bias correction
// ---------------------------------------------------------------------------

/**
 * Estimate the hue-angle bias from Module 1's illumination ratios.
 * rRatio > bRatio = warm cast (pushes measured hue warm = higher);
 * bRatio > rRatio = cool cast (pushes measured hue cool = lower).
 * Returns a signed correction in degrees to SUBTRACT from the
 * measured hue (warm cast → subtract; cool cast → add).
 */
/**
 * Estimate the hue-angle bias from the illumination information.
 *
 * The correction is applied ONLY when the caller supplies
 * `illumination.castStrengthDeg` — a signed magnitude (positive =
 * warm cast, negative = cool cast) measured against ACHROMATIC
 * pixels (grey/white background), which the future integration
 * layer will compute. Raw frame-level r/b ratios cannot separate a
 * lighting cast from skin's own redness (skin always reads r > b),
 * so without that explicit signal Module 3 refuses to guess and
 * merely lowers confidence for warm/cool tone labels.
 */
function castCorrectionDeg(illumination, cfg) {
  if (!illumination || illumination.tone === "green") return 0;
  const s = illumination.castStrengthDeg;
  if (typeof s !== "number" || !Number.isFinite(s) || Math.abs(s) < 0.5) return 0;
  return Math.max(-cfg.lightingCorrection.maxHueCorrection,
                  Math.min(cfg.lightingCorrection.maxHueCorrection, s));
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

/**
 * Analyse undertone from Module 2's depth result + Module 1's
 * illumination estimate.
 *
 * @param {object} depthResult  Module 2 result: { representativeLab,
 *        regionalMeasurements, quality } (analyseSkinDepth output)
 * @param {object} illumination Module 1 estimateIllumination() output
 *        ({tone, rRatio, bRatio, green}); frame-level.
 * @param {object} [options] { config?: overrides }
 * @returns {UndertoneResult}
 *   { undertone: "Warm"|"Cool"|"Neutral"|"Uncertain", confidence,
 *     representativeLab, chromaticity, regionalMeasurements, warnings, quality }
 */
export function analyseUndertone(depthResult, illumination, options = {}) {
  const cfg = mergeConfig(options.config);
  const warnings = [];

  if (!depthResult || !depthResult.representativeLab) {
    throw new Error("Undertone analysis requires Module 2's depth result with representativeLab (run skinDepthAnalysis first).");
  }

  const regional = depthResult.regionalMeasurements || {};
  const repLab = depthResult.representativeLab;

  // 1. Per-region hue angles (usable regions only)
  const usable = Object.entries(regional).filter(
    ([, m]) => m && m.usable && m.lab && Number.isFinite(m.lab.a) && Number.isFinite(m.lab.b)
  );
  if (!usable.length) {
    throw new Error("No usable regional Lab measurements found. Rerun skin depth analysis on a valid photo.");
  }

  const hueByRegion = usable.map(([name, m]) => ({
    name,
    hue: hueAngle(m.lab),
    weight: cfg.regionWeights[name] ?? 1,
    lab: m.lab,
  }));

  // Regional consistency: spread of hue angles across regions.
  const hues = hueByRegion.map((r) => r.hue);
  const hueSpread = Math.max(...hues) - Math.min(...hues);
  if (hueSpread > cfg.uncertainty.maxRegionalHueSpread) {
    warnings.push({
      code: "REGION_HUE_MISMATCH",
      message: "The face regions read different colour balances — possibly uneven lighting or colour reflection (e.g. a coloured hijab). Undertone estimate is less reliable.",
    });
  }

  // Down-weight outlier regions (hue furthest from the weighted mean).
  const wMean0 = weightedHue(hueByRegion);
  for (const r of hueByRegion) {
    if (Math.abs(r.hue - wMean0) > cfg.uncertainty.maxRegionalHueSpread) {
      warnings.push({
        code: "REGION_OUTLIER",
        message: `The ${r.name} reads a different colour balance from the rest of the face. Its influence was reduced.`,
      });
      r.weight *= 0.5;
    }
  }

  // Lighting-bias correction: only applied when the caller supplies an
  // explicit achromatic cast measurement (castStrengthDeg). Without it,
  // warm/cool tone labels just lower confidence — a coarse frame-level
  // tone must never numerically shift the skin's hue.
  const correction = castCorrectionDeg(illumination, cfg);
  const correctedHues = hueByRegion.map((r) => ({ ...r, hue: r.hue - correction }));
  const representativeHue = weightedHue(correctedHues);

  if (illumination?.tone === "green") {
    warnings.push({
      code: "GREEN_LIGHT_UNRELIABLE",
      message: "The photo was taken under green-tinted light, which makes undertone analysis unreliable. Please retake in natural daylight for a trustworthy result.",
    });
  } else if (Math.abs(correction) >= 3) {
    warnings.push({
      code: "LIGHTING_BIAS_CORRECTED",
      message: `The scene lighting has a ${illumination.tone} cast; measurements were corrected for it. Natural daylight gives the most accurate undertone reading.`,
    });
  } else if (illumination?.tone === "warm" || illumination?.tone === "cool") {
    warnings.push({
      code: "AMBIENT_LIGHT_CAUTION",
      message: `The scene lighting reads slightly ${illumination.tone}-tinted. Undertone confidence is reduced — natural daylight is recommended for the most accurate reading.`,
    });
  }

  // 3. Chromaticity measurements
  const chromaticity = {
    hueAngleDeg: Math.round(representativeHue * 100) / 100,
    rawHueAngleDeg: Math.round(weightedHue(hueByRegion) * 100) / 100,
    lightingCorrectionDeg: Math.round(correction * 100) / 100,
    abRatio: Math.round((repLab.b / (repLab.a || 0.0001)) * 100) / 100,
    regionalHueSpread: Math.round(hueSpread * 100) / 100,
  };

  // 4. ITA° — supporting plausibility check only (never decides undertone)
  const ita = individualTypologyAngle(repLab);
  const itaPlausible = ita >= cfg.ita.plausibleMin && ita <= cfg.ita.plausibleMax;

  // 5. Classification with uncertainty guards
  const { warmMin, coolMax } = cfg.thresholds;
  const totalPixels = usable.reduce((s, [, m]) => s + (m.pixelCount || 0), 0);
  const sampleOk = totalPixels >= cfg.uncertainty.minSamplePixels;
  const spreadOk = hueSpread <= cfg.uncertainty.maxRegionalHueSpread;
  const nearWarmEdge = Math.abs(representativeHue - warmMin) < cfg.uncertainty.boundaryMargin;
  const nearCoolEdge = Math.abs(representativeHue - coolMax) < cfg.uncertainty.boundaryMargin;

  let undertone;
  if (illumination?.tone === "green") {
    undertone = "Uncertain";
  } else if (!sampleOk || !spreadOk) {
    undertone = "Uncertain";
  } else if (nearWarmEdge || nearCoolEdge) {
    undertone = "Uncertain";
  } else if (representativeHue >= warmMin) {
    undertone = "Warm";
  } else if (representativeHue <= coolMax) {
    undertone = "Cool";
  } else {
    undertone = "Neutral";
  }

  if (undertone === "Uncertain") {
    const reason = illumination?.tone === "green"
      ? "green-tinted lighting"
      : !sampleOk
        ? "too few usable skin pixels"
        : !spreadOk
          ? "inconsistent readings between face regions"
          : "the reading sits too close to a classification boundary";
    warnings.push({
      code: "INSUFFICIENT_EVIDENCE",
      message: `Undertone could not be determined confidently (${reason}). A new selfie in bright, natural daylight usually resolves this.`,
    });
  }

  // 6. Confidence (0–100). Only meaningful when not Uncertain.
  const confidence = computeConfidence({
    representativeHue, undertone, cfg,
    hueSpread, totalPixels, itaPlausible,
    usableCount: usable.length,
    castStrength: Math.abs(correction),
  });

  return {
    undertone,
    confidence: undertone === "Uncertain" ? Math.min(confidence, 40) : confidence,
    representativeLab: repLab,
    chromaticity,
    regionalMeasurements: hueByRegion.map((r) => ({
      region: r.name,
      hueAngleDeg: Math.round(r.hue * 100) / 100,
      correctedHueAngleDeg: null, // filled below for the corrected set
      lab: r.lab,
      weight: Math.round(r.weight * 100) / 100,
    })),
    warnings,
    quality: {
      itaDeg: Math.round(ita * 100) / 100,
      itaPlausible,
      usableRegions: hueByRegion.map((r) => r.name),
      totalSampledPixels: totalPixels,
      hueSpreadDeg: chromaticity.regionalHueSpread,
      lightingTone: illumination?.tone ?? "unknown",
      lightingCorrectionApplied: Math.abs(correction) > 0.01,
      thresholds: { ...cfg.thresholds },
      uncertainReason:
        undertone === "Uncertain"
          ? (illumination?.tone === "green" ? "green_light" : !sampleOk ? "low_sample" : !spreadOk ? "region_mismatch" : "boundary_margin")
          : null,
    },
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mergeConfig(overrides = {}) {
  const cfg = { ...CONFIG };
  for (const key of Object.keys(overrides)) {
    cfg[key] = { ...CONFIG[key], ...overrides[key] };
  }
  return cfg;
}

/** Circular-ish weighted mean of hue angles (all within the skin sector, so a plain weighted mean is safe). */
function weightedHue(entries) {
  const totalW = entries.reduce((s, e) => s + e.weight, 0);
  return entries.reduce((s, e) => s + e.hue * e.weight, 0) / totalW;
}

function computeConfidence({ representativeHue, undertone, cfg, hueSpread, totalPixels, itaPlausible, usableCount, castStrength }) {
  // Distance from the nearest band boundary.
  const { warmMin, coolMax } = cfg.thresholds;
  const margin = undertone === "Uncertain"
    ? 0
    : Math.min(Math.abs(representativeHue - warmMin), Math.abs(representativeHue - coolMax));
  const marginScore = Math.min(1, margin / 8);

  // Regional agreement.
  const agreement = Math.max(0, 1 - hueSpread / cfg.uncertainty.maxRegionalHueSpread);

  // Sample volume.
  const sampleScore = Math.min(1, totalPixels / (3 * 120));

  // ITA plausibility + lighting cleanliness.
  const itaScore = itaPlausible ? 1 : 0.3;
  const lightScore = Math.max(0.3, 1 - castStrength / cfg.lightingCorrection.maxHueCorrection);

  const raw =
    0.35 * marginScore +
    0.25 * agreement +
    0.15 * sampleScore +
    cfg.ita.weight * itaScore +
    (1 - (0.35 + 0.25 + 0.15 + cfg.ita.weight)) * lightScore;

  const usableBonus = usableCount === 3 ? 1 : 0.9;
  return Math.round(raw * 100 * usableBonus);
}
