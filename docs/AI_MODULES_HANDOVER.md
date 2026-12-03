# SLAYDE AI — Member 2 AI Modules Handover

**Author:** Member 2 (AI team) · **Date:** 2026-12-03 · **Status:** All six modules implemented and tested. Frontend integration NOT started (belongs to Members 1 and 3).

This document is the technical handover for the six AI modules in `lib/ai/`. Every signature, structure and example below was extracted from the actual source code — nothing is invented. The AI modules are fully isolated from the frontend and from Member 3's database; no integration has been performed.

---

## 1. Module overview

| # | File | Responsibility | Status |
|---|---|---|---|
| 1 | `lib/ai/imageQuality.js` | Image quality validation (brightness, exposure, sharpness, lighting) + client-side face detection with forehead/cheek analysis regions | ✅ 39/39* |
| 2 | `lib/ai/skinDepthAnalysis.js` | Skin depth estimation (Fair/Light/Medium/Tan/Deep) from face regions via CIELAB, with adaptive exposure correction | ✅ 34/34 |
| 3 | `lib/ai/undertoneAnalysis.js` | Undertone estimation (Warm/Cool/Neutral/Uncertain) from hue-angle analysis with ITA° as supporting evidence | ✅ 32/32 |
| 4 | `lib/ai/seasonAnalysis.js` | Colour season classification (Spring/Summer/Autumn/Winter/Uncertain) via a four-axis explainable scoring system | ✅ 26/26 |
| 5 | `lib/ai/paletteRecommendation.js` | Seasonal palette recommendation (hijab/clothing/lipstick/makeup) from a configurable dataset, with exploratory fallback for Uncertain seasons | ✅ 34/34 |
| 6 | `lib/ai/foundationShadeMatching.js` | Foundation shade matching against the real database via two strategies (CIEDE2000 colour distance / descriptor compatibility) | ✅ 48/48 |

\* Module 1's suite covers Modules 1+2 (image pipeline). Everything runs **100% client-side on canvas pixels** — no uploads, no external APIs, no backend.

**Key architectural property:** Modules 2–6 each consume the *result object* of the previous module(s), not raw images. This means the pipeline can be driven page-by-page (e.g. store the analysis result and run the shade matcher later) as long as the result objects are passed through.

---

## 2. Exact exported functions and signatures

### Module 1 — `lib/ai/imageQuality.js`

```js
export function loadImageFile(file)                       // File/Blob → { image, width, height }
export function drawToCanvas(image, maxWidth = null)      // → { canvas, ctx, width, height }
export function detectFace(image)                         // → FaceDetection (sync, heuristic)
export async function detectFaceWithNative(image)         // → FaceDetection | null (native API only)
export async function detectFaceBest(image)               // → FaceDetection (native if present, else heuristic)
export function getImageStats(image)                      // → { brightness, exposure, sharpness, lighting }
export function estimateIllumination(image, face = null)  // → { tone, rRatio, bRatio, green }
export async function validateImageQuality(image, options = {})  // main entry
export const THRESHOLDS                                   // tunable quality constants
```

`FaceDetection` structure (from `detectFace`/`detectFaceBest`):

```js
{
  found: boolean,
  confidence: number,          // 0–95 (heuristic ceiling); 99 for native
  method: "heuristic" | "native",
  box: { x, y, width, height } | null,     // full-resolution image pixels
  coverage: number | null,
  regions: {                   // ← Modules 2 & 3 sample inside these
    forehead:  { x, y, width, height },
    leftCheek: { x, y, width, height },
    rightCheek:{ x, y, width, height },
  } | null,
  multipleFaces?: boolean,     // true when ≥2 credible faces were found
  reason?: string              // present when found === false
}
```

`validateImageQuality(image, { requireFace = true })` returns:

```js
{
  ok: boolean,               // false when any error exists
  face: FaceDetection,
  stats: {
    brightness,              // mean luma 0–255
    exposure: { shadowClippingPct, highlightClippingPct, dynamicRange },
    sharpness,               // 0–100 (Laplacian-based)
    lighting: { contrast, shadowFraction, highlightFraction, verdict }, // verdict: flat|acceptable|good
  },
  illumination: { tone: "warm"|"cool"|"neutral"|"green"|"unknown", rRatio, bRatio, green },
  errors:   [{ code, message }],   // codes: LOW_RESOLUTION, NO_FACE, UNUSUAL_LIGHTING, TOO_DARK, OVEREXPOSED, TOO_BLURRY
  warnings: [{ code, message }],   // codes: LOW_FACE_CONFIDENCE, MULTIPLE_FACES, DIM_IMAGE, BRIGHT_IMAGE, BLOWN_HIGHLIGHTS, CRUSHED_SHADOWS, SOFT_FOCUS, FLAT_LIGHTING, UNUSUAL_LIGHTING
  passed:   string[],
}
```

### Module 2 — `lib/ai/skinDepthAnalysis.js`

```js
export function rgbToLab(r, g, b)                        // sRGB 0–255 → { L, a, b } CIELAB D65 2°
export function labToRgb(L, a, b)                        // inverse (clamped), used by tests
export function sampleSkinRegion(imageData, width, height, region, opts = {})
export function adaptiveThresholds(imageStats, config = CONFIG)
export async function analyseSkinDepth(image, face, options = {})  // main entry
export const CONFIG                                      // thresholds, regionWeights, sampling
```

`analyseSkinDepth(image, face, { config?, imageStats? })` — `face` is Module 1's FaceDetection (`found: true` + `regions` required; throws otherwise). Returns:

```js
{
  skinDepth: "Fair"|"Light"|"Medium"|"Tan"|"Deep",
  representativeLab: { L, a, b },
  regionalMeasurements: {
    forehead:  { usable, pixelCount, lab: {L,a,b}, labSpread: {Lmin,Lmax},
                 luma: {p20,p50,p80}, rejectionRate, relaxed, region },
    leftCheek: { ... }, rightCheek: { ... },
  },
  confidence: { score: 0–100, factors: { depthMargin, regionAgreement, sampleVolume, faceDetection } },
  warnings: [{ code, message }],   // codes: REGION_MISMATCH, REGION_OUTLIER, EXPOSURE_ADJUSTED, LOW_SAMPLE_DEEP_SKIN
  quality: { usableRegions, unusableRegions, cheekDeltaL, totalSampledPixels,
             thresholdShiftApplied, exposureKnown, effectiveThresholds },
}
```

### Module 3 — `lib/ai/undertoneAnalysis.js`

```js
export function hueAngle(lab)                              // atan2(b*, a*) in degrees
export function individualTypologyAngle(lab)               // ITA° (supporting evidence only)
export function analyseUndertone(depthResult, illumination, options = {})  // main entry
export const CONFIG                                        // thresholds, uncertainty, lightingCorrection
```

`analyseUndertone(depthResult, illumination, { config? })` — `depthResult` is Module 2's full result; `illumination` is Module 1's `estimateIllumination()` output. Returns:

```js
{
  undertone: "Warm"|"Cool"|"Neutral"|"Uncertain",
  confidence: 0–100,         // capped at 40 when Uncertain
  representativeLab: { L, a, b },   // passed through from Module 2
  chromaticity: { hueAngleDeg, rawHueAngleDeg, lightingCorrectionDeg, abRatio, regionalHueSpread },
  regionalMeasurements: [{ region, hueAngleDeg, lab, weight }],
  warnings: [{ code, message }],   // codes: REGION_HUE_MISMATCH, REGION_OUTLIER, GREEN_LIGHT_UNRELIABLE, LIGHTING_BIAS_CORRECTED, AMBIENT_LIGHT_CAUTION, INSUFFICIENT_EVIDENCE
  quality: { itaDeg, itaPlausible, usableRegions, totalSampledPixels, hueSpreadDeg,
             lightingTone, lightingCorrectionApplied, thresholds, uncertainReason },
}
```

**Numeric correction:** if the caller supplies `illumination.castStrengthDeg` (a signed hue-angle cast measured from achromatic pixels), Module 3 applies it (capped ±8°). Without it, warm/cool tone labels only lower confidence — they never numerically shift the skin's hue. `tone: "green"` always forces `Uncertain`.

### Module 4 — `lib/ai/seasonAnalysis.js`

```js
export function labChroma(lab)                             // C* = sqrt(a² + b²)
export function facialContrast(imageData, width, height, faceBox)  // 0–100 | null
export function analyseSeason(inputs, options = {})        // main entry (sync)
export const CONFIG                                        // axisWeights, baseScores, chroma, contrast, uncertainty
```

`analyseSeason(inputs, { config? })` where `inputs = { depthResult (M2), undertoneResult (M3), image?, face?, imageStats? }` (`image` + `face` optional — needed only for the contrast axis). Returns:

```js
{
  season: "Spring"|"Summer"|"Autumn"|"Winter"|"Uncertain",
  confidence: 0–100,         // capped at 40 when Uncertain
  characteristics: string[],          // 3 short descriptors of the top season
  classificationFactors: {            // explainability — one entry per axis
    undertoneFit:  { value, axisScores: {Spring,Summer,Autumn,Winter}, weight, explains },
    depthFit:      { ... }, chromaFit: { ... }, contrastFit: { ... }, brightnessNudge: { value, explains },
  },
  alternativeSeason: string|null,     // runner-up when the score gap < 12
  warnings: [{ code, message }],      // codes: UPSTREAM_UNCERTAIN, LOW_UPSTREAM_CONFIDENCE, CHROMA_UNAVAILABLE, CONTRAST_UNMEASURABLE, CONTRAST_SKIPPED, INSUFFICIENT_EVIDENCE
  quality: { finalScores: {Spring,Summer,Autumn,Winter}, rankedSeasons, scoreGap, chromaKnown,
             contrastMeasured, contrastValue, upstreamConfidence: {depth, undertone}, uncertainReason, thresholds },
}
```

### Module 5 — `lib/ai/paletteRecommendation.js`

```js
export function isValidHex(hex)                            // strict #RRGGBB
export function recommendPalette(seasonResult, options = {})  // main entry (sync)
export const CATEGORIES                                    // ["hijab","clothing","lipstick","makeup"]
export const CONFIG                                        // palettes dataset (5 palettes incl. Uncertain)
```

`recommendPalette(seasonResult, { config? })` — `seasonResult` is Module 4's full result. Returns:

```js
{
  season: "Spring"|"Summer"|"Autumn"|"Winter"|"Uncertain",
  palette: {
    narrative: string,               // why these colours fit the season (or why the result is exploratory)
    categories: {
      hijab:    [{ name, hex, category, explanation, exploratory? }],
      clothing: [ ... ], lipstick: [ ... ], makeup: [ ... ],
    },
  },
  categories: string[],              // non-empty category names
  colourNames: string[], hexCodes: string[], explanations: string[],  // flat parallel arrays
  warnings: [{ code, message }],     // codes: INVALID_HEX_DROPPED, UNKNOWN_CATEGORY_DROPPED, SPARSE_CATEGORY, LOW_SEASON_CONFIDENCE, CLOSE_ALTERNATIVE
  quality: { exploratory, confidence, alternativeSeason, totalColours, droppedColours,
             perCategoryCount, datasetVersion },
}
```

### Module 6 — `lib/ai/foundationShadeMatching.js`

```js
export function normaliseUndertone(text)   // free text → "warm"|"cool"|"neutral"|"olive"|null
export function normaliseDepth(text)       // free text → "Fair"|"Light"|"Medium"|"Tan"|"Deep"|null
export function ciede2000(lab1, lab2)      // ΔE00 colour distance
export async function recommendShades(request, options = {})  // main entry
export const CONFIG                        // colour/descriptor scoring, confidence penalties, depthOrder
```

`recommendShades(request, { config? })` where:

```js
request = {
  profile: {
    skinDepth,                      // from Module 2 (required, exact band names)
    undertone,                      // from Module 3 ("Warm"|"Cool"|"Neutral"|"Uncertain") (required)
    representativeLab,              // from Module 2 {L,a,b} (required)
    confidence: { depth, undertone },  // from Modules 2/3
  },
  brandId?,                         // database brand_id (e.g. "mac")
  productId?,                       // database product_id (preferred; verified against data/products.json)
  preferences: { maxResults = 5, strategy = "auto"|"colour"|"descriptor",
                 coverage?, finish? },   // coverage/finish accepted but inert (see §9)
}
```

Returns (compatible with `lib/shadeMatcher.js`'s `RecommendationSet` contract):

```js
{
  brandId, brandName, productId, productName,
  strategy: "colour"|"descriptor",
  matches: [{
    shadeId, shadeName, shadeCode,          // shadeCode falls back to shade_name when null
    hex,            // colour strategy only; null for descriptor shades (never fabricated)
    undertone,      // normalised lowercase or null (descriptor strategy only)
    skinDepth,      // normalised band or null
    score,          // ordinal 0–100 within this strategy
    confidence,     // 0–100, calculated separately from score
    reason,         // plain-English evidence explanation
    evidenceType: "colour_distance"|"descriptor",
    approximate,            // true for all colour-strategy matches
    reducedReliability,     // true for estimates / retailer-unverified products
    labDistance,            // ΔE00 (colour strategy) or null
  }],
  warnings: [{ code, message }],  // codes: PREFERENCE_UNAVAILABLE, REDUCED_RELIABILITY_RETAILER,
                                  // ESTIMATE_DATA_INCLUDED, DUAL_STRATEGY_AVAILABLE, UNNORMALISABLE_DESCRIPTORS
  quality: { totalEligibleShades, scopedShades, strategyUsed, scoresAreOrdinal: true, note,
             unnormalisableSkipped, upstreamConfidence, insufficientData?, reason? },
}
```

---

## 3. Dependencies and import paths

```
lib/ai/imageQuality.js          (no AI-module imports; self-contained canvas module)
lib/ai/skinDepthAnalysis.js     (no AI-module imports; owns rgbToLab/labToRgb)
lib/ai/undertoneAnalysis.js     → imports { CONFIG } from "./skinDepthAnalysis.js"
lib/ai/seasonAnalysis.js        (no AI-module imports; consumes result objects)
lib/ai/paletteRecommendation.js (no AI-module imports; consumes result objects)
lib/ai/foundationShadeMatching.js
    → imports { searchShades, getProducts, getBrand, getShades } from "../foundationDb.js"   (Member 3's layer — read-only)
    → imports { rgbToLab } from "./skinDepthAnalysis.js"
```

The database dependency is exactly the one declared in `lib/foundationDb.js`'s header: Member 3's layer reads/filters, Member 2's module does matching/ranking. Module 6 never writes to the database or assumes data beyond the audited fields.

---

## 4. Correct execution order

```
1. validateImageQuality(image)            → QualityReport        (gate; abort if errors exist)
2. analyseSkinDepth(image, report.face)   → depthResult          (needs face.regions)
3. analyseUndertone(depthResult, illumination) → undertoneResult (needs M2 result + M1 illumination)
4. analyseSeason({ depthResult, undertoneResult, image, face, imageStats }) → seasonResult
5. recommendPalette(seasonResult)         → paletteResult        (needs M4 result)
6. recommendShades({ profile, productId }) → shadeResult         (needs M2+M3 results + DB selection)
```

Notes:
- Step 1 must pass (`report.ok === true`) before 2–3; `errors` are blocking, `warnings` are advisory.
- `illumination` for step 3: `report.illumination` (frame-level from step 1). If the caller later computes an achromatic cast, it may add `illumination.castStrengthDeg` for numeric correction.
- Steps 4–6 are independent of each other; both 5 and 6 can run from the same stored profile at any later time (e.g. shade matching on the shade-matcher page, palette on the results page).
- Modules 2–6 are deterministic for identical inputs (verified by test), so a stored profile always regenerates the same recommendations.

---

## 5. How Member 1 should consume Modules 1–5

**Colour Analysis page (`app/colour-analysis/page.jsx`).** The documented swap point is `runAnalysis` at the top of the page, which currently calls `demoAnalysePhoto(file)` from `lib/colourAnalysis.js`. The real pipeline replacement (Member 1's call — no changes made by us):

```js
import { validateImageQuality, loadImageFile, getImageStats } from "@/lib/ai/imageQuality";
import { analyseSkinDepth } from "@/lib/ai/skinDepthAnalysis";
import { analyseUndertone } from "@/lib/ai/undertoneAnalysis";
import { analyseSeason } from "@/lib/ai/seasonAnalysis";
import { recommendPalette } from "@/lib/ai/paletteRecommendation";

const runAnalysis = async () => {
  setError("");
  try {
    const { image } = await loadImageFile(file);          // 1. load
    const report = await validateImageQuality(image);      // 2. quality gate
    if (!report.ok) {
      throw new Error(report.errors[0].message);           // user-facing message is ready to display
    }
    const imageStats = getImageStats(image);
    const depthResult = await analyseSkinDepth(image, report.face, { imageStats });   // 3.
    const undertoneResult = analyseUndertone(depthResult, report.illumination);       // 4.
    const seasonResult = analyseSeason({                                              // 5.
      depthResult, undertoneResult, image, face: report.face, imageStats,
    });
    const paletteResult = recommendPalette(seasonResult);                             // 6.

    setResult({ depthResult, undertoneResult, seasonResult, paletteResult, report, preview });
    setStage("results");
  } catch (e) {
    setError(e?.message || "Analysis failed. Please try again.");
  }
};
```

**Result shape guidance for the UI:**
- `depthResult.skinDepth` maps directly to the existing `DEPTH_INFO` display in `lib/colourAnalysis.js`.
- `undertoneResult.undertone` maps to `UNDERTONE_INFO`.
- `seasonResult.season` maps to `SEASON_DATA` in `lib/colourAnalysis.js` for the palette display — or use `paletteResult.palette.categories` for the richer category-grouped palette (each entry has `name`, `hex`, `explanation`).
- Every warning `{ code, message }` has a user-ready English `message`; show them as advisory notes, never as errors.
- When `seasonResult.season === "Uncertain"`: the palette is exploratory (`paletteResult.quality.exploratory === true`, every entry flagged). Do not present it as a confirmed match — the narrative already says so.
- Persist `{ skinDepth, undertone, season, representativeLab, confidence }` to the beauty profile (localStorage) — Module 6 needs exactly these fields later.

**Multiple faces:** if `report.face.multipleFaces` is true, the analysis used the most central face; the warning message explains this to the user.

---

## 6. How Member 3 should consume Module 6

**Shade Matcher page (`app/shade-matcher/page.jsx`).** The documented swap point is `demoMatchShades()` in `lib/shadeMatcher.js` — the header of that file states the real engine must return the same `RecommendationSet` shape. `recommendShades()` is compatible; integration steps (Member 3's):

1. Wire the brand/product dropdowns to `lib/foundationDb.js` (`getBrands()`, `getProducts(brandId)`) — this replaces `lib/shadeMatcher.js`'s `BRANDS`/`PRODUCTS` demo constants. **Database IDs differ from the demo IDs** (e.g. `"fenty-beauty"` not `"fenty"`, `"mac--studio-fix-powder-plus-foundation"` not `"mac-studiofix"`).
2. Build the request from the stored beauty profile:

```js
import { recommendShades } from "@/lib/ai/foundationShadeMatching";

const res = await recommendShades({
  profile: {
    skinDepth: profile.skinDepth,            // stored from the colour-analysis flow
    undertone: profile.undertone,
    representativeLab: profile.representativeLab,
    confidence: profile.confidence,          // { depth, undertone }
  },
  productId: selectedProductId,              // or brandId for brand-wide matching
  preferences: { maxResults: 5, strategy: "auto" },
});
// res matches the existing RecommendationSet rendering:
// res.brandName, res.productName, res.matches[].{shadeName, shadeCode, hex, score, reason}
```

3. **Strategy-aware UI.** Colour-strategy matches have a real `hex` swatch (MAC, Maybelline, L'Oréal, MAAEZ) and `approximate: true` — show the "approximate swatch colour" disclaimer. Descriptor-strategy matches (NARS, Fenty, …) have `hex: null` — the UI must not render a fake swatch; show the normalised `undertone`/`skinDepth` text instead. `evidenceType` tells you which case you're in; `reducedReliability` (MAAEZ estimates, retailer-unverified products) should be visually flagged.
4. **Insufficient data is a success path.** When `res.quality.insufficientData === true`, `res.matches` is empty and `res.quality.reason` explains why (e.g. Okaya/Cubre Mi carry no usable signals). Render the reason rather than an error.
5. **Comparison modal** can compare `matches[]` side by side; `labDistance` (colour strategy) gives the ΔE00 value if you want to display it.
6. `lib/shadeMatcher.js`'s demo function can remain until this swap is done; `recommendShades()` does not depend on it.

---

## 7. Warnings, confidence interpretation and uncertainty handling

**Confidence semantics (all modules):** confidence is a 0–100 composite of measurement quality factors — it is **not** a probability that the label is correct. Interpretation bands used across modules:
- **≥ 70** — solid measurement; safe to present as the primary result.
- **40–69** — usable but flag the warnings; present as an estimate.
- **≤ 40** — only ever emitted for `Uncertain` results; present as exploratory.
- Every module returns `quality.*` breakdowns (e.g. M2's `confidence.factors`, M4's per-axis `classificationFactors`) for "why this result" UI.

**Uncertainty is a first-class outcome.** Modules 3 and 4 return `"Uncertain"` instead of forcing a guess when evidence is thin, contradictory, or lighting is green. Module 5 responds with an exploratory palette (flagged, never presented as a match). Module 6 degrades to neutral-favouring descriptor scoring with a confidence penalty, or a structured `insufficientData` result.

**Warnings are always `{ code, message }`** with user-ready English `message` strings — display them, don't parse them. Codes are stable and machine-filterable.

**Labeling rules (do not weaken in the UI):**
- All colour-strategy shade matches are `approximate` — a swatch is not a skin measurement.
- MAAEZ shades are `digitally_derived_estimate` data → `reducedReliability: true` + per-shade warning.
- The two matching strategies' scores are **ordinal within one strategy** and not calibrated against each other (`quality.scoresAreOrdinal === true`).

---

## 8. Database limitations relevant to foundation matching

From the audited database (no changes were made):

- **1,270 shades, 21 brands, 72 products.** Verification: 956 `brand_listed_only`, 301 `brand_swatch_data`, 13 `digitally_derived_estimate` (MAAEZ).
- **HEX swatches: 314 shades** (MAC 174, Maybelline 74, L'Oréal 53, MAAEZ 13). **Measured Lab: 0** — the 13 `lab_d65_2deg` records are HEX-derived estimates.
- **Descriptors:** 649 shades carry undertone text, 557 carry depth text (NARS, Fenty, Rare Beauty, Charlotte Tilbury, Haus Labs, Dior, …) — but **HEX and text descriptors never co-occur** except on one L'Oréal product (7 shades). Every recommendation therefore rests on exactly one evidence type (`evidenceType` says which).
- **`coverage`/`finish`/`formulation` are null on all 72 products** — preferences are accepted but cannot filter (explicit `PREFERENCE_UNAVAILABLE` warning).
- **320 shades have null `shade_code`** (mostly Alha Alfa) — matching keys on unique `shade_id`; `shadeCode` falls back to `shade_name`.
- **1 placeholder product** (`sally--no-foundation-products`) — always excluded.
- **2 retailer-unverified products** (Cubre Mi, Troy Ling) — eligible but `reducedReliability`-flagged; Cubre Mi currently yields insufficient data (no hex, no normalisable descriptors).
- Undertone text spans 26 spellings, depth 33 — normalised via `normaliseUndertone`/`normaliseDepth`; unnormalisable values are skipped with a warning, never guessed.
- Real-world accuracy calibration (labelled selfie→shade pairs) has **not** been performed; ranking scores are ordinal.

---

## 9. Current test results and known limitations

**Test suites** (isolated harnesses in a temp directory, running the real module code; not part of the repo):

| Suite | Result |
|---|---|
| Modules 1+2 (image + detection + depth regression) | 39/39 |
| Module 3 (undertone) | 32/32 |
| Module 4 (season) | 26/26 |
| Module 5 (palette) | 34/34 |
| Module 6 (shade matching) | 48/48 |
| Site smoke test (all pages HTTP 200, demo flow intact) | pass |

**Known limitations:**

1. **Synthetic-only validation.** All tests use synthetic images/data; real-photo validation (labelled selfies across Fitzpatrick I–VI, hijab portraits, group photos, known-wearing shade checks) is still required. Sharpness thresholds (`THRESHOLDS.sharpness`) were deliberately left uncalibrated pending real photos.
2. **Face detection is heuristic** (skin-region based) — no landmarks. Unusual poses (profile views, extreme tilt) are untested; the native `FaceDetector` path is opportunistic only.
3. **Exposure correction is bounded** (±6 L\*) — heavily under/over-exposed photos degrade by design (Module 1 flags them first).
4. **Lighting-bias numeric correction** in Module 3 requires the caller to supply `castStrengthDeg` from achromatic pixels; without it, casts only reduce confidence.
5. **Season thresholds are photographic heuristics** (hue bands 44–56° neutral) — recalibration is a data-only change in each module's `CONFIG`.
6. **Module 6 confidence is uncalibrated** against real-world "which shade actually matched" outcomes.
7. **No frontend integration has been done** — the demo flow (`demoAnalysePhoto`, `demoMatchShades`) still runs; swap points are documented in §5 and §6.
8. `lib/colourAnalysis.js` still contains its own demo `demoAnalysePhoto`; it also exports `SEASON_DATA`/`DEPTH_INFO`/`UNDERTONE_INFO` which the UI can keep using for display.

---

## 10. Example usage (verified against the actual code)

### Full colour-analysis pipeline (Modules 1–5)

```js
import { validateImageQuality, loadImageFile, getImageStats } from "@/lib/ai/imageQuality";
import { analyseSkinDepth } from "@/lib/ai/skinDepthAnalysis";
import { analyseUndertone } from "@/lib/ai/undertoneAnalysis";
import { analyseSeason } from "@/lib/ai/seasonAnalysis";
import { recommendPalette } from "@/lib/ai/paletteRecommendation";

const { image } = await loadImageFile(file);
const report = await validateImageQuality(image);
if (!report.ok) throw new Error(report.errors[0].message);

const imageStats = getImageStats(image);
const depthResult = await analyseSkinDepth(image, report.face, { imageStats });
const undertoneResult = analyseUndertone(depthResult, report.illumination);
const seasonResult = analyseSeason({
  depthResult, undertoneResult, image, face: report.face, imageStats,
});
const paletteResult = recommendPalette(seasonResult);

console.log(depthResult.skinDepth);        // e.g. "Medium"
console.log(undertoneResult.undertone);    // e.g. "Warm"
console.log(seasonResult.season);          // e.g. "Autumn"
console.log(paletteResult.hexCodes);       // e.g. ["#C96F4A", "#8A8B5C", ...]
```

### Foundation shade matching (Module 6)

```js
import { recommendShades } from "@/lib/ai/foundationShadeMatching";

// Product-level (colour strategy — MAC Powder Plus carries 71 HEX shades):
const res = await recommendShades({
  profile: {
    skinDepth: "Light",
    undertone: "Warm",
    representativeLab: { L: 70, a: 12, b: 22 },
    confidence: { depth: 75, undertone: 75 },
  },
  productId: "mac--studio-fix-powder-plus-foundation",
  preferences: { maxResults: 5 },
});
// res.strategy === "colour"; res.matches[0].hex is a real swatch; approximate === true

// Descriptor strategy (NARS — text descriptors only, no swatch hex):
const res2 = await recommendShades({
  profile: { skinDepth: "Medium", undertone: "Cool",
             representativeLab: { L: 60, a: 14, b: 18 }, confidence: { depth: 70, undertone: 70 } },
  productId: "nars--natural-radiant-longwear-foundation",
  preferences: { strategy: "descriptor" },
});
// res2.matches[0].hex === null; undertone/skinDepth carry normalised text; hex never fabricated
```

Both examples use real database IDs verified against `data/products.json` and were executed against the live database during testing.

---

*End of handover. Questions about scoring internals: see each module's header comment block — they document the methodology and calibration limitations inline.*
