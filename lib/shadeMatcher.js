// ─────────────────────────────────────────────────────────────
// SLAYDE AI · Foundation Shade Matcher — demo data & contracts
// Member 3 (database & matching algorithm) integration points:
//
//  1. BRANDS / DEMO_CATALOGUE  → replace with the real foundation
//     database. Keep the object shapes below.
//  2. demoMatchShades()        → replace with the real matching
//     algorithm. It must return ShadeMatch[] in the same shape.
//
// All shades here are ILLUSTRATIVE DEMO entries — not official
// product specifications and not verified matches.
// ─────────────────────────────────────────────────────────────

export const BRANDS = [
  { id: "maybelline", name: "Maybelline", tagline: "Fit Me & SuperStay", accent: "#EFA9BE" },
  { id: "loreal", name: "L'Oréal Paris", tagline: "True Match", accent: "#C9A0B0" },
  { id: "fenty", name: "Fenty Beauty", tagline: "Pro Filt'r", accent: "#B98B9E" },
  { id: "mac", name: "MAC Cosmetics", tagline: "Studio Fix", accent: "#A87C90" },
  { id: "wardah", name: "Wardah", tagline: "Exclusive & Lightening", accent: "#D9A6B5" },
];

export const PRODUCTS = {
  maybelline: [
    { id: "mb-fitme", name: "Fit Me Matte + Poreless", finish: "Matte", shades: 24 },
    { id: "mb-superstay", name: "SuperStay Full Coverage", finish: "Full", shades: 16 },
  ],
  loreal: [
    { id: "lo-truematch", name: "True Match Super Blendable", finish: "Natural", shades: 40 },
    { id: "lo-infallible", name: "Infallible 24H Fresh Wear", finish: "Matte", shades: 30 },
  ],
  fenty: [
    { id: "fy-profiltr", name: "Pro Filt'r Soft Matte", finish: "Matte", shades: 50 },
    { id: "fy-eaze", name: "Eaze Drop Blurring Skin Tint", finish: "Natural", shades: 25 },
  ],
  mac: [
    { id: "mac-studiofix", name: "Studio Fix Fluid SPF 15", finish: "Matte", shades: 60 },
    { id: "mac-studio Radiance", name: "Studio Radiance Face & Body", finish: "Radiant", shades: 22 },
  ],
  wardah: [
    { id: "wd-exclusive", name: "Exclusive Liquid Foundation", finish: "Natural", shades: 8 },
    { id: "wd-lightening", name: "Lightening Two-Way Cake", finish: "Matte", shades: 6 },
  ],
};

export const COVERAGE_OPTIONS = ["Light", "Medium", "Full"];
export const FINISH_OPTIONS = ["Matte", "Natural", "Radiant"];

/**
 * @typedef {Object} ShadeMatch
 * @property {string} shadeName        e.g. "Warm Nude"
 * @property {string} shadeCode        e.g. "220"
 * @property {string} hex              swatch colour (illustrative)
 * @property {"Warm"|"Cool"|"Neutral"} undertone
 * @property {"Fair"|"Light"|"Medium"|"Tan"|"Deep"} skinDepth
 * @property {number} score            0–100 compatibility
 * @property {string} reason           why this shade was recommended
 */

/** @typedef {{brandId:string, brandName:string, productId:string, productName:string, matches:ShadeMatch[]}} RecommendationSet */

// ── DEMO shade pool (illustrative colours & names only) ─────────
const DEMO_SHADES = [
  { shadeName: "Porcelain Ivory", shadeCode: "110", hex: "#F3DFD0", undertone: "Cool", skinDepth: "Fair" },
  { shadeName: "Warm Ivory", shadeCode: "120", hex: "#F1DCC4", undertone: "Warm", skinDepth: "Fair" },
  { shadeName: "Natural Beige", shadeCode: "210", hex: "#EDD0B8", undertone: "Neutral", skinDepth: "Light" },
  { shadeName: "Warm Nude", shadeCode: "220", hex: "#E8C5A5", undertone: "Warm", skinDepth: "Light" },
  { shadeName: "Rosy Ivory", shadeCode: "130", hex: "#F0D6C9", undertone: "Cool", skinDepth: "Light" },
  { shadeName: "Golden Tan", shadeCode: "330", hex: "#D9A97E", undertone: "Warm", skinDepth: "Medium" },
  { shadeName: "True Beige", shadeCode: "310", hex: "#DDB28C", undertone: "Neutral", skinDepth: "Medium" },
  { shadeName: "Cool Sand", shadeCode: "320", hex: "#DFB49E", undertone: "Cool", skinDepth: "Medium" },
  { shadeName: "Rich Caramel", shadeCode: "430", hex: "#BC8155", undertone: "Warm", skinDepth: "Tan" },
  { shadeName: "Soft Amber", shadeCode: "410", hex: "#C68E66", undertone: "Neutral", skinDepth: "Tan" },
  { shadeName: "Cocoa Radiance", shadeCode: "530", hex: "#8B5E3C", undertone: "Warm", skinDepth: "Deep" },
  { shadeName: "Deep Cool Espresso", shadeCode: "520", hex: "#7A4B38", undertone: "Cool", skinDepth: "Deep" },
];

// ─────────────────────────────────────────────────────────────
// DEMO MODE — pseudo matching for the frontend demo.
// Member 3: REPLACE this function with the real matching engine.
// Input : { profile, brandId, productId, coverage, finish }
// Output: RecommendationSet (same shape as below)
// ─────────────────────────────────────────────────────────────
export async function demoMatchShades({ profile, brandId, productId, coverage, finish }) {
  const brand = BRANDS.find((b) => b.id === brandId);
  const product = PRODUCTS[brandId]?.find((p) => p.id === productId);
  if (!brand || !product) throw new Error("Brand or product not found");

  const undertoneRank = (u) =>
    u === profile.undertone ? 2 : profile.undertone === "Neutral" || u === "Neutral" ? 1 : 0;
  const depthRank = (d) =>
    d === profile.skinDepth ? 2 : 0;

  const scored = DEMO_SHADES.map((s, i) => {
    const ut = undertoneRank(s.undertone);
    const dp = depthRank(s.skinDepth);
    let score = 55 + ut * 15 + dp * 12 + ((i * 7) % 6); // 55–97 deterministic
    if (score > 97) score = 97;
    const bits = [];
    if (ut === 2) bits.push(`matches your ${profile.undertone.toLowerCase()} undertone`);
    else if (ut === 1) bits.push("is a neutral shade that blends easily");
    else bits.push(`runs ${s.undertone.toLowerCase()} — test before buying`);
    if (dp === 2) bits.push(`sits in your ${profile.skinDepth.toLowerCase()} depth range`);
    if (coverage) bits.push(`${coverage.toLowerCase()} coverage preference pairs well with a ${product.finish.toLowerCase()} finish formula`);
    return { ...s, score, reason: `This shade ${bits.join(" and ")}.` };
  });

  const matches = scored.sort((a, b) => b.score - a.score);

  return {
    brandId,
    brandName: brand.name,
    productId,
    productName: product.name,
    matches,
  };
}
