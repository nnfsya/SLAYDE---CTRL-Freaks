// ─────────────────────────────────────────────────────────────
// SLAYDE AI · lib/ai/paletteRecommendation.js — AI Module 5
// Personal Colour Palette Recommendation (Member 2 — AI team)
//
// Consumes Module 4's result (seasonAnalysis.js):
//   { season: "Spring"|"Summer"|"Autumn"|"Winter"|"Uncertain",
//     confidence, characteristics, alternativeSeason, ... }
//
// Produces a structured seasonal palette organised into four
// recommendation categories — hijab, clothing, lipstick, makeup —
// each entry carrying colour name, HEX code, category and a short
// explanation. A seasonal narrative explains WHY the colours fit.
//
// Uncertain season handling (requirement 9): when Module 4 returns
// "Uncertain", the module does NOT present any seasonal palette as a
// personal match. It returns a neutral, exploratory palette (universally
// flattering colours across temperature), every entry is flagged
// exploratory: true, and a warning tells the user why.
//
// The seasonal dataset (CONFIG.palettes) is a configurable reference —
// swap or extend entries as data; the code never hard-codes colours.
//
// All HEX values are validated at build time of the result
// (strict #RRGGBB check) — invalid entries are dropped and warned
// about rather than emitted (requirement 7).
//
// Deterministic: pure functions over static data, no randomness,
// no dates, no globals mutated. Fully client-side.
//
// Exports:
//   isValidHex(hex)                     → strict #RRGGBB validation
//   recommendPalette(seasonResult, options?) → PaletteResult (main)
//   CONFIG                              → dataset & tunables
// ─────────────────────────────────────────────────────────────

"use client";

// ---------------------------------------------------------------------------
// Configuration — the seasonal colour reference dataset
// ---------------------------------------------------------------------------

// Category codes used across entries. Category mapping is data-driven:
// each entry declares exactly one category; the result groups by it.
export const CATEGORIES = ["hijab", "clothing", "lipstick", "makeup"];

export const CONFIG = {
  palettes: {
    Spring: {
      narrative:
        "Spring palettes are bright, warm and fresh — colours with golden warmth and clear, luminous saturation. Your season reads warm-toned and light, so clear warm hues near your face keep the natural glow going; muted or dusty colours would dull it.",
      entries: [
        { name: "Soft Peach", hex: "#FFAB91", category: "hijab", explanation: "A warm clear peach that echoes golden undertones without washing you out." },
        { name: "Warm Coral", hex: "#FF8A65", category: "hijab", explanation: "Vivid coral brings out the brightness of Spring skin." },
        { name: "Golden Beige", hex: "#E6C79C", category: "hijab", explanation: "Your neutral — warm, light and easy to pair." },
        { name: "Fresh Mint", hex: "#A5D6A7", category: "clothing", explanation: "A clear light green that keeps the fresh Spring glow." },
        { name: "Butter Yellow", hex: "#FFF176", category: "clothing", explanation: "Bright warm yellow mirrors Spring luminosity." },
        { name: "Warm Denim", hex: "#7FA8C9", category: "clothing", explanation: "A light warm-leaning blue for everyday balance." },
        { name: "Peach Pink", hex: "#F48FB1", category: "lipstick", explanation: "A warm clear pink that follows your natural lip tone." },
        { name: "Apricot", hex: "#FFB74D", category: "lipstick", explanation: "Golden-apricot warmth brightens the whole face." },
        { name: "Golden Highlighter", hex: "#F9D9A6", category: "makeup", explanation: "Champagne-gold glow complements warm undertones." },
        { name: "Warm Bronze", hex: "#B07B4F", category: "makeup", explanation: "Bronze tones deepen without turning muddy." },
      ],
    },
    Summer: {
      narrative:
        "Summer palettes are cool, soft and gentle — muted colours with a blue undertone. Your season reads cool-toned and light, so dusty, blended shades flatter you; strong neon or golden-orange colours would overpower the natural softness.",
      entries: [
        { name: "Dusty Rose", hex: "#E1A7B4", category: "hijab", explanation: "A muted rose that blends with cool softness." },
        { name: "Lavender", hex: "#C5B3E6", category: "hijab", explanation: "Cool lilac adds gentle elegance without harshness." },
        { name: "Powder Blue", hex: "#A9C4E8", category: "hijab", explanation: "Soft blue echoes the cool undertone." },
        { name: "Rose Beige", hex: "#E8CFC8", category: "clothing", explanation: "Your neutral — cool, soft and endlessly wearable." },
        { name: "Sage Grey", hex: "#B7C4BD", category: "clothing", explanation: "A muted grey-green that stays quiet and blended." },
        { name: "Soft Plum", hex: "#8E6A8E", category: "clothing", explanation: "Gentle plum adds depth while staying muted." },
        { name: "Rose Pink", hex: "#D88C9C", category: "lipstick", explanation: "A cool soft pink that respects the natural lip tone." },
        { name: "Mauve", hex: "#B38AA0", category: "lipstick", explanation: "Muted mauve adds polish without starkness." },
        { name: "Cool Pink Blush", hex: "#E8B4C0", category: "makeup", explanation: "A light cool-pink blush keeps the soft look." },
        { name: "Taupe", hex: "#A99487", category: "makeup", explanation: "Grey-taupe shadows blend into cool colouring." },
      ],
    },
    Autumn: {
      narrative:
        "Autumn palettes are rich, warm and earthy — deep golden warmth and muted richness. Your season reads warm-toned and deeper, so earthy tones look intentional; icy pastels and stark black would fight the natural depth.",
      entries: [
        { name: "Terracotta", hex: "#C96F4A", category: "hijab", explanation: "Earthy terracotta amplifies golden warmth." },
        { name: "Olive", hex: "#8A8B5C", category: "hijab", explanation: "Soft olive is effortless for daily wear." },
        { name: "Camel", hex: "#C8A273", category: "hijab", explanation: "A warm classic neutral for Autumn depth." },
        { name: "Rust", hex: "#B25B34", category: "clothing", explanation: "Deep rust carries the earthy warmth near your face." },
        { name: "Forest Green", hex: "#5B6D4F", category: "clothing", explanation: "Muted forest green grounds the warm palette." },
        { name: "Cream", hex: "#F2E3C6", category: "clothing", explanation: "Warm cream replaces stark white softly." },
        { name: "Brick Red", hex: "#9E4B34", category: "lipstick", explanation: "Warm brick red follows the depth of your colouring." },
        { name: "Terracotta Brown", hex: "#A96A4E", category: "lipstick", explanation: "A brown-red that stays earthy, never cool." },
        { name: "Copper", hex: "#B46B45", category: "makeup", explanation: "Copper eyeshadow glows with golden undertones." },
        { name: "Peachy Brown Blush", hex: "#C68B6B", category: "makeup", explanation: "Warm peach-brown blush blends naturally." },
      ],
    },
    Winter: {
      narrative:
        "Winter palettes are bold, cool and striking — crisp, deep and icy colours that hold their own against high contrast. Your season reads cool-toned and deep (or high-contrast), so saturated cool shades look powerful; muted earth tones would dull the striking edge.",
      entries: [
        { name: "Burgundy", hex: "#7C2B4B", category: "hijab", explanation: "Deep burgundy matches the natural depth." },
        { name: "Emerald", hex: "#0E7C61", category: "hijab", explanation: "Crisp emerald plays to the cool contrast." },
        { name: "Royal Navy", hex: "#274472", category: "hijab", explanation: "Deep navy is a striking cool staple." },
        { name: "Pure White", hex: "#F8F8F8", category: "clothing", explanation: "Crisp white sharpens high-contrast colouring." },
        { name: "Charcoal", hex: "#3B3B40", category: "clothing", explanation: "Charcoal gives depth without muddiness." },
        { name: "Icy Pink", hex: "#E75480", category: "clothing", explanation: "A cool statement pink for contrast dressing." },
        { name: "Classic Red", hex: "#C0294B", category: "lipstick", explanation: "Blue-red is the signature Winter lip." },
        { name: "Berry", hex: "#8E3255", category: "lipstick", explanation: "Deep berry follows the natural depth." },
        { name: "Cool Pink Blush", hex: "#D96C8A", category: "makeup", explanation: "Cool pink blush keeps the crisp look." },
        { name: "Silver-Grey Shadow", hex: "#9AA0A8", category: "makeup", explanation: "Cool silver-grey shadow complements the contrast." },
      ],
    },
    // Exploratory palette for Uncertain seasons (requirement 9):
    // universally wearable colours spanning both temperature poles.
    // Every entry gets exploratory: true — never presented as a match.
    Uncertain: {
      narrative:
        "Your season could not be determined confidently, so this is an exploratory palette rather than a personal match. It gathers universally wearable colours from both warm and cool temperature ranges — try them near your face and notice which ones make your skin look clearer. A new selfie in bright, natural daylight will unlock your true seasonal palette.",
      entries: [
        { name: "Soft Blush", hex: "#E8C4C4", category: "hijab", explanation: "A neutral-warm blush that suits most complexions." },
        { name: "Dove Grey", hex: "#B8BCC0", category: "hijab", explanation: "A balanced grey neutral, neither warm nor cool." },
        { name: "Soft Navy", hex: "#4A5B7A", category: "hijab", explanation: "A gentle navy that works across temperatures." },
        { name: "Cream", hex: "#F2E9DC", category: "clothing", explanation: "Soft cream is safer than stark white for most skin." },
        { name: "Slate Blue", hex: "#6B7E94", category: "clothing", explanation: "A muted mid-blue flatters both undertones." },
        { name: "Mauve Grey", hex: "#A39399", category: "clothing", explanation: "A balanced rose-grey between the poles." },
        { name: "Rosewood", hex: "#B96A75", category: "lipstick", explanation: "A balanced rose lip between warm and cool." },
        { name: "Soft Brick", hex: "#A85B51", category: "lipstick", explanation: "A gentle brick tone that rarely clashes." },
        { name: "Neutral Beige Blush", hex: "#D4AE96", category: "makeup", explanation: "A beige-based blush suits both undertones." },
        { name: "Soft Brown Shadow", hex: "#9B8271", category: "makeup", explanation: "A balanced brown shadow that blends easily." },
      ],
    },
  },

  // Minimum entries required per category for a complete palette.
  minEntriesPerCategory: 2,
};

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/** Strict #RRGGBB hex validation. */
export function isValidHex(hex) {
  return typeof hex === "string" && /^#[0-9A-Fa-f]{6}$/.test(hex);
}

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

/**
 * Build the personal palette recommendation from Module 4's result.
 *
 * @param {object} seasonResult  Module 4 output ({ season, confidence, ... })
 * @param {object} [options] { config?: overrides }
 * @returns {PaletteResult}
 *   { season, palette, categories, colourNames, hexCodes, explanations,
 *     warnings, quality }
 *
 * Shape of `palette`:
 *   { narrative, categories: { hijab: [...], clothing: [...],
 *     lipstick: [...], makeup: [...] } } — each entry:
 *   { name, hex, category, explanation, exploratory? }
 */
export function recommendPalette(seasonResult, options = {}) {
  const cfg = mergeConfig(options.config);
  const warnings = [];

  if (!seasonResult || typeof seasonResult.season === "undefined") {
    throw new Error("Palette recommendation requires Module 4's season result ({ season, ... }).");
  }

  const season = seasonResult.season;
  const knownSeason = ["Spring", "Summer", "Autumn", "Winter"].includes(season);
  const isUncertain = season === "Uncertain";

  if (!knownSeason && !isUncertain) {
    throw new Error(`Unknown season "${season}". Expected Spring, Summer, Autumn, Winter or Uncertain.`);
  }

  const confidence = typeof seasonResult.confidence === "number" ? seasonResult.confidence : null;
  if (confidence !== null && confidence < 40) {
    warnings.push({
      code: "LOW_SEASON_CONFIDENCE",
      message: `The season classification had low confidence (${confidence}%). Treat this palette as a starting point, not a verdict.`,
    });
  }
  if (seasonResult.alternativeSeason) {
    warnings.push({
      code: "CLOSE_ALTERNATIVE",
      message: `"${seasonResult.alternativeSeason}" scored close behind "${season}" — colours from that palette may also suit you.`,
    });
  }

  // Select the dataset (Uncertain → exploratory palette).
  const dataset = cfg.palettes[isUncertain ? "Uncertain" : season];
  if (!dataset || !Array.isArray(dataset.entries)) {
    throw new Error(`No palette dataset found for season "${season}".`);
  }

  // Validate HEX values — drop invalid entries, never emit them (req 7).
  const validEntries = [];
  for (const entry of dataset.entries) {
    if (!isValidHex(entry.hex)) {
      warnings.push({
        code: "INVALID_HEX_DROPPED",
        message: `Colour "${entry.name}" had an invalid HEX value (${entry.hex}) and was excluded.`,
      });
      continue;
    }
    if (!CATEGORIES.includes(entry.category)) {
      warnings.push({
        code: "UNKNOWN_CATEGORY_DROPPED",
        message: `Colour "${entry.name}" had an unknown category (${entry.category}) and was excluded.`,
      });
      continue;
    }
    validEntries.push(entry);
  }

  // Group by category (deterministic: dataset order preserved).
  const grouped = {};
  for (const cat of CATEGORIES) {
    grouped[cat] = [];
  }
  for (const entry of validEntries) {
    const item = { ...entry };
    if (isUncertain) item.exploratory = true;
    grouped[entry.category].push(item);
  }

  for (const cat of CATEGORIES) {
    if (grouped[cat].length < cfg.minEntriesPerCategory) {
      warnings.push({
        code: "SPARSE_CATEGORY",
        message: `The ${cat} category has fewer than ${cfg.minEntriesPerCategory} colours in this palette.`,
      });
    }
  }

  // Flat lists (requirement: colourNames, hexCodes, explanations).
  const colourNames = validEntries.map((e) => e.name);
  const hexCodes = validEntries.map((e) => e.hex);
  const explanations = validEntries.map((e) => e.explanation);

  return {
    season: isUncertain ? "Uncertain" : season,
    palette: {
      narrative: dataset.narrative,
      categories: grouped,
    },
    categories: CATEGORIES.filter((c) => grouped[c].length > 0),
    colourNames,
    hexCodes,
    explanations,
    warnings,
    quality: {
      exploratory: isUncertain,
      confidence: confidence,
      alternativeSeason: seasonResult.alternativeSeason ?? null,
      totalColours: validEntries.length,
      droppedColours: dataset.entries.length - validEntries.length,
      perCategoryCount: Object.fromEntries(CATEGORIES.map((c) => [c, grouped[c].length])),
      datasetVersion: "1.0",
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
