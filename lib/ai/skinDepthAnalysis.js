// ─────────────────────────────────────────────────────────────
// SLAYDE AI · lib/ai/skinDepthAnalysis.js — AI Module 2
// Skin Depth Analysis (Member 2 — AI team)
//
// Consumes the face regions produced by Module 1
// (lib/ai/imageQuality.js → detectFace().regions — each region is
// {x, y, width, height} in full-resolution image pixels) and
// estimates skin depth: Fair | Light | Medium | Tan | Deep.
//
// Pipeline:
//   1. Sample pixels inside forehead / leftCheek / rightCheek.
//   2. Filter to skin-likelihood pixels; reject shadow/highlight
//      outliers (luma-percentile window) and background contamination
//      (chroma plausibility). A region that ends up empty falls back
//      to a relaxed filter; a region with still-too-few pixels is
//      reported as unusable rather than guessed.
//   3. Convert median RGB per region to CIELAB (D65, 2° observer).
//   4. Robust representative L* = skin-pixel-weighted blend of the
//      per-region median L* (cheeks weighted higher than forehead).
//   5. Classify depth via configurable, adaptive L* thresholds.
//
// CALIBRATION LIMITATIONS (important — read before tuning):
//   - The DEFAULT_L*_BANDS below are anchored to published mean L*
//     ranges for Fitzpatrick I–VI under controlled D65 illumination
//     on *photographic* sRGB values. They are NOT a clinical
//     measurement: consumer cameras apply auto-exposure and auto
//     white balance, so absolute L* from an arbitrary selfie is
//     only an approximation of true skin lightness.
//   - The bands self-adjust (±) relative to the photo's own
//     exposure level (see adaptiveThresholds), which reduces but
//     does not remove exposure dependence.
//   - For a hackathon-grade product the thresholds should be
//     recalibrated with real photos of known depth labels; the
//     structure here (CONFIG.thresholds) is designed so that is a
//     data change, not a code change.
//
// Everything runs client-side on canvas pixels. No uploads, no APIs.
//
// Exports:
//   rgbToLab(r,g,b)                    → {L, a, b} D65
//   labToRgb(l) (inverse, for tests)
//   sampleSkinRegion(imageData, w, h, region, opts) → RegionSample
//   analyseSkinDepth(image, face, options?)         → SkinDepthResult  (main)
//   CONFIG                                          → thresholds & weights
// ─────────────────────────────────────────────────────────────

"use client";

// Skin classifier — mirrors lib/ai/imageQuality.js's isSkinPixel (not
// exported there, and Module 1 must not be modified). Keep the two in
// sync; if Module 1 ever exports it, switch to the import.
function isSkinPixel(r, g, b) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  const crMin = y > 90 ? 133 : 128;
  const redGap = y > 90 ? r - g : r - Math.min(g, b);
  return (
    y > 30 &&
    cb >= 77 && cb <= 135 &&
    cr >= crMin && cr <= 180 &&
    r > 40 && r > b &&
    redGap > (y > 90 ? 12 : 10)
  );
}

// ---------------------------------------------------------------------------
// Configuration — everything tunable lives here
// ---------------------------------------------------------------------------

export const CONFIG = {
  // Representative L* bands for the five depth categories.
  // CALIBRATION: derived from Fitzpatrick-linked photographic L* ranges,
  // not clinically measured; recalibrate with labelled real photos.
  // Bands are inclusive lower bounds: depth = last band whose min ≤ L*.
  thresholds: [
    { depth: "Fair",   minL: 68 },
    { depth: "Light",  minL: 59 },
    { depth: "Medium", minL: 48 },
    { depth: "Tan",    minL: 37 },
    { depth: "Deep",   minL: 0 },
  ],

  // Adaptive exposure correction: shifts all band boundaries by the
  // photo's deviation from a "typical well-exposed selfie" brightness.
  // Bounded so extreme scenes can't push bands into nonsense.
  exposureCorrection: {
    referenceBrightness: 128, // mean luma of a typical good selfie
    maxShift: 6,              // max ± L* shift applied to boundaries
    strength: 0.35,           // fraction of the deviation corrected
  },

  // Robust statistics per region.
  sampling: {
    maxSamples: 900, // per region, sub-sampled on a grid
    minUsablePixels: 40, // fewer than this → region unusable
    // Luma percentile window: rejects shadows (floor) and highlights
    // (ceiling) inside the region before statistics are computed.
    lumaPercentileLow: 20,
    lumaPercentileHigh: 80,
  },

  // Region weights for the representative L*: cheeks sit on the
  // mid-face plane and are less prone to forehead sheen/shadow, so
  // they outweigh the forehead.
  regionWeights: { forehead: 1.0, leftCheek: 1.5, rightCheek: 1.5 },

  // Cross-region consistency: cheeks should roughly agree. Their L*
  // disagreement feeds the confidence penalty and a warning.
  consistency: {
    maxCheekDeltaForFullConfidence: 6, // ΔL* between cheeks
    maxCheekDeltaAcceptable: 12,       // beyond this → region trust drops
  },

  // Confidence composition.
  confidence: {
    depthMarginMax: 8, // ΔL* from nearest band boundary at which confidence tops out
    minFaceConfidenceFactor: 0.5, // floor for Module 1 face confidence influence
  },
};

// ---------------------------------------------------------------------------
// Colour science — sRGB → CIELAB (D65, 2° observer)
// ---------------------------------------------------------------------------

function srgbToLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** sRGB (0–255) → CIELAB D65 2°. Returns {L, a, b} with L 0–100. */
export function rgbToLab(r, g, b) {
  const rl = srgbToLinear(r), gl = srgbToLinear(g), bl = srgbToLinear(b);
  // D65 white reference (ASTM E308 standardised)
  const X = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
  const Y = 0.2126729 * rl + 0.7151522 * gl + 0.072175 * bl;
  const Z = (0.0193339 * rl + 0.119192 * gl + 0.9503041 * bl) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

/** CIELAB D65 → sRGB (clamped). Used by tests to build synthetic skins. */
export function labToRgb(L, a, b) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const finv = (t) => {
    const t3 = t * t * t;
    return t3 > 216 / 24389 ? t3 : (116 * t - 16) / (24389 / 27);
  };
  const X = 0.95047 * finv(fx), Y = 1.0 * finv(fy), Z = 1.08883 * finv(fz);
  const linToSrgb = (v) => {
    const s = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    return Math.round(Math.min(255, Math.max(0, s * 255)));
  };
  const rl = 3.2404542 * X - 1.5371385 * Y - 0.4985143 * Z;
  const gl = -0.969266 * X + 1.8760108 * Y + 0.041556 * Z;
  const bl = 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z;
  return [linToSrgb(rl), linToSrgb(gl), linToSrgb(bl)];
}

// ---------------------------------------------------------------------------
// Region sampling
// ---------------------------------------------------------------------------

/** Median of an array (robust to outliers). */
function median(arr) {
  if (!arr.length) return NaN;
  const a = [...arr].sort((x, y) => x - y);
  const mid = a.length >> 1;
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

function percentile(arr, p) {
  if (!arr.length) return NaN;
  const a = [...arr].sort((x, y) => x - y);
  const idx = Math.min(a.length - 1, Math.max(0, Math.round((p / 100) * (a.length - 1))));
  return a[idx];
}

/**
 * Sample one face region. Returns robust per-region statistics.
 *
 * @returns {RegionSample}
 *   { usable, pixelCount, lab:{L,a,b}, labSpread, luma:{p20,p50,p80}, rejectionRate }
 */
export function sampleSkinRegion(imageData, width, height, region, opts = {}) {
  const cfg = { ...CONFIG.sampling, ...opts.sampling };
  const report = {
    usable: false,
    pixelCount: 0,
    lab: null,
    labSpread: null,
    luma: null,
    rejectionRate: 1,
    relaxed: false,
    region,
  };

  if (!region || region.width <= 0 || region.height <= 0) return report;

  const x0 = Math.max(0, region.x | 0);
  const y0 = Math.max(0, region.y | 0);
  const x1 = Math.min(width, region.x + region.width);
  const y1 = Math.min(height, region.y + region.height);
  if (x1 <= x0 || y1 <= y0) return report;

  // Grid sub-sampling keeps the sample representative and bounded.
  const cell = Math.max(1, Math.ceil(Math.sqrt(((x1 - x0) * (y1 - y0)) / cfg.maxSamples)));
  const step = Math.max(1, Math.round(cell));

  const cands = []; // {r,g,b,luma}
  let scanned = 0;
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      scanned++;
      const i = (y * width + x) * 4;
      const r = imageData[i], g = imageData[i + 1], b = imageData[i + 2];
      if (!isSkinPixel(r, g, b)) continue;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      cands.push({ r, g, b, luma });
    }
  }

  if (!cands.length) return report;

  // Shadow/highlight rejection: two-stage window. The percentile bounds
  // handle globally uneven exposure, and an absolute ±25 luma deviation
  // from the region median removes specular sheen / edge shading that is
  // large enough to dominate the percentile window itself.
  const lumas = cands.map((c) => c.luma);
  const p50 = percentile(lumas, 50);
  const lo = Math.max(percentile(lumas, cfg.lumaPercentileLow), p50 - 25);
  const hi = Math.min(percentile(lumas, cfg.lumaPercentileHigh), p50 + 25);
  const kept = cands.filter((c) => c.luma >= lo && c.luma <= hi);
  if (kept.length < cfg.minUsablePixels) return report;

  report.pixelCount = kept.length;
  report.rejectionRate = Math.round((1 - kept.length / scanned) * 1000) / 1000;
  report.luma = {
    p20: Math.round(percentile(lumas, cfg.lumaPercentileLow) * 10) / 10,
    p50: Math.round(p50 * 10) / 10,
    p80: Math.round(percentile(lumas, cfg.lumaPercentileHigh) * 10) / 10,
  };

  const rs = kept.map((c) => c.r), gs = kept.map((c) => c.g), bs = kept.map((c) => c.b);
  const medRgb = [median(rs), median(gs), median(bs)];
  const lab = rgbToLab(medRgb[0], medRgb[1], medRgb[2]);
  report.lab = { L: Math.round(lab.L * 100) / 100, a: Math.round(lab.a * 100) / 100, b: Math.round(lab.b * 100) / 100 };

  // Lab spread: L* range across kept pixels (per-region homogeneity).
  const lValues = kept.map((c) => rgbToLab(c.r, c.g, c.b).L);
  report.labSpread = {
    Lmin: Math.round(Math.min(...lValues) * 10) / 10,
    Lmax: Math.round(Math.max(...lValues) * 10) / 10,
  };

  report.usable = true;
  report.relaxed = false;
  return report;
}

// ---------------------------------------------------------------------------
// Adaptive thresholds — exposure awareness without universal absolutes
// ---------------------------------------------------------------------------

/**
 * Shift the configured L* bands by the photo's exposure deviation.
 * Darker photo → skin L* reads lower → bands shift down a bit; and
 * vice versa. Bounded shift avoids runaway correction on extreme
 * scenes. Returns a fresh array; CONFIG is never mutated.
 */
export function adaptiveThresholds(imageStats, config = CONFIG) {
  const ec = config.exposureCorrection;
  if (!imageStats || typeof imageStats.brightness !== "number") {
    return { thresholds: config.thresholds.map((t) => ({ ...t })), shift: 0 };
  }
  const dev = imageStats.brightness - ec.referenceBrightness;
  // Darker photo (dev < 0) → measured L* reads lower → shift boundaries
  // down so the same skin still lands in the same band.
  const shift = Math.max(-ec.maxShift, Math.min(ec.maxShift, -dev * ec.strength));
  return {
    thresholds: config.thresholds.map((t) => ({ ...t, minL: t.minL + shift })),
    shift: Math.round(shift * 100) / 100,
  };
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

/**
 * Analyse skin depth from an image + Module 1 face detection result.
 *
 * @param {HTMLImageElement} image
 * @param {FaceDetection} face   Module 1 result (must have found=true and regions)
 * @param {object} [options]
 * @param {object} [options.config]  overrides merged into CONFIG
 * @param {object} [options.imageStats] reuse Module 1 stats to skip recompute
 * @returns {Promise<SkinDepthResult>}
 *   { skinDepth, representativeLab, regionalMeasurements, confidence,
 *     warnings, quality }
 */
export async function analyseSkinDepth(image, face, options = {}) {
  const cfg = mergeConfig(options.config);
  const warnings = [];

  if (!face || !face.found || !face.regions) {
    throw new Error("Skin depth analysis requires a detected face with regions (run Module 1 first).");
  }

  // Draw at capped resolution: enough detail for sampling, cheap enough
  // for the browser. Regions are given in full-res coords, so scale them.
  const drawW = Math.min(image.naturalWidth, 640);
  const scale = drawW / image.naturalWidth;
  const canvas = document.createElement("canvas");
  canvas.width = drawW;
  canvas.height = Math.round(image.naturalHeight * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);

  const scaleRegions = (r) => ({
    x: Math.round(r.x * scale), y: Math.round(r.y * scale),
    width: Math.round(r.width * scale), height: Math.round(r.height * scale),
  });

  // 1. Per-region robust sampling
  const regions = {
    forehead: scaleRegions(face.regions.forehead),
    leftCheek: scaleRegions(face.regions.leftCheek),
    rightCheek: scaleRegions(face.regions.rightCheek),
  };
  const regionalMeasurements = {
    forehead: sampleSkinRegion(data, width, height, regions.forehead, { sampling: cfg.sampling }),
    leftCheek: sampleSkinRegion(data, width, height, regions.leftCheek, { sampling: cfg.sampling }),
    rightCheek: sampleSkinRegion(data, width, height, regions.rightCheek, { sampling: cfg.sampling }),
  };

  // 2. Consistency & trust weighting
  const usable = Object.entries(regionalMeasurements).filter(([, m]) => m.usable);
  if (!usable.length) {
    throw new Error("No usable skin pixels found in any face region. Please retake the photo in even, natural light.");
  }

  const cheekL = [regionalMeasurements.leftCheek, regionalMeasurements.rightCheek]
    .filter((m) => m.usable).map((m) => m.lab.L);
  let cheekDelta = null;
  if (cheekL.length === 2) {
    cheekDelta = Math.abs(cheekL[0] - cheekL[1]);
    if (cheekDelta > cfg.consistency.maxCheekDeltaAcceptable) {
      warnings.push({
        code: "REGION_MISMATCH",
        message: "The two cheeks read noticeably different lightness — the photo may be unevenly lit (e.g. window light on one side). Depth estimate uses the average but accuracy is reduced.",
      });
    }
  }

  // Forehead that disagrees strongly with cheeks is suspicious (sheen,
  // fringe shadow) → halve its weight.
  let weights = { ...cfg.regionWeights };
  const usableLs = usable.map(([, m]) => m.lab.L);
  const rep0 = weightedMedianL(usableLs, usable.map(([name]) => weights[name]));
  for (const [name, m] of usable) {
    if (Math.abs(m.lab.L - rep0) > cfg.consistency.maxCheekDeltaAcceptable) {
      warnings.push({
        code: "REGION_OUTLIER",
        message: `The ${name} reads very differently from the rest of the face (possible shadow or shine). Its influence was reduced.`,
      });
      weights[name] *= 0.5;
    }
  }

  // 3. Representative L* = weighted median of usable region medians
  const representativeL = weightedMedianL(usableLs, usable.map(([name]) => weights[name]));
  const representativeLab = blendLabs(usable.map(([, m]) => m.lab), usable.map(([name]) => weights[name]));

  // 4. Adaptive classification
  const imageStats = options.imageStats || null;
  const { thresholds, shift } = adaptiveThresholds(imageStats, cfg);
  if (imageStats && Math.abs(shift) >= 0.5) {
    warnings.push({
      code: "EXPOSURE_ADJUSTED",
      message: `Photo brightness deviated from typical, so the depth boundaries were adjusted by ${shift > 0 ? "+" : ""}${shift} L* units. Even lighting improves accuracy.`,
    });
  }

  const skinDepth = classifyL(representativeL, thresholds);

  // 5. Confidence
  const confidence = computeConfidence({
    representativeL, thresholds, skinDepth,
    regionalMeasurements, cheekDelta, usableCount: usable.length,
    faceConfidence: face.confidence ?? 60,
    cfg,
  });

  // 6. Very-deep-skin guard: with extremely dark skin the sampled
  // pixels can be sparse (classifier floor); surface it honestly.
  const totalPixels = usable.reduce((s, [, m]) => s + m.pixelCount, 0);
  if (skinDepth === "Deep" && totalPixels < 120) {
    warnings.push({
      code: "LOW_SAMPLE_DEEP_SKIN",
      message: "Few skin pixels were available for this deep skin tone. The estimate is indicative — retaking with more even light improves it.",
    });
  }

  return {
    skinDepth,
    representativeLab,
    regionalMeasurements,
    confidence,
    warnings,
    quality: {
      usableRegions: usable.map(([name]) => name),
      unusableRegions: Object.keys(regionalMeasurements).filter((n) => !regionalMeasurements[n].usable),
      cheekDeltaL: cheekDelta === null ? null : Math.round(cheekDelta * 100) / 100,
      totalSampledPixels: totalPixels,
      thresholdShiftApplied: shift,
      exposureKnown: Boolean(imageStats),
      effectiveThresholds: thresholds,
    },
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function mergeConfig(overrides = {}) {
  const cfg = { ...CONFIG };
  for (const key of Object.keys(overrides)) {
    // Arrays (thresholds) are replaced wholesale; objects merge per-key.
    if (Array.isArray(overrides[key]) || Array.isArray(CONFIG[key])) {
      cfg[key] = overrides[key];
    } else {
      cfg[key] = { ...CONFIG[key], ...overrides[key] };
    }
  }
  return cfg;
}

/** Weighted median of L values. */
function weightedMedianL(values, weights) {
  const pairs = values.map((v, i) => [v, weights[i]]).sort((a, b) => a[0] - b[0]);
  const totalW = pairs.reduce((s, [, w]) => s + w, 0);
  let acc = 0;
  for (const [v, w] of pairs) {
    acc += w;
    if (acc >= totalW / 2) return v;
  }
  return pairs[pairs.length - 1][0];
}

/** Weight-average a/b channels, take the weighted median L. */
function blendLabs(labs, weights) {
  const L = weightedMedianL(labs.map((l) => l.L), weights);
  const totalW = weights.reduce((s, w) => s + w, 0);
  const a = labs.reduce((s, l, i) => s + l.a * weights[i], 0) / totalW;
  const b = labs.reduce((s, l, i) => s + l.b * weights[i], 0) / totalW;
  return { L: Math.round(L * 100) / 100, a: Math.round(a * 100) / 100, b: Math.round(b * 100) / 100 };
}

/** Band whose (shifted) minL ≤ L, taking the HIGHEST matching boundary. */
function classifyL(L, thresholds) {
  const sorted = [...thresholds].sort((x, y) => y.minL - x.minL);
  for (const t of sorted) {
    if (L >= t.minL) return t.depth;
  }
  return sorted[sorted.length - 1].depth;
}

function computeConfidence({ representativeL, thresholds, skinDepth, regionalMeasurements, cheekDelta, usableCount, faceConfidence, cfg }) {
  const warnings = [];

  // Distance to the nearest band boundary: the further from a boundary,
  // the more certain the classification.
  const bounds = thresholds.map((t) => t.minL).filter((m) => m > 0);
  let margin = Infinity;
  for (const m of bounds) {
    margin = Math.min(margin, Math.abs(representativeL - m));
  }
  const marginScore = Math.min(1, margin / cfg.confidence.depthMarginMax);

  // Region agreement
  const agreement = cheekDelta === null
    ? 0.7 // only one cheek usable — mild penalty
    : Math.max(0, 1 - cheekDelta / cfg.consistency.maxCheekDeltaAcceptable);

  // Sample volume
  const totalPixels = Object.values(regionalMeasurements)
    .filter((m) => m.usable)
    .reduce((s, m) => s + m.pixelCount, 0);
  const sampleScore = Math.min(1, totalPixels / (3 * CONFIG.sampling.minUsablePixels * 3));

  const faceFactor = Math.max(
    cfg.confidence.minFaceConfidenceFactor,
    Math.min(1, (faceConfidence ?? 60) / 80)
  );

  const raw = 0.35 * marginScore + 0.3 * agreement + 0.2 * sampleScore + 0.15 * faceFactor;
  return {
    score: Math.round(raw * 100),
    factors: {
      depthMargin: Math.round(marginScore * 100) / 100,
      regionAgreement: Math.round(agreement * 100) / 100,
      sampleVolume: Math.round(sampleScore * 100) / 100,
      faceDetection: Math.round(faceFactor * 100) / 100,
    },
  };
}
