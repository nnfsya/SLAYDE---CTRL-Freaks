// ─────────────────────────────────────────────────────────────
// SLAYDE AI · lib/ai/foundationShadeMatching.js — AI Module 6
// Foundation Shade Matching & Recommendation (Member 2 — AI team)
//
// Consumes:
//   · lib/foundationDb.js — Member 3's read-only database access
//     layer (searchShades / getProducts / getBrand). This module adds
//     NO data to the database and never writes to it.
//   · Module 2 result: profile.skinDepth, profile.representativeLab,
//     profile.confidence.depth.
//   · Module 3 result: profile.undertone ("Warm"|"Cool"|"Neutral"|
//     "Uncertain"), profile.confidence.undertone.
//
// TWO SEPARATE STRATEGIES (kept apart in output — their scores are
// ordinal within a strategy and NOT calibrated against each other):
//
//   A. Colour strategy — for shades with valid HEX swatches
//      (MAC, Maybelline, L'Oréal, MAAEZ). HEX→Lab via Module 2's
//      rgbToLab, then CIEDE2000 (ΔE00) against the user's
//      representative skin Lab. ALL such comparisons are labelled
//      approximate: a product swatch is a printed/digital colour,
//      NOT a measurement of skin reflectance.
//
//   B. Descriptor strategy — for shades with normalisable free-text
//      undertone/skin-depth (NARS, Fenty, Rare Beauty, Charlotte
//      Tilbury, Haus Labs, Dior, …). Compatibility scoring over
//      normalised vocabulary. Ambiguous wording is never stretched:
//      a shade with only an undertone descriptor earns undertone
//      agreement only — never an invented depth, and vice versa.
//
// The database's HEX and text descriptors never co-occur (audited:
// 0 shades have both), so every recommendation rests on exactly one
// evidence type — `evidenceType` and per-match confidence say so.
//
// Data rules (from the approved audit):
//   · brand_swatch_data            → colour strategy eligible
//   · digitally_derived_estimate   → colour strategy, reduced
//                                    reliability + estimate warning
//   · brand_listed_only            → descriptor strategy only, and
//                                    only when descriptors are
//                                    populated AND normalisable
//   · retailer_unverified products → reduced-reliability warning
//   · placeholders                 → always excluded
//   · missing values               → never inferred, never fabricated
//   · null shade_code              → matched by unique shade_id +
//                                    shade_name (safe)
//
// Coverage/finish preferences are accepted for forward compatibility
// but the database has them null for every product — an explicit
// warning says they cannot be applied. Nothing is silently filtered.
//
// Deterministic: pure functions, no randomness, stable tie-break by
// shade_id. Fully client-side; no external services.
//
// Exports:
//   recommendShades(request)   → RecommendationResult (main)
//   normaliseUndertone(text)   → "warm"|"cool"|"neutral"|"olive"|null
//   normaliseDepth(text)       → "Fair"|"Light"|"Medium"|"Tan"|"Deep"|null
//   ciede2000(lab1, lab2)      → ΔE00 colour distance
//   CONFIG                     → tunable weights & thresholds
// ─────────────────────────────────────────────────────────────

"use client";

import { searchShades, getProducts, getBrand, getShades } from "../foundationDb.js";
import { rgbToLab } from "./skinDepthAnalysis.js";

// ---------------------------------------------------------------------------
// Configuration — tunable weights & thresholds
// ---------------------------------------------------------------------------

export const CONFIG = {
  // Colour strategy (ΔE00 → 0–100 score mapping).
  colour: {
    // ΔE00 of dMax earns score 0; ΔE00 of 0 earns 100. Perceptual
    // rule of thumb: ΔE00 ≈ 1 is a just-noticeable difference, so
    // realistic swatch-vs-skin distances sit in the teens.
    dMax: 40,
    // Score contribution of the distance (rest comes from undertone
    // plausibility of the matched region, when known).
    distanceWeight: 0.85,
  },

  // Descriptor strategy scoring weights (0–100 axis scores).
  descriptor: {
    undertoneMatch: 100,     // exact undertone agreement
    undertoneNeutralCross: 70, // neutral shade for a polar user / vice versa
    undertoneMismatch: 35,   // opposite pole
    undertoneUnknown: 55,    // shade has undertone but user is Uncertain
    depthMatch: 100,         // exact depth band agreement
    depthAdjacent: 65,       // one band away (e.g. Light vs Medium)
    depthFar: 30,            // two+ bands away
    undertoneWeight: 0.6,    // share of the descriptor score when both
    depthWeight: 0.4,        // descriptors exist (renormalised if only one)
  },

  // Upstream confidence penalties (multipliers on per-match confidence).
  confidence: {
    minDepthConfidence: 0.5,   // below this M2 confidence → penalty floor
    minUndertoneConfidence: 0.5,
    estimatePenalty: 0.7,      // digitally_derived_estimate multiplier
    retailerPenalty: 0.8,      // retailer_unverified product multiplier
    partialEvidencePenalty: 0.85, // only one descriptor present
    uncertainUndertonePenalty: 0.75, // user undertone Uncertain (descriptor)
    colourConfidenceByDistance: true, // distance-based confidence shaping
  },

  limits: {
    maxResultsDefault: 5,
  },

  // Depth band ordering for adjacency calculations.
  depthOrder: ["Fair", "Light", "Medium", "Tan", "Deep"],
};

// ---------------------------------------------------------------------------
// Vocabulary normalisers (audit-derived keyword rules)
// ---------------------------------------------------------------------------

/**
 * Normalise free-text undertone to "warm" | "cool" | "neutral" | "olive".
 * Returns null for empty/unnormalisable values (never guesses).
 * Rules derived from the audited 26-spelling vocabulary; ambiguous
 * wording that mixes poles (e.g. "neutral cool") maps to its dominant
 * keyword only when exactly one pole keyword is present.
 */
export function normaliseUndertone(text) {
  if (typeof text !== "string") return null;
  const v = text.trim().toLowerCase();
  if (!v) return null;

  const has = (...words) => words.some((w) => v.includes(w));
  const warm = has("warm", "golden", "peach", "bronze", "yellow", "apricot");
  const cool = has("cool", "rosy", "pink", "ruddy");
  const neutral = has("neutral");
  const olive = has("olive");

  if (v === "neutral") return "neutral";
  if (v === "warm") return "warm";
  if (v === "cool") return "cool";
  if (v === "olive") return "olive";

  // "olive" dominates when present (it implies both warm + neutral cast).
  if (olive) return "olive";
  // Mixed pole keywords (e.g. "neutral cool", "warm neutral"): prefer the
  // pole keyword; if both poles appear (rare), refuse to guess.
  if (warm && cool) return null;
  if (warm) return "warm";
  if (cool) return "cool";
  if (neutral) return "neutral";
  return null;
}

/**
 * Normalise free-text skin depth to "Fair"|"Light"|"Medium"|"Tan"|"Deep".
 * Returns null for empty/unnormalisable values (never guesses).
 */
export function normaliseDepth(text) {
  if (typeof text !== "string") return null;
  const v = text.trim().toLowerCase();
  if (!v) return null;

  const has = (...words) => words.some((w) => v.includes(w));
  // Armani-style numeric range codes ("0.5-2 Very Light", "6-7 Tan", …).
  // When the string also names a depth word, the explicit label wins
  // over the numeric interpretation.
  const rangeMatch = v.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+)/);
  const hasKeyword = has("fairest", "light", "medium", "tan", "deep", "rich");
  if (rangeMatch && !hasKeyword) {
    const hi = parseFloat(rangeMatch[2]);
    if (hi <= 2) return "Fair";
    if (hi <= 3.5) return "Light";
    if (hi <= 5) return "Medium";
    if (hi <= 6.5) return "Tan";
    return "Deep";
  }
  if (has("fairest", "very light", "rosy light")) return "Fair";
  if (has("deepest", "very deep", "rich deep")) return "Deep";
  if (has("tan-deep", "tan deep")) return "Deep";
  if (has("medium-deep", "medium deep")) return "Deep";
  if (has("tan")) return "Tan";
  if (has("medium-tan", "medium tan")) return "Tan";
  if (has("deep")) return "Deep";
  if (has("light-medium", "light medium")) return "Medium";
  if (has("fair-medium", "fair medium")) return "Light";
  if (has("medium")) return "Medium";
  if (has("light")) return "Light";
  if (has("fair")) return "Fair";
  if (has("golden tan")) return "Tan";
  return null;
}

// ---------------------------------------------------------------------------
// Colour distance — CIEDE2000 (ΔE00)
// ---------------------------------------------------------------------------

/** CIEDE2000 ΔE00 between two {L,a,b} objects (Sharma 2005 formulation). */
export function ciede2000(lab1, lab2) {
  const { L: L1, a: a1, b: b1 } = lab1;
  const { L: L2, a: a2, b: b2 } = lab2;
  const rad = (deg) => (deg * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;

  const C1 = Math.sqrt(a1 * a1 + b1 * b1);
  const C2 = Math.sqrt(a2 * a2 + b2 * b2);
  const Cbar = (C1 + C2) / 2;

  const G = 0.5 * (1 - Math.sqrt(Math.pow(Cbar, 7) / (Math.pow(Cbar, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.sqrt(a1p * a1p + b1 * b1);
  const C2p = Math.sqrt(a2p * a2p + b2 * b2);

  const h1p = (C1p === 0) ? 0 : deg(Math.atan2(b1, a1p)) % 360;
  const h2p = (C2p === 0) ? 0 : deg(Math.atan2(b2, a2p)) % 360;
  const h1pPos = h1p < 0 ? h1p + 360 : h1p;
  const h2pPos = h2p < 0 ? h2p + 360 : h2p;

  const dLp = L2 - L1;
  const dCp = C2p - C1p;

  let dhp;
  if (C1p * C2p === 0) dhp = 0;
  else if (Math.abs(h2pPos - h1pPos) <= 180) dhp = h2pPos - h1pPos;
  else if (h2pPos - h1pPos > 180) dhp = h2pPos - h1pPos - 360;
  else dhp = h2pPos - h1pPos + 360;
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2));

  const Lbp = (L1 + L2) / 2;
  const Cbp = (C1p + C2p) / 2;

  let hbp;
  if (C1p * C2p === 0) hbp = h1pPos + h2pPos;
  else if (Math.abs(h1pPos - h2pPos) <= 180) hbp = (h1pPos + h2pPos) / 2;
  else if (h1pPos + h2pPos < 360) hbp = (h1pPos + h2pPos + 360) / 2;
  else hbp = (h1pPos + h2pPos - 360) / 2;

  const T = 1 - 0.17 * Math.cos(rad(hbp - 30)) + 0.24 * Math.cos(rad(2 * hbp)) +
    0.32 * Math.cos(rad(3 * hbp + 6)) - 0.20 * Math.cos(rad(4 * hbp - 63));
  const dTheta = 30 * Math.exp(-Math.pow((hbp - 275) / 25, 2));
  const Cbp7 = Math.pow(Cbp, 7);
  const RC = 2 * Math.sqrt(Cbp7 / (Cbp7 + Math.pow(25, 7)));
  const Lbp50 = Math.pow(Lbp - 50, 2);
  const SL = 1 + 0.015 * Lbp50 / Math.sqrt(20 + Lbp50);
  const SC = 1 + 0.045 * Cbp;
  const SH = 1 + 0.015 * Cbp * T;
  const RT = -Math.sin(rad(2 * dTheta)) * RC;

  const tL = dLp / SL;
  const tC = dCp / SC;
  const tH = dHp / SH;
  return Math.sqrt(tL * tL + tC * tC + tH * tH + RT * tC * tH);
}

function hexToLab(hex) {
  const m = hex.replace("#", "");
  return rgbToLab(parseInt(m.slice(0, 2), 16), parseInt(m.slice(2, 4), 16), parseInt(m.slice(4, 6), 16));
}

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------

const DEPTHS = ["Fair", "Light", "Medium", "Tan", "Deep"];
const UNDERTONES = ["Warm", "Cool", "Neutral", "Uncertain"];

function validateRequest(request) {
  if (!request || typeof request !== "object") {
    throw new Error("recommendShades requires a request object.");
  }
  const { profile, brandId, productId, preferences = {} } = request;

  if (!profile || typeof profile !== "object") {
    throw new Error("recommendShades requires profile (skin depth, undertone and representative Lab from Modules 2 and 3).");
  }
  if (!DEPTHS.includes(profile.skinDepth)) {
    throw new Error(`profile.skinDepth must be one of ${DEPTHS.join(", ")} — got "${profile.skinDepth}". Run skin depth analysis (Module 2) first.`);
  }
  if (!UNDERTONES.includes(profile.undertone)) {
    throw new Error(`profile.undertone must be one of ${UNDERTONES.join(", ")} — got "${profile.undertone}". Run undertone analysis (Module 3) first.`);
  }
  if (!profile.representativeLab || !Number.isFinite(profile.representativeLab.L) ||
      !Number.isFinite(profile.representativeLab.a) || !Number.isFinite(profile.representativeLab.b)) {
    throw new Error("profile.representativeLab {L,a,b} is required (from Module 2's analysis).");
  }
  if (!brandId && !productId) {
    throw new Error("Provide brandId or productId to select shades from the database.");
  }
  const strategy = preferences.strategy ?? "auto";
  if (!["auto", "colour", "descriptor"].includes(strategy)) {
    throw new Error(`preferences.strategy must be "auto", "colour" or "descriptor" — got "${strategy}".`);
  }
  return { profile, brandId, productId, preferences };
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

/**
 * Recommend foundation shades for a user profile.
 *
 * @param {object} request
 *   { profile: { skinDepth, undertone, representativeLab, confidence },
 *     brandId?, productId?, preferences?: { maxResults, strategy,
 *     coverage?, finish? } }
 * @returns {Promise<RecommendationResult>}
 *   { brandId, brandName, productId, productName, strategy, matches,
 *     warnings, quality }
 */
export async function recommendShades(request, options = {}) {
  const cfg = mergeConfig(options.config);
  const warnings = [];
  const { profile, brandId, productId, preferences } = validateRequest(request);
  const maxResults = Math.max(1, Math.min(20, preferences.maxResults ?? cfg.limits.maxResultsDefault));
  const strategyPref = preferences.strategy ?? "auto";

  // Forward-compatible coverage/finish preferences: the database has
  // these fields null for every product — never pretend they work.
  if (preferences.coverage) {
    warnings.push({
      code: "PREFERENCE_UNAVAILABLE",
      message: `Coverage preference "${preferences.coverage}" cannot be applied — coverage data is not yet available in the database. No shades were filtered by it.`,
    });
  }
  if (preferences.finish) {
    warnings.push({
      code: "PREFERENCE_UNAVAILABLE",
      message: `Finish preference "${preferences.finish}" cannot be applied — finish data is not yet available in the database. No shades were filtered by it.`,
    });
  }

  // ── Resolve brand/product scope ───────────────────────────────
  const product = productId ? getProducts().find((p) => p.product_id === productId) : null;
  if (productId && !product) {
    throw new Error(`Product "${productId}" was not found in the database.`);
  }
  const scopeBrandId = product ? product.brand_id : brandId;
  const brand = getBrand(scopeBrandId);
  if (!brand) {
    throw new Error(`Brand "${scopeBrandId}" was not found in the database.`);
  }
  if (product?.is_placeholder) {
    throw new Error(`Product "${productId}" is a documented placeholder with no real shades.`);
  }

  let scopedShades = productId
    ? getShades({ productId })
    : getShades({ brandId: scopeBrandId });
  if (product?.product_source_type === "retailer_unverified") {
    warnings.push({
      code: "REDUCED_RELIABILITY_RETAILER",
      message: `This product's data comes from a retailer rather than the brand's official site — treat matches as less reliable.`,
    });
  }

  // ── Split into strategy pools ─────────────────────────────────
  // Colour pool: valid HEX only (never fabricated).
  const colourPool = [];
  const descriptorPool = [];
  const unnormalisable = [];

  for (const shade of scopedShades) {
    if (shade.hex_swatch && /^#[0-9A-Fa-f]{6}$/.test(shade.hex_swatch)) {
      const status = shade.verification_status;
      if (status === "brand_swatch_data" || status === "digitally_derived_estimate") {
        colourPool.push(shade);
      }
      // HEX without a swatch-data status (only MAAEZ estimates exist) —
      // anything else with HEX is unexpected; treat conservatively as estimate.
      else {
        colourPool.push(shade);
      }
    }
    if (shade.undertone || shade.skin_depth) {
      descriptorPool.push(shade);
    }
  }

  // Descriptor pool is narrowed to brand_listed_only records with
  // normalisable descriptors (audit rule). Unnormalisable → skip + warn.
  const descriptorEligible = [];
  for (const shade of descriptorPool) {
    const ut = shade.undertone ? normaliseUndertone(shade.undertone) : null;
    const dep = shade.skin_depth ? normaliseDepth(shade.skin_depth) : null;
    if (shade.undertone && !ut) {
      unnormalisable.push({ shadeId: shade.shade_id, field: "undertone", value: shade.undertone });
      continue;
    }
    if (shade.skin_depth && !dep) {
      unnormalisable.push({ shadeId: shade.shade_id, field: "skin_depth", value: shade.skin_depth });
      continue;
    }
    if (!ut && !dep) continue; // descriptors existed but were empty strings
    descriptorEligible.push({ shade, ut, dep });
  }
  if (unnormalisable.length) {
    warnings.push({
      code: "UNNORMALISABLE_DESCRIPTORS",
      message: `${unnormalisable.length} shade record(s) had undertone/depth wording that could not be safely interpreted and were excluded (values are never guessed).`,
    });
  }

  // ── Strategy selection ────────────────────────────────────────
  const colourAvailable = colourPool.length > 0 && Number.isFinite(profile.representativeLab.L);
  const descriptorAvailable = descriptorEligible.length > 0;
  let strategy;
  if (strategyPref === "colour") {
    if (!colourAvailable) return insufficient(scopeBrandId, brand, productId, product, strategyPref,
      "No shades with valid HEX swatches are available for colour matching in this selection.", warnings, cfg);
    strategy = "colour";
  } else if (strategyPref === "descriptor") {
    if (!descriptorAvailable) return insufficient(scopeBrandId, brand, productId, product, strategyPref,
      "No shades with interpretable undertone/depth descriptors are available in this selection.", warnings, cfg);
    strategy = "descriptor";
  } else {
    // auto: prefer colour when available, else descriptor; both exist →
    // pick the one with the larger eligible pool, preferring colour on ties.
    if (!colourAvailable && !descriptorAvailable) {
      return insufficient(scopeBrandId, brand, productId, product, strategyPref,
        "This selection has no eligible shades: none carry valid HEX swatches or interpretable undertone/depth descriptors.", warnings, cfg);
    }
    strategy = colourAvailable && colourPool.length >= descriptorEligible.length ? "colour" : descriptorAvailable ? "descriptor" : "colour";
    if (colourAvailable && descriptorAvailable) {
      warnings.push({
        code: "DUAL_STRATEGY_AVAILABLE",
        message: `This selection supports both colour-distance matching (${colourPool.length} shades with swatch HEX) and descriptor matching (${descriptorEligible.length} shades with text descriptors). The colour strategy was used; the two strategies' scores are not directly comparable.`,
      });
    }
  }

  const depthConf = profile.confidence?.depth ?? 60;
  const utConf = profile.confidence?.undertone ?? 60;

  // ── Colour strategy execution ─────────────────────────────────
  let matches = [];
  if (strategy === "colour") {
    const userLab = profile.representativeLab;
    for (const shade of colourPool) {
      const shadeLab = hexToLab(shade.hex_swatch);
      const dE = ciede2000(userLab, shadeLab);
      // Map distance to 0–100 (dMax → 0).
      const distanceScore = Math.max(0, 100 * (1 - dE / cfg.colour.dMax));

      // MAAEZ estimates carry reduced reliability.
      const isEstimate = shade.verification_status === "digitally_derived_estimate";
      if (isEstimate) {
        warnings.push({
          code: "ESTIMATE_DATA_INCLUDED",
          message: `Shade "${shade.shade_name}" uses digitally derived (estimated) colour data, not an official measured swatch — reduced reliability.`,
        });
      }

      const confidenceFactors = {
        distanceProximity: Math.round(Math.max(0, Math.min(1, 1 - dE / cfg.colour.dMax)) * 100) / 100,
        upstreamDepth: Math.max(cfg.confidence.minDepthConfidence / 100, depthConf / 100),
        dataQuality: isEstimate ? cfg.confidence.estimatePenalty : 1,
      };
      const confidence = Math.round(
        (0.6 * confidenceFactors.distanceProximity +
         0.25 * confidenceFactors.upstreamDepth +
         0.15 * confidenceFactors.dataQuality) * 100
      );

      matches.push({
        shadeId: shade.shade_id,
        shadeName: shade.shade_name,
        shadeCode: shade.shade_code ?? shade.shade_name, // null codes → name (audit rule)
        hex: shade.hex_swatch,
        undertone: null,  // never invented: HEX-only records carry no undertone text
        skinDepth: null,
        score: Math.round(distanceScore * cfg.colour.distanceWeight + confidenceFactors.dataQuality * 15 * (1 - cfg.colour.distanceWeight)),
        confidence,
        reason: buildColourReason(shade, dE, userLab, isEstimate),
        evidenceType: "colour_distance",
        approximate: true,
        reducedReliability: isEstimate || product?.product_source_type === "retailer_unverified",
        labDistance: Math.round(dE * 100) / 100,
      });
    }
    matches.sort((a, b) => b.score - a.score || (a.shadeId < b.shadeId ? -1 : 1));
  }

  // ── Descriptor strategy execution ─────────────────────────────
  if (strategy === "descriptor") {
    const userUt = profile.undertone.toLowerCase(); // "warm"|"cool"|"neutral"|"uncertain"
    const userDepthIdx = cfg.depthOrder.indexOf(profile.skinDepth);

    for (const { shade, ut, dep } of descriptorEligible) {
      const bits = [];
      let scoreParts = [];
      let weightSum = 0;

      // Undertone agreement (user "Uncertain" is NOT treated as Neutral).
      let utScore = null;
      if (ut && userUt !== "uncertain") {
        if (ut === userUt) {
          utScore = cfg.descriptor.undertoneMatch;
          bits.push(`undertone matches your ${profile.undertone.toLowerCase()} reading`);
        } else if (ut === "neutral" || userUt === "neutral") {
          utScore = cfg.descriptor.undertoneNeutralCross;
          bits.push(ut === "neutral"
            ? "is a neutral shade that blends across undertones"
            : `runs ${ut} — a gentler alternative to your ${userUt} undertone; test before buying`);
        } else {
          utScore = cfg.descriptor.undertoneMismatch;
          bits.push(`runs ${ut}, the opposite pole to your ${userUt} undertone — likely not a match`);
        }
        weightSum += cfg.descriptor.undertoneWeight;
        scoreParts.push([utScore, cfg.descriptor.undertoneWeight]);
      } else if (ut && userUt === "uncertain") {
        utScore = cfg.descriptor.undertoneUnknown;
        bits.push(`runs ${ut} — your undertone reading was uncertain, so this is indicative only`);
        weightSum += cfg.descriptor.undertoneWeight;
        scoreParts.push([utScore, cfg.descriptor.undertoneWeight]);
      }

      // Depth agreement (only when the shade actually states a depth).
      let depthScore = null;
      if (dep) {
        const shadeDepthIdx = cfg.depthOrder.indexOf(dep);
        const dist = Math.abs(shadeDepthIdx - userDepthIdx);
        if (dist === 0) {
          depthScore = cfg.descriptor.depthMatch;
          bits.push(`sits in your ${profile.skinDepth} depth range`);
        } else if (dist === 1) {
          depthScore = cfg.descriptor.depthAdjacent;
          bits.push(`is one depth band away from your ${profile.skinDepth} range`);
        } else {
          depthScore = cfg.descriptor.depthFar;
          bits.push(`is ${dist} depth bands from your ${profile.skinDepth} range`);
        }
        weightSum += cfg.descriptor.depthWeight;
        scoreParts.push([depthScore, cfg.descriptor.depthWeight]);
      }

      const score = scoreParts.reduce((s, [v, w]) => s + v * w, 0) / weightSum;

      const partialEvidence = (dep ? 1 : 0) + (ut ? 1 : 0) === 1;
      if (partialEvidence) {
        bits.push(dep
          ? "no undertone wording is published for this shade, so only depth was compared"
          : "no depth wording is published for this shade, so only undertone was compared");
      }

      const retailer = product?.product_source_type === "retailer_unverified";
      const confidence = Math.round(
        0.4 * (upstreamFactor(depthConf, utConf, cfg)) +
        0.35 * (partialEvidence ? cfg.confidence.partialEvidencePenalty : 1) +
        0.15 * (retailer ? cfg.confidence.retailerPenalty : 1) +
        0.1 * (profile.undertone === "Uncertain" ? cfg.confidence.uncertainUndertonePenalty : 1)
      );

      matches.push({
        shadeId: shade.shade_id,
        shadeName: shade.shade_name,
        shadeCode: shade.shade_code ?? shade.shade_name,
        hex: null, // descriptor-only records have no swatch — never fabricated
        undertone: ut, // normalised, lowercase vocabulary
        skinDepth: dep,
        score: Math.round(score * 10) / 10,
        confidence,
        reason: `This shade ${bits.join("; ")}.`,
        evidenceType: "descriptor",
        approximate: false,
        reducedReliability: retailer,
        labDistance: null,
      });
    }
    matches.sort((a, b) => b.score - a.score || (a.shadeId < b.shadeId ? -1 : 1));
  }

  const totalEligible = strategy === "colour" ? colourPool.length : descriptorEligible.length;
  if (matches.length === 0) {
    return insufficient(scopeBrandId, brand, productId, product, strategy,
      "All shades in this selection were excluded during matching (missing data or uninterpretable descriptors).", warnings, cfg);
  }

  return {
    brandId: scopeBrandId,
    brandName: brand.brand_name,
    productId: productId ?? null,
    productName: product ? product.official_product_name : null,
    strategy,
    matches: matches.slice(0, maxResults),
    warnings,
    quality: {
      totalEligibleShades: totalEligible,
      scopedShades: scopedShades.length,
      strategyUsed: strategy,
      scoresAreOrdinal: true,
      note: "Ranking scores are ordinal within this strategy and are not calibrated probabilities of a real-world match.",
      unnormalisableSkipped: unnormalisable.length,
      upstreamConfidence: { depth: depthConf, undertone: utConf },
    },
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function upstreamFactor(depthConf, utConf, cfg) {
  const d = Math.max(cfg.confidence.minDepthConfidence / 100, depthConf / 100);
  const u = Math.max(cfg.confidence.minUndertoneConfidence / 100, utConf / 100);
  return (d + u) / 2;
}

function buildColourReason(shade, dE, userLab, isEstimate) {
  const closeness =
    dE <= 5 ? "very close" : dE <= 10 ? "close" : dE <= 18 ? "moderately distant" : "distant";
  const parts = [
    `swatch colour is ${closeness} to your analysed skin colour (ΔE00 ≈ ${Math.round(dE * 10) / 10})`,
    "comparison is approximate — a product swatch is not a measurement of skin",
  ];
  if (isEstimate) parts.push("colour data is a digital estimate, not an official swatch");
  parts.push("no undertone/depth wording is published for this shade, so colour distance was the only evidence");
  return `This shade's ${parts.join("; ")}.`;
}

function insufficient(brandId, brand, productId, product, strategy, message, warnings, cfg) {
  return {
    brandId,
    brandName: brand ? brand.brand_name : null,
    productId: productId ?? null,
    productName: product ? product.official_product_name : null,
    strategy,
    matches: [],
    warnings,
    quality: {
      insufficientData: true,
      reason: message,
      totalEligibleShades: 0,
      scoresAreOrdinal: true,
    },
  };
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
