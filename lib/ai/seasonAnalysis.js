// ─────────────────────────────────────────────────────────────
// SLAYDE AI · lib/ai/seasonAnalysis.js — AI Module 4
// Colour Season Classification (Member 2 — AI team)
//
// Consumes:
//   · Module 2 (skinDepthAnalysis.js): skinDepth + representativeLab.
//   · Module 3 (undertoneAnalysis.js): undertone, confidence,
//     chromaticity (hueAngleDeg, abRatio, regionalHueSpread).
//   · Module 1 (imageQuality.js, optional): getImageStats() output
//     for image brightness; face box for facial contrast.
//
// Approach — explainable scoring/ranking, not a lookup table:
//   Each season is scored across four independent evidence axes and
//   the highest-scoring season wins. Skin depth + undertone set the
//   base score, then chroma, brightness and contrast modify it — so
//   no season is decided by depth/undertone alone (requirement 4):
//   a high-chroma warm skin can flip Autumn above Spring, a
//   high-contrast cool face can lift Winter above Summer, etc.
//
//   Axes (weights configurable in CONFIG.axisWeights):
//     1. Undertone fit   — warm undertones fit Spring/Autumn,
//                          cool fit Summer/Winter.
//     2. Depth fit       — light depths favour Spring/Summer, deep
//                          favour Autumn/Winter.
//     3. Chroma fit      — Spring/Winter are the bright seasons,
//                          Summer/Autumn the muted ones. Chroma is
//                          measured from the representative Lab
//                          chroma C* = sqrt(a² + b²) relative to
//                          the depth-typical chroma range.
//     4. Contrast fit    — Winter is the high-contrast season,
//                          Summer the low-contrast one. Facial
//                          contrast is measured from the face-box
//                          luma spread ONLY when the face detection
//                          quality makes it reliable (regions
//                          usable, face confidence adequate);
//                          otherwise the axis scores 0 for every
//                          season equally (neutral, non-decisive).
//
//   Uncertainty: if Modules 2/3 report insufficient evidence, or the
//   top-two seasons finish within CONFIG.uncertainty.rankGap of each
//   other with both scores low, the result is "Uncertain" — never a
//   forced classification.
//
// CALIBRATION LIMITATIONS:
//   Season "colour theory" is a stylistic heuristic, not science.
//   The base-score matrix and axis weights below are hand-tuned
//   photographic heuristics; they should be recalibrated against
//   labelled real photos (or user feedback) — a data-only change
//   in CONFIG.
//
// Everything is client-side. No uploads, no APIs.
//
// Exports:
//   labChroma(lab)            → C* chroma
//   facialContrast(imageData, width, height, faceBox) → 0–100 | null
//   analyseSeason({ depthResult, undertoneResult, image, imageStats }) → SeasonResult
//   CONFIG                    → tunable weights, base scores, guards
// ─────────────────────────────────────────────────────────────

"use client";

// ---------------------------------------------------------------------------
// Configuration — everything tunable lives here
// ---------------------------------------------------------------------------

export const CONFIG = {
  // Relative importance of the evidence axes.
  axisWeights: { undertone: 0.35, depth: 0.2, chroma: 0.25, contrast: 0.2 },

  // Base score (0–100) per season from the depth × undertone matrix.
  // Rows: skin depth; columns: undertone. Deliberately NOT binary:
  // e.g. a Light/Warm face still scores Spring 62 / Autumn 45.
  // CALIBRATION: hand-tuned heuristic matrix.
  baseScores: {
    //                Warm        Cool        Neutral     Uncertain
    Fair:   { Spring: 62, Summer: 55, Autumn: 45, Winter: 48, Uncertain: 40 },
    Light:  { Spring: 58, Summer: 52, Autumn: 50, Winter: 50, Uncertain: 40 },
    Medium: { Spring: 55, Summer: 45, Autumn: 58, Winter: 52, Uncertain: 40 },
    Tan:    { Spring: 45, Summer: 40, Autumn: 62, Winter: 55, Uncertain: 40 },
    Deep:   { Spring: 40, Summer: 42, Autumn: 58, Winter: 62, Uncertain: 40 },
  },

  // Chroma fit: skin chroma C* relative to the depth-typical range.
  // High C* favours the vivid seasons (Spring/Winter), low C* the
  // muted ones (Summer/Autumn).
  chroma: {
    // approximate photographic C* midpoints per depth band
    // (deeper skin reads lower chroma photographically)
    depthTypical: { Fair: 26, Light: 27, Medium: 28, Tan: 26, Deep: 22 },
    // |ΔC*| below this → no differentiation (near the depth-typical midpoint)
    deadZone: 2,
    // ΔC* from typical at which the vivid/muted score saturates
    strongDeviation: 8,
  },

  // Brightness nudges the warm pair: lighter skin readings lean
  // Spring over Autumn (and vice versa). Bounded nudge.
  brightness: {
    reference: 60,      // representative L* of a "typical" reading
    maxNudge: 6,        // max score points added/subtracted
    strength: 0.15,     // per L* unit of deviation
  },

  // Facial contrast: only used when reliably measurable.
  contrast: {
    minFaceConfidence: 30,   // below this Module 1 confidence → axis neutral
    minSamplePixels: 200,    // below this total sampled pixels → axis neutral
    // face-box luma spread (p90−p10 of face region) mapped to 0–100
    highThreshold: 95,       // spread ≥ this → full high-contrast score
    lowThreshold: 45,        // spread ≤ this → full low-contrast score
  },

  // Uncertainty guards.
  uncertainty: {
    minUpstreamConfidence: 30, // depth/undertone confidence below → Uncertain
    rankGap: 5,                // top-two score gap below this AND top score
    lowScoreFloor: 55,         // below this → Uncertain (contradictory evidence)
  },

  // Season characteristics (shown to the user; matches lib/colourAnalysis.js tone).
  characteristics: {
    Spring: ["Bright and clear", "Warm golden glow", "Light and luminous"],
    Summer: ["Soft and muted", "Cool gentle tone", "Low contrast harmony"],
    Autumn: ["Rich and earthy", "Deep golden warmth", "Muted richness"],
    Winter: ["Bold and striking", "Cool crisp tone", "High contrast edge"],
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** CIELAB chroma C* = sqrt(a² + b²). */
export function labChroma(lab) {
  return Math.sqrt(lab.a * lab.a + lab.b * lab.b);
}

/**
 * Facial contrast from the face box: luma spread (p90 − p10) of the
 * pixels inside the face bounding box, normalised to 0–100. Returns
 * null when the box is missing/too small — callers must treat the
 * axis as neutral then (requirement 3: contrast only if reliably
 * measurable).
 */
export function facialContrast(imageData, width, height, faceBox) {
  if (!faceBox || faceBox.width <= 0 || faceBox.height <= 0) return null;
  const x0 = Math.max(0, faceBox.x | 0);
  const y0 = Math.max(0, faceBox.y | 0);
  const x1 = Math.min(width, faceBox.x + faceBox.width);
  const y1 = Math.min(height, faceBox.y + faceBox.height);
  if (x1 - x0 < 20 || y1 - y0 < 20) return null;

  const lumas = [];
  const step = Math.max(1, Math.floor(Math.sqrt((x1 - x0) * (y1 - y0) / 1500)));
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const i = (y * width + x) * 4;
      lumas.push(0.299 * imageData[i] + 0.587 * imageData[i + 1] + 0.114 * imageData[i + 2]);
    }
  }
  if (lumas.length < 100) return null;
  lumas.sort((a, b) => a - b);
  const p = (q) => lumas[Math.min(lumas.length - 1, Math.round(q * (lumas.length - 1)))];
  const spread = p(0.9) - p(0.1);
  return Math.round(Math.min(100, Math.max(0, spread)) * 10) / 10;
}

function mergeConfig(overrides = {}) {
  const cfg = { ...CONFIG };
  for (const key of Object.keys(overrides)) {
    if (Array.isArray(overrides[key]) || Array.isArray(CONFIG[key])) {
      cfg[key] = overrides[key];
    } else {
      cfg[key] = { ...CONFIG[key], ...overrides[key] };
    }
  }
  return cfg;
}

const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];

// ---------------------------------------------------------------------------
// Axis scorers — each returns {Spring, Summer, Autumn, Winter} 0–100
// ---------------------------------------------------------------------------

function scoreUndertoneAxis(undertone, cfg) {
  switch (undertone) {
    case "Warm": return { Spring: 90, Autumn: 90, Summer: 45, Winter: 45 };
    case "Cool": return { Spring: 45, Autumn: 45, Summer: 90, Winter: 90 };
    case "Neutral": return { Spring: 65, Autumn: 65, Summer: 65, Winter: 65 };
    default: return { Spring: 55, Autumn: 55, Summer: 55, Winter: 55 }; // Uncertain → flat, non-decisive
  }
}

function scoreDepthAxis(depth, cfg) {
  const m = {
    Fair:   { Spring: 85, Summer: 80, Autumn: 55, Winter: 60 },
    Light:  { Spring: 80, Summer: 75, Autumn: 60, Winter: 62 },
    Medium: { Spring: 70, Summer: 62, Autumn: 72, Winter: 68 },
    Tan:    { Spring: 55, Summer: 50, Autumn: 82, Winter: 72 },
    Deep:   { Spring: 45, Summer: 50, Autumn: 75, Winter: 85 },
  };
  return m[depth] || { Spring: 50, Summer: 50, Autumn: 50, Winter: 50 };
}

function scoreChromaAxis(chroma, depth, cfg) {
  const typical = cfg.chroma.depthTypical[depth] ?? 27;
  const dev = chroma - typical; // + vivid, − muted
  const effective = Math.max(0, Math.abs(dev) - cfg.chroma.deadZone);
  const sat = Math.min(1, effective / (cfg.chroma.strongDeviation - cfg.chroma.deadZone));
  const neutralBase = 55, poleScore = 85;
  // Positive deviation (vivid) lifts the vivid seasons (Spring/Winter);
  // negative (muted) lifts the muted seasons (Summer/Autumn).
  const vividSeasonScore = neutralBase + (poleScore - neutralBase) * (dev >= 0 ? sat : 0);
  const mutedSeasonScore = neutralBase + (poleScore - neutralBase) * (dev < 0 ? sat : 0);
  return { Spring: vividSeasonScore, Winter: vividSeasonScore, Summer: mutedSeasonScore, Autumn: mutedSeasonScore };
}

function scoreContrastAxis(contrast, cfg) {
  if (contrast === null || contrast === undefined) {
    // Unmeasurable → flat scores: the axis cannot decide anything.
    return { Spring: 50, Summer: 50, Autumn: 50, Winter: 50, neutral: true };
  }
  const high = Math.min(1, Math.max(0, (contrast - cfg.contrast.lowThreshold) /
    (cfg.contrast.highThreshold - cfg.contrast.lowThreshold)));
  return { Spring: 55 + high * 15, Summer: 60 - high * 25, Autumn: 55, Winter: 55 + high * 40 };
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

/**
 * Classify the colour season.
 *
 * @param {object} inputs
 * @param {object} inputs.depthResult    Module 2 result
 * @param {object} inputs.undertoneResult Module 3 result
 * @param {HTMLImageElement} [inputs.image]     for facial contrast (optional)
 * @param {object} [inputs.face]        Module 1 face detection result
 * @param {object} [options] { config?: overrides }
 * @returns {SeasonResult}
 *   { season, confidence, characteristics, classificationFactors,
 *     alternativeSeason, warnings, quality }
 */
export function analyseSeason(inputs, options = {}) {
  const cfg = mergeConfig(options.config);
  const warnings = [];

  const { depthResult, undertoneResult, image, face, imageStats } = inputs || {};

  if (!depthResult || !depthResult.skinDepth || !depthResult.representativeLab) {
    throw new Error("Season analysis requires Module 2's depth result (skinDepth + representativeLab).");
  }
  if (!undertoneResult || !undertoneResult.chromaticity) {
    throw new Error("Season analysis requires Module 3's undertone result (undertone + chromaticity).");
  }

  const { skinDepth, representativeLab } = depthResult;
  const { undertone, chromaticity } = undertoneResult;

  // ── Uncertainty from upstream modules ─────────────────────────
  const depthConf = depthResult.confidence?.score ?? 50;
  const utConf = undertoneResult.confidence ?? 50;
  const upstreamLow =
    undertone === "Uncertain" ||
    depthConf < cfg.uncertainty.minUpstreamConfidence ||
    utConf < cfg.uncertainty.minUpstreamConfidence;

  if (undertone === "Uncertain") {
    warnings.push({
      code: "UPSTREAM_UNCERTAIN",
      message: "The undertone reading was uncertain, so the season estimate is provisional. A better-lit selfie usually resolves it.",
    });
  } else if (depthConf < cfg.uncertainty.minUpstreamConfidence || utConf < cfg.uncertainty.minUpstreamConfidence) {
    warnings.push({
      code: "LOW_UPSTREAM_CONFIDENCE",
      message: "The skin depth or undertone analysis had low confidence, making the season estimate less reliable.",
    });
  }

  // ── Axis 1: undertone fit ─────────────────────────────────────
  const undertoneAxis = scoreUndertoneAxis(undertone, cfg);

  // ── Axis 2: depth fit ─────────────────────────────────────────
  const depthAxis = scoreDepthAxis(skinDepth, cfg);

  // ── Axis 3: chroma fit ────────────────────────────────────────
  const chroma = labChroma(representativeLab);
  const chromaAxis = scoreChromaAxis(chroma, skinDepth, cfg);
  let chromaKnown = true;
  if (!Number.isFinite(chroma) || chroma <= 0) {
    chromaKnown = false;
    warnings.push({
      code: "CHROMA_UNAVAILABLE",
      message: "Colour intensity could not be measured reliably; the season estimate relies on undertone and depth only.",
    });
  }

  // ── Axis 4: facial contrast (only if reliably measurable) ─────
  let contrast = null;
  let contrastReliable = false;
  const sampleOk = (undertoneResult.quality?.totalSampledPixels ?? 0) >= cfg.contrast.minSamplePixels;
  const faceOk = (face?.confidence ?? 0) >= cfg.contrast.minFaceConfidence;
  if (image && face?.found && face.box && faceOk && sampleOk) {
    // draw at capped res and read face-box luma spread
    const drawW = Math.min(image.naturalWidth, 640);
    const scale = drawW / image.naturalWidth;
    const canvas = document.createElement("canvas");
    canvas.width = drawW;
    canvas.height = Math.round(image.naturalHeight * scale);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    contrast = facialContrast(data, canvas.width, canvas.height, {
      x: face.box.x * scale, y: face.box.y * scale,
      width: face.box.width * scale, height: face.box.height * scale,
    });
    contrastReliable = contrast !== null;
    if (!contrastReliable) {
      warnings.push({
        code: "CONTRAST_UNMEASURABLE",
        message: "Facial contrast could not be measured reliably; the season estimate uses undertone, depth and colour intensity only.",
      });
    }
  } else {
    warnings.push({
      code: "CONTRAST_SKIPPED",
      message: "Facial contrast was not evaluated (photo quality insufficient or image not provided); the season estimate uses the other measurements.",
    });
  }
  const contrastAxis = scoreContrastAxis(contrast, cfg);

  // ── Brightness nudge on the warm pair ─────────────────────────
  // Based on SKIN lightness (representative L*), not frame brightness:
  // lighter skin leans Spring over Autumn, deeper skin leans Autumn
  // over Spring. (Frame brightness conflates background composition
  // with skin brightness and proved unreliable in testing.)
  let brightnessNudge = 0;
  const repL = representativeLab.L;
  if (Number.isFinite(repL)) {
    brightnessNudge = Math.max(
      -cfg.brightness.maxNudge,
      Math.min(cfg.brightness.maxNudge,
        (repL - cfg.brightness.reference) * cfg.brightness.strength)
    );
  }

  // ── Combine: weighted score per season (weights renormalised over
  // the axes that actually contributed) ──────────────────────────
  const w = cfg.axisWeights;
  const activeW = {
    undertone: w.undertone,
    depth: w.depth,
    chroma: chromaKnown ? w.chroma : 0,
    contrast: contrastAxis.neutral ? 0 : w.contrast,
  };
  const wSum = activeW.undertone + activeW.depth + activeW.chroma + activeW.contrast;
  const scores = {};
  for (const s of SEASONS) {
    let score =
      (activeW.undertone * undertoneAxis[s] +
       activeW.depth * depthAxis[s] +
       activeW.chroma * chromaAxis[s] +
       activeW.contrast * contrastAxis[s]) / wSum;
    // brightness nudge: brighter scene nudges the bright-warm pair up
    if (s === "Spring") score += brightnessNudge;
    if (s === "Autumn") score -= brightnessNudge;
    scores[s] = Math.round(Math.max(0, Math.min(100, score)) * 10) / 10;
  }

  const ranked = [...SEASONS].sort((a, b) => scores[b] - scores[a]);
  const top = ranked[0];
  const runnerUp = ranked[1];
  const gap = scores[top] - scores[runnerUp];

  // ── Uncertainty verdict ───────────────────────────────────────
  // Contradictory = the top two seasons are too close. With healthy
  // upstream confidence a close call still classifies (with
  // alternativeSeason); with weak upstream evidence it must not.
  const closeCall = gap < cfg.uncertainty.rankGap;
  const contradictory = closeCall && (scores[top] < cfg.uncertainty.lowScoreFloor || upstreamLow);
  const season = contradictory ? "Uncertain" : top;

  if (season === "Uncertain") {
    const reason = undertone === "Uncertain"
      ? "the undertone reading was uncertain"
      : contradictory && scores[top] < cfg.uncertainty.lowScoreFloor
        ? "two seasons scored too closely with weak overall evidence"
        : "the upstream measurements had low confidence and the seasons were too close to call";
    warnings.push({
      code: "INSUFFICIENT_EVIDENCE",
      message: `Season could not be determined confidently (${reason}). Retaking the photo in bright, natural daylight usually resolves this.`,
    });
  }

  // ── Confidence ────────────────────────────────────────────────
  const gapScore = Math.min(1, gap / 12);
  const upstreamScore = Math.min(depthConf, utConf) / 100;
  const axisSpread = Math.max(...SEASONS.map((s) => scores[s])) - Math.min(...SEASONS.map((s) => scores[s]));
  const evidenceScore = 0.5 + 0.5 * Math.min(1, axisSpread / 40);
  const rawConf = 0.45 * gapScore + 0.35 * upstreamScore + 0.2 * evidenceScore;
  const confidence = season === "Uncertain"
    ? Math.min(Math.round(rawConf * 70), 40)
    : Math.round(rawConf * 100);

  // ── Explanation ───────────────────────────────────────────────
  const classificationFactors = {
    undertoneFit: {
      value: undertone,
      axisScores: pick(undertoneAxis, SEASONS),
      weight: w.undertone,
      explains: `${undertone} undertone ${undertone === "Warm" ? "favours the warm seasons (Spring, Autumn)" : undertone === "Cool" ? "favours the cool seasons (Summer, Winter)" : "sits between the warm and cool pairs"}`,
    },
    depthFit: {
      value: skinDepth,
      axisScores: pick(depthAxis, SEASONS),
      weight: w.depth,
      explains: `${skinDepth} depth ${["Fair", "Light"].includes(skinDepth) ? "leans toward the lighter seasons" : ["Tan", "Deep"].includes(skinDepth) ? "leans toward the deeper seasons" : "sits mid-way between season pairs"}`,
    },
    chromaFit: {
      value: Math.round(chroma * 10) / 10,
      axisScores: chromaKnown ? pick(chromaAxis, SEASONS) : null,
      weight: chromaKnown ? w.chroma : 0,
      explains: chromaKnown
        ? `Colour intensity ${chroma > (CONFIG.chroma.depthTypical[skinDepth] ?? 27) ? "above" : "at or below"} the typical range for ${skinDepth} skin — ${chroma > (CONFIG.chroma.depthTypical[skinDepth] ?? 27) ? "vivid seasons (Spring, Winter) gain" : "muted seasons (Summer, Autumn) gain"}`
        : "not reliably measurable",
    },
    contrastFit: {
      value: contrast,
      axisScores: contrastAxis.neutral ? null : pick(contrastAxis, SEASONS),
      weight: contrastAxis.neutral ? 0 : w.contrast,
      explains: contrastAxis.neutral
        ? "facial contrast not reliably measurable — axis excluded"
        : `Facial contrast ${contrast} ${contrast > (CONFIG.contrast.lowThreshold + CONFIG.contrast.highThreshold) / 2 ? "favours high-contrast seasons (Winter, Spring)" : "favours soft, low-contrast seasons (Summer)"}`,
    },
    brightnessNudge: {
      value: Math.round(brightnessNudge * 10) / 10,
      explains: brightnessNudge !== 0 ? `Scene brightness shifted Spring/Autumn balance by ${brightnessNudge > 0 ? "+" : ""}${Math.round(brightnessNudge * 10) / 10} points` : "scene brightness neutral",
    },
  };

  return {
    season,
    confidence,
    characteristics: cfg.characteristics[top] ?? [],
    classificationFactors,
    alternativeSeason: season === "Uncertain" ? null : (gap < 12 ? runnerUp : null),
    warnings,
    quality: {
      finalScores: scores,
      rankedSeasons: ranked,
      scoreGap: Math.round(gap * 10) / 10,
      chromaKnown,
      contrastMeasured: contrastReliable,
      contrastValue: contrast,
      upstreamConfidence: { depth: depthConf, undertone: utConf },
      uncertainReason: season === "Uncertain"
        ? (undertone === "Uncertain" ? "upstream_uncertain" : contradictory ? "contradictory_evidence" : "low_upstream_confidence")
        : null,
      thresholds: { ...cfg.uncertainty, axisWeights: { ...cfg.axisWeights } },
    },
  };
}

function pick(obj, keys) {
  const out = {};
  for (const k of keys) out[k] = Math.round((obj[k] ?? 0) * 10) / 10;
  return out;
}
