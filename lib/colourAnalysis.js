// ─────────────────────────────────────────────────────────────
// SLAYDE AI · Colour Analysis data structures & palettes
// Member 2 (AI) integration point: the frontend expects a
// ColourAnalysisResult object exactly matching the interface
// below. Generate it with demoColourResult() until the real
// MediaPipe/OpenCV engine is connected.
// ─────────────────────────────────────────────────────────────

export const SKIN_DEPTHS = ["Fair", "Light", "Medium", "Tan", "Deep"];
export const UNDERTONES = ["Warm", "Cool", "Neutral"];
export const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];

/**
 * @typedef {Object} ColourAnalysisResult
 * @property {"Fair"|"Light"|"Medium"|"Tan"|"Deep"} skinDepth
 * @property {"Warm"|"Cool"|"Neutral"} undertone
 * @property {"Spring"|"Summer"|"Autumn"|"Winter"} season
 * @property {number} confidence          0–100
 * @property {string[]} characteristics  e.g. ["Bright and clear", ...]
 * @property {{name:string, hex:string}[]} palette
 * @property {{title:string, items:string[]}[]} suggestions
 */

export const SEASON_DATA = {
  Spring: {
    tagline: "Bright, warm and fresh",
    description:
      "Your features are light and glowing with warm golden undertones. Fresh, clear colours make you shine.",
    palette: [
      { name: "Peach", hex: "#FFAB91" },
      { name: "Coral", hex: "#FF8A65" },
      { name: "Warm Pink", hex: "#F48FB1" },
      { name: "Light Yellow", hex: "#FFF176" },
      { name: "Golden Beige", hex: "#E6C79C" },
      { name: "Mint Green", hex: "#A5D6A7" },
    ],
    suggestions: [
      {
        title: "Hijab Colour Suggestions",
        items: [
          "Soft peach and apricot chiffons",
          "Warm coral for everyday wear",
          "Cream and golden beige neutrals",
          "Light mint or sage accents",
        ],
      },
      {
        title: "Clothing Suggestions",
        items: [
          "Fresh pastels — think warm pink and buttery yellow",
          "Denim light-wash with coral tops",
          "Avoid deep, muted colours that weigh you down",
        ],
      },
      {
        title: "Lipstick & Makeup",
        items: [
          "Peach and warm coral lipsticks",
          "Golden or champagne highlighter",
          "Bronze and warm brown eyeshadows",
        ],
      },
      {
        title: "Styling Recommendations",
        items: [
          "Go for warm gold jewellery over silver",
          "Layer light, bright tones near your face",
          "Keep contrast soft and glowing",
        ],
      },
    ],
  },
  Summer: {
    tagline: "Cool, soft and gentle",
    description:
      "Your features are soft and cool-toned. Muted, dusty colours with a blue undertone flatter you beautifully.",
    palette: [
      { name: "Dusty Pink", hex: "#E1A7B4" },
      { name: "Lavender", hex: "#C5B3E6" },
      { name: "Soft Blue", hex: "#A9C4E8" },
      { name: "Mauve", hex: "#B38AA0" },
      { name: "Powder Grey", hex: "#CFD4DC" },
      { name: "Rose Beige", hex: "#E8CFC8" },
    ],
    suggestions: [
      {
        title: "Hijab Colour Suggestions",
        items: [
          "Dusty rose and mauve georgettes",
          "Lavender and lilac for soft elegance",
          "Powder blue and grey-blue tones",
          "Rose beige as your neutral",
        ],
      },
      {
        title: "Clothing Suggestions",
        items: [
          "Soft, muted tones — nothing harsh or neon",
          "Dusty pink with soft denim or grey",
          "Avoid strong oranges and yellows",
        ],
      },
      {
        title: "Lipstick & Makeup",
        items: [
          "Rose pink and mauve lipsticks",
          "Cool pink blush, light hand",
          "Taupe, grey-pink and soft plum eyeshadows",
        ],
      },
      {
        title: "Styling Recommendations",
        items: [
          "Silver, rose gold and pearl jewellery",
          "Tone-on-tone soft layering",
          "Keep the overall look gentle and blended",
        ],
      },
    ],
  },
  Autumn: {
    tagline: "Rich, warm and earthy",
    description:
      "Your features glow with deep golden warmth. Rich, earthy colours bring out your natural radiance.",
    palette: [
      { name: "Terracotta", hex: "#C96F4A" },
      { name: "Olive", hex: "#8A8B5C" },
      { name: "Camel", hex: "#C8A273" },
      { name: "Warm Brown", hex: "#8B5E3C" },
      { name: "Rust", hex: "#B25B34" },
      { name: "Deep Teal", hex: "#3E6B6A" },
    ],
    suggestions: [
      {
        title: "Hijab Colour Suggestions",
        items: [
          "Terracotta and rust pashminas",
          "Olive and khaki for effortless daily wear",
          "Camel and caramel classics",
          "Warm brown as your versatile neutral",
        ],
      },
      {
        title: "Clothing Suggestions",
        items: [
          "Earthy tones — rust, mustard, forest green",
          "Camel coat with cream knits",
          "Avoid icy pastels and stark black",
        ],
      },
      {
        title: "Lipstick & Makeup",
        items: [
          "Terracotta and brick red lipsticks",
          "Warm bronze and copper eyeshadows",
          "Peachy-brown blush",
        ],
      },
      {
        title: "Styling Recommendations",
        items: [
          "Gold and bronze jewellery",
          "Rich textures — leather, wool, suede",
          "Build outfits around warm, layered earth tones",
        ],
      },
    ],
  },
  Winter: {
    tagline: "Bold, cool and striking",
    description:
      "Your features are high-contrast and cool-toned. Crisp, deep and icy colours give you that striking edge.",
    palette: [
      { name: "Burgundy", hex: "#7C2B4B" },
      { name: "Emerald", hex: "#0E7C61" },
      { name: "Navy", hex: "#274472" },
      { name: "Cool Pink", hex: "#E75480" },
      { name: "Pure White", hex: "#F8F8F8" },
      { name: "Charcoal", hex: "#3B3B40" },
    ],
    suggestions: [
      {
        title: "Hijab Colour Suggestions",
        items: [
          "Deep burgundy and wine silks",
          "Emerald and royal navy",
          "Crisp white and charcoal for contrast",
          "Cool pink as your statement accent",
        ],
      },
      {
        title: "Clothing Suggestions",
        items: [
          "High-contrast looks — navy with white",
          "Burgundy statement coats and dresses",
          "Avoid muted earth tones that dull you",
        ],
      },
      {
        title: "Lipstick & Makeup",
        items: [
          "Classic red and berry lipsticks",
          "Smokey charcoal or silver eyeshadow",
          "Cool pink or plum blush",
        ],
      },
      {
        title: "Styling Recommendations",
        items: [
          "Silver, platinum and diamond-style jewellery",
          "Bold monochrome pairings",
          "Own the drama — crisp, clean lines",
        ],
      },
    ],
  },
};

export const DEPTH_INFO = {
  Fair: { note: "Very light skin that burns easily", swatch: "#F6E3D7" },
  Light: { note: "Light skin with a soft glow", swatch: "#EDD0B8" },
  Medium: { note: "Balanced beige with warmth", swatch: "#D9A97E" },
  Tan: { note: "Rich golden-bronze tone", swatch: "#B97D50" },
  Deep: { note: "Deep, beautiful rich tone", swatch: "#7A4B2E" },
};

export const UNDERTONE_INFO = {
  Warm: { note: "Golden, peachy or yellow hints", swatch: "#E8B98A" },
  Cool: { note: "Pink, red or blue hints", swatch: "#E3B2BC" },
  Neutral: { note: "A balanced mix of both", swatch: "#DCBCA8" },
};

// ─────────────────────────────────────────────────────────────
// DEMO MODE — deterministic pseudo-analysis from the image bytes.
// Member 2: REPLACE THIS FUNCTION with the real MediaPipe/OpenCV
// pipeline that returns the same ColourAnalysisResult shape.
// ─────────────────────────────────────────────────────────────
export async function demoAnalysePhoto(file) {
  // Derive a stable seed from the file so the demo feels "smart"
  const buf = await file.arrayBuffer();
  let sum = 0;
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 1024) sum += bytes[i];
  const pick = (arr, salt) => arr[sum % (arr.length - salt) + salt];

  const depth = pick(SKIN_DEPTHS, 0);
  const undertone = pick(UNDERTONES, 0);
  const seasonByUndertone = {
    Warm: ["Spring", "Autumn"],
    Cool: ["Summer", "Winter"],
    Neutral: ["Spring", "Summer", "Autumn", "Winter"],
  };
  const season = pick(seasonByUndertone[undertone], 0);
  const data = SEASON_DATA[season];

  return {
    skinDepth: depth,
    undertone,
    season,
    confidence: 72 + (sum % 20), // 72–91 %
    characteristics: [
      `${depth} skin depth with ${undertone.toLowerCase()} undertones`,
      data.tagline,
      `${season} colour season`,
    ],
    palette: data.palette,
    suggestions: data.suggestions,
  };
}
