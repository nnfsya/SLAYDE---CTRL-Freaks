// ─────────────────────────────────────────────────────────────
// SLAYDE AI · Foundation Brands Directory — DEMO DATA
// Member 3 (foundation database & product data extraction)
// integration point: replace the entries below with the real
// catalogue. Keep the object shapes.
//
// All descriptions, shade names, codes and hex swatches are
// ILLUSTRATIVE SAMPLES — not official product specifications,
// availability claims or verified matches.
// ─────────────────────────────────────────────────────────────

export const DIRECTORY_BRANDS = [
  {
    id: "maybelline",
    name: "Maybelline",
    tagline: "New York · accessible everyday makeup",
    blurb:
      "A demo entry for a widely available drugstore brand — shown here for catalogue layout purposes only.",
  },
  {
    id: "loreal",
    name: "L'Oréal Paris",
    tagline: "Parisian beauty science",
    blurb:
      "A demo entry for a global beauty house — catalogue placeholder, not an official listing.",
  },
  {
    id: "fenty",
    name: "Fenty Beauty",
    tagline: "Beauty for all",
    blurb:
      "A demo entry for a shade-inclusive brand — catalogue placeholder, not an official listing.",
  },
  {
    id: "mac",
    name: "MAC Cosmetics",
    tagline: "Professional artistry",
    blurb:
      "A demo entry for a professional artistry brand — catalogue placeholder, not an official listing.",
  },
  {
    id: "wardah",
    name: "Wardah",
    tagline: "Halal-certified Indonesian beauty",
    blurb:
      "A demo entry for a popular Southeast Asian brand — catalogue placeholder, not an official listing.",
  },
];

// Product catalogue with demonstration shade records.
// undertones / depths arrays drive the directory filters.
export const DIRECTORY_PRODUCTS = [
  {
    id: "mb-fitme",
    brandId: "maybelline",
    brandName: "Maybelline",
    name: "Fit Me Matte + Poreless",
    description:
      "Demo placeholder for a matte liquid foundation with a pore-blurring finish.",
    coverage: "Medium",
    finish: "Matte",
    shadeCount: 24,
    illustration: "🧴",
    tint: "#E8C5A5",
    shades: [
      { shadeName: "Warm Ivory", shadeCode: "120", hex: "#F1DCC4", undertone: "Warm", skinDepth: "Fair" },
      { shadeName: "Natural Beige", shadeCode: "210", hex: "#EDD0B8", undertone: "Neutral", skinDepth: "Light" },
      { shadeName: "Warm Nude", shadeCode: "220", hex: "#E8C5A5", undertone: "Warm", skinDepth: "Light" },
      { shadeName: "Golden Tan", shadeCode: "330", hex: "#D9A97E", undertone: "Warm", skinDepth: "Medium" },
      { shadeName: "Rich Caramel", shadeCode: "430", hex: "#BC8155", undertone: "Warm", skinDepth: "Tan" },
      { shadeName: "Cocoa Radiance", shadeCode: "530", hex: "#8B5E3C", undertone: "Warm", skinDepth: "Deep" },
    ],
  },
  {
    id: "mb-superstay",
    brandId: "maybelline",
    brandName: "Maybelline",
    name: "SuperStay Full Coverage",
    description:
      "Demo placeholder for a longwear full-coverage liquid foundation.",
    coverage: "Full",
    finish: "Matte",
    shadeCount: 16,
    illustration: "💫",
    tint: "#DDB28C",
    shades: [
      { shadeName: "Porcelain Ivory", shadeCode: "110", hex: "#F3DFD0", undertone: "Cool", skinDepth: "Fair" },
      { shadeName: "Rosy Ivory", shadeCode: "130", hex: "#F0D6C9", undertone: "Cool", skinDepth: "Light" },
      { shadeName: "True Beige", shadeCode: "310", hex: "#DDB28C", undertone: "Neutral", skinDepth: "Medium" },
      { shadeName: "Soft Amber", shadeCode: "410", hex: "#C68E66", undertone: "Neutral", skinDepth: "Tan" },
      { shadeName: "Deep Cool Espresso", shadeCode: "520", hex: "#7A4B38", undertone: "Cool", skinDepth: "Deep" },
    ],
  },
  {
    id: "lo-truematch",
    brandId: "loreal",
    brandName: "L'Oréal Paris",
    name: "True Match Super Blendable",
    description:
      "Demo placeholder for a tone-matching liquid foundation with a natural finish.",
    coverage: "Medium",
    finish: "Natural",
    shadeCount: 40,
    illustration: "🌹",
    tint: "#EDD0B8",
    shades: [
      { shadeName: "Cool Ivory", shadeCode: "1N2", hex: "#F2DACB", undertone: "Neutral", skinDepth: "Fair" },
      { shadeName: "Rosy Sand", shadeCode: "2C2", hex: "#EDC9B4", undertone: "Cool", skinDepth: "Light" },
      { shadeName: "Golden Beige", shadeCode: "3W2", hex: "#DFB492", undertone: "Warm", skinDepth: "Medium" },
      { shadeName: "Amber Honey", shadeCode: "6W", hex: "#C08A5A", undertone: "Warm", skinDepth: "Tan" },
      { shadeName: "Deep Cool Truffle", shadeCode: "9C", hex: "#6E4330", undertone: "Cool", skinDepth: "Deep" },
    ],
  },
  {
    id: "lo-infallible",
    brandId: "loreal",
    brandName: "L'Oréal Paris",
    name: "Infallible 24H Fresh Wear",
    description:
      "Demo placeholder for a fresh-wear longlasting liquid foundation.",
    coverage: "Full",
    finish: "Matte",
    shadeCount: 30,
    illustration: "⏳",
    tint: "#DFB49E",
    shades: [
      { shadeName: "Fresh Ivory", shadeCode: "110", hex: "#F1DBC9", undertone: "Neutral", skinDepth: "Fair" },
      { shadeName: "Golden Sand", shadeCode: "220", hex: "#E3BC96", undertone: "Warm", skinDepth: "Light" },
      { shadeName: "Honey Beige", shadeCode: "320", hex: "#D2A077", undertone: "Warm", skinDepth: "Medium" },
      { shadeName: "Chestnut", shadeCode: "450", hex: "#A67448", undertone: "Neutral", skinDepth: "Tan" },
      { shadeName: "Deep Mahogany", shadeCode: "540", hex: "#75462F", undertone: "Warm", skinDepth: "Deep" },
    ],
  },
  {
    id: "fy-profiltr",
    brandId: "fenty",
    brandName: "Fenty Beauty",
    name: "Pro Filt'r Soft Matte",
    description:
      "Demo placeholder for a soft-matte longwear foundation with an extended shade range.",
    coverage: "Full",
    finish: "Matte",
    shadeCount: 50,
    illustration: "✨",
    tint: "#C68E66",
    shades: [
      { shadeName: "Banana", shadeCode: "120", hex: "#F0D8B8", undertone: "Warm", skinDepth: "Fair" },
      { shadeName: "Petal", shadeCode: "180", hex: "#EFD1C4", undertone: "Cool", skinDepth: "Light" },
      { shadeName: "Mocha", shadeCode: "330", hex: "#C18A5C", undertone: "Warm", skinDepth: "Medium" },
      { shadeName: "Truffle", shadeCode: "410", hex: "#9C6A42", undertone: "Neutral", skinDepth: "Tan" },
      { shadeName: "Rich Mahogany", shadeCode: "480", hex: "#6B3F2A", undertone: "Cool", skinDepth: "Deep" },
    ],
  },
  {
    id: "fy-eaze",
    brandId: "fenty",
    brandName: "Fenty Beauty",
    name: "Eaze Drop Blurring Skin Tint",
    description:
      "Demo placeholder for a lightweight blurring skin tint with sheer coverage.",
    coverage: "Light",
    finish: "Natural",
    shadeCount: 25,
    illustration: "🫧",
    tint: "#D2A077",
    shades: [
      { shadeName: "Light 3", shadeCode: "03", hex: "#F0D9C2", undertone: "Neutral", skinDepth: "Light" },
      { shadeName: "Medium 9", shadeCode: "09", hex: "#D8A97E", undertone: "Warm", skinDepth: "Medium" },
      { shadeName: "Tan 14", shadeCode: "14", hex: "#B57F52", undertone: "Neutral", skinDepth: "Tan" },
      { shadeName: "Deep 20", shadeCode: "20", hex: "#71452C", undertone: "Neutral", skinDepth: "Deep" },
    ],
  },
  {
    id: "mac-studiofix",
    brandId: "mac",
    brandName: "MAC Cosmetics",
    name: "Studio Fix Fluid SPF 15",
    description:
      "Demo placeholder for an artistry matte foundation with a wide shade range.",
    coverage: "Full",
    finish: "Matte",
    shadeCount: 60,
    illustration: "💄",
    tint: "#DDB28C",
    shades: [
      { shadeName: "NW10", shadeCode: "NW10", hex: "#F2DBC8", undertone: "Cool", skinDepth: "Fair" },
      { shadeName: "NC20", shadeCode: "NC20", hex: "#EBCEA9", undertone: "Warm", skinDepth: "Light" },
      { shadeName: "NC35", shadeCode: "NC35", hex: "#D19A6B", undertone: "Warm", skinDepth: "Medium" },
      { shadeName: "NC45", shadeCode: "NC45", hex: "#A9714A", undertone: "Neutral", skinDepth: "Tan" },
      { shadeName: "NW58", shadeCode: "NW58", hex: "#6E4330", undertone: "Cool", skinDepth: "Deep" },
    ],
  },
  {
    id: "mac-radiance",
    brandId: "mac",
    brandName: "MAC Cosmetics",
    name: "Studio Radiance Face & Body",
    description:
      "Demo placeholder for a sheer radiant finish foundation.",
    coverage: "Light",
    finish: "Radiant",
    shadeCount: 22,
    illustration: "🌟",
    tint: "#EDC9B4",
    shades: [
      { shadeName: "C1", shadeCode: "C1", hex: "#F1D7C4", undertone: "Cool", skinDepth: "Fair" },
      { shadeName: "C4", shadeCode: "C4", hex: "#E3BCA0", undertone: "Cool", skinDepth: "Light" },
      { shadeName: "N6", shadeCode: "N6", hex: "#CE9B6E", undertone: "Neutral", skinDepth: "Medium" },
      { shadeName: "N9", shadeCode: "N9", hex: "#A56C44", undertone: "Neutral", skinDepth: "Tan" },
    ],
  },
  {
    id: "wd-exclusive",
    brandId: "wardah",
    brandName: "Wardah",
    name: "Exclusive Liquid Foundation",
    description:
      "Demo placeholder for an affordable everyday liquid foundation.",
    coverage: "Medium",
    finish: "Natural",
    shadeCount: 8,
    illustration: "🤍",
    tint: "#E8C5A5",
    shades: [
      { shadeName: "Light Beige", shadeCode: "01", hex: "#F0DCC4", undertone: "Neutral", skinDepth: "Light" },
      { shadeName: "Warm Sand", shadeCode: "02", hex: "#E5BF97", undertone: "Warm", skinDepth: "Light" },
      { shadeName: "Natural Tan", shadeCode: "03", hex: "#D5A276", undertone: "Warm", skinDepth: "Medium" },
      { shadeName: "Honey Brown", shadeCode: "04", hex: "#B27C4F", undertone: "Neutral", skinDepth: "Tan" },
    ],
  },
  {
    id: "wd-lightening",
    brandId: "wardah",
    brandName: "Wardah",
    name: "Lightening Two-Way Cake",
    description:
      "Demo placeholder for a two-way powder cake foundation.",
    coverage: "Medium",
    finish: "Matte",
    shadeCount: 6,
    illustration: "🪞",
    tint: "#EDD0B8",
    shades: [
      { shadeName: "Ivory", shadeCode: "01", hex: "#F1DFCB", undertone: "Neutral", skinDepth: "Fair" },
      { shadeName: "Beige Neutral", shadeCode: "02", hex: "#E7C7A4", undertone: "Neutral", skinDepth: "Light" },
      { shadeName: "Sandy Warm", shadeCode: "03", hex: "#D8A87C", undertone: "Warm", skinDepth: "Medium" },
    ],
  },
];

export const DIRECTORY_UNDERTONES = ["Warm", "Cool", "Neutral"];
export const DIRECTORY_DEPTHS = ["Fair", "Light", "Medium", "Tan", "Deep"];
