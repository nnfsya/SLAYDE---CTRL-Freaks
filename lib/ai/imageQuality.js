// ─────────────────────────────────────────────────────────────
// SLAYDE AI · lib/ai/imageQuality.js — AI Module 1
// Image Quality & Face Detection (Member 2 — AI team)
//
// Fully client-side. Uploaded photos are never sent anywhere —
// every check below runs on an <canvas> in the browser.
//
// Face detection strategy:
//   1. Browser-native FaceDetector when available (Chrome, behind
//      a flag — used opportunistically, never required).
//   2. Built-in skin-region heuristic detector (works everywhere):
//      an RGB→YCbCr skin classifier scan over a downscaled copy of
//      the image, blob grouping, and face-candidate scoring based
//      on aspect ratio, fill ratio and skin coverage.
//
// Exports:
//   loadImageFile(file)            → { image, width, height }
//   drawToCanvas(image)            → { canvas, ctx, width, height }
//   detectFace(image)              → FaceDetection
//   detectFaceWithNative(image)    → FaceDetection | null (native API only)
//   getImageStats(image)           → brightness/exposure/sharpness/lighting
//   validateImageQuality(image)    → QualityReport (main entry point)
//   estimateIllumination(photo)    → warm/neutral/cool light hint (Module 3 helper)
//
// The detected face regions ({forehead, leftCheek, rightCheek})
// are the hand-off point for AI Modules 2 & 3 (skin depth,
// undertone) — sample pixels inside those boxes.
// ─────────────────────────────────────────────────────────────

"use client";

// ---------------------------------------------------------------------------
// Tunable thresholds (values chosen for phone selfies; tweak after testing)
// ---------------------------------------------------------------------------

export const THRESHOLDS = {
  minSize: 200, // smallest acceptable image dimension (px)
  brightness: { tooDark: 40, dark: 70, idealLow: 100, idealHigh: 185, bright: 215, tooBright: 235 }, // mean luma 0–255
  clipping: { shadowPct: 8, highlightPct: 8 }, // % of pixels at the extremes
  sharpness: { blurred: 35, soft: 80 }, // Laplacian variance (0–100 normalised)
  lighting: { contrastLow: 25, contrastOk: 45 }, // luma std-dev
  face: { minCoverage: 0.015, maxCoverage: 0.9, minSizeFrac: 0.12 }, // face box heuristics
};

// ---------------------------------------------------------------------------
// Image loading & canvas helpers
// ---------------------------------------------------------------------------

/** Load a File/Blob into an HTMLImageElement. Returns {image, width, height}. */
export function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Image analysis runs in the browser only."));
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () =>
      resolve({ image, width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the image file."));
    };
    image.src = url;
  });
}

/** Draw an image into an offscreen canvas at its natural size (or scaled). */
export function drawToCanvas(image, maxWidth = null) {
  const w0 = image.naturalWidth;
  const h0 = image.naturalHeight;
  const scale = maxWidth && w0 > maxWidth ? maxWidth / w0 : 1;
  const width = Math.max(1, Math.round(w0 * scale));
  const height = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);
  return { canvas, ctx, width, height };
}

/** Downscale an image and return its grayscale luma array (0–255). */
function getLumaGrid(image, maxDim = 512) {
  const { ctx, width, height } = drawToCanvas(image, maxDim);
  const data = ctx.getImageData(0, 0, width, height).data;
  const luma = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    luma[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  return { luma, width, height };
}

// ---------------------------------------------------------------------------
// Face detection — built-in skin-region heuristic (primary, always available)
// ---------------------------------------------------------------------------

/**
 * RGB→YCbCr skin likelihood. Classic rule used in computer-vision
 * literature; conservative (few false positives on backgrounds).
 * Luma floor is deliberately low (30) so very deep skin tones are
 * not rejected — chroma bands do the discriminative work.
 */
function isSkinPixel(r, g, b) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  // Cr lower bound relaxes for dark pixels (very deep skin has Cr ~142
  // at low luma), but stays strict at normal luma so warm-tinted
  // backgrounds (walls, sunset sky) don't classify as skin.
  const crMin = y > 90 ? 133 : 128;
  // Red-dominance check: skin has a clear red-over-green gap. Using r-g
  // (not r-min(g,b)) for bright pixels keeps warm-tinted beige
  // backgrounds (r≈g) from classifying as skin.
  const redGap = y > 90 ? r - g : r - Math.min(g, b);
  return (
    y > 30 &&
    cb >= 77 && cb <= 135 &&
    cr >= crMin && cr <= 180 &&
    r > 40 && r > b &&
    redGap > (y > 90 ? 12 : 10)
  );
}

/**
 * Detect a face by scanning for the largest coherent skin blob near the
 * vertical centre of the frame (selfies are framed that way). Works on any
 * browser with canvas support — no external model, no network requests.
 *
 * @returns {FaceDetection}
 *   { found, confidence, box:{x,y,width,height}, coverage,
 *     regions:{forehead,leftCheek,rightCheek}, method }
 *   Coordinates are in the analysed image's pixel space (full natural size).
 */
export function detectFace(image) {
  const { ctx, width, height } = drawToCanvas(image, 320); // scan at low res
  if (width < 40 || height < 40) return { found: false, confidence: 0, reason: "Image too small to analyse." };

  const { data } = ctx.getImageData(0, 0, width, height);
  const skin = new Uint8Array(width * height);
  let skinCount = 0;
  for (let i = 0; i < width * height; i++) {
    if (isSkinPixel(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])) {
      skin[i] = 1;
      skinCount++;
    }
  }

  const report = { found: false, confidence: 0, box: null, coverage: 0, regions: null, method: "heuristic" };
  if (skinCount / (width * height) < THRESHOLDS.face.minCoverage) {
    report.reason = "No skin-tone regions found in the photo.";
    return report;
  }

  // Connected-component grouping (4-neighbour flood fill, iterative).
  const labels = new Int32Array(width * height);
  const stats = [];
  let nextLabel = 0;
  const stack = [];
  for (let i = 0; i < skin.length; i++) {
    if (!skin[i] || labels[i]) continue;
    nextLabel++;
    let count = 0, minX = width, maxX = 0, minY = height, maxY = 0;
    stack.push(i);
    labels[i] = nextLabel;
    while (stack.length) {
      const p = stack.pop();
      const px = p % width, py = (p - px) / width;
      count++;
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
      for (const q of [p - 1, p + 1, p - width, p + width]) {
        if (q >= 0 && q < skin.length && skin[q] && !labels[q]) {
          // prevent horizontal wrap between rows
          if ((q === p - 1 && px === 0) || (q === p + 1 && px === width - 1)) continue;
          labels[q] = nextLabel;
          stack.push(q);
        }
      }
    }
    stats.push({ count, minX, maxX, minY, maxY });
  }

  // Score each blob as a face candidate.
  const candidates = [];
  for (const b of stats) {
    const bw = b.maxX - b.minX + 1;
    const bh = b.maxY - b.minY + 1;
    if (bw < width * THRESHOLDS.face.minSizeFrac || bh < height * THRESHOLDS.face.minSizeFrac) continue;
    const aspect = bw / bh;
    if (aspect < 0.45 || aspect > 2.2) continue; // faces are roughly upright ovals
    const fill = b.count / (bw * bh);
    if (fill < 0.3) continue; // hollow rings (e.g. neck + background) are not faces
    const cx = (b.minX + b.maxX) / 2 / width;
    const cy = (b.minY + b.maxY) / 2 / height;
    // A blob that touches all four image edges and swallows most of the
    // frame is a background scene (sunset sky, wall), not a face.
    const touchesAllEdges =
      b.minX <= 1 && b.minY <= 1 && b.maxX >= width - 2 && b.maxY >= height - 2;
    if (touchesAllEdges && b.count / (width * height) > 0.85) continue;
    const centrality = 1 - Math.hypot(cx - 0.5, cy - 0.45); // faces sit near centre in selfies
    const base = centrality * Math.min(fill, 1) * Math.min(b.count / (width * height) / 0.25, 1);
    if (base > 0) candidates.push({ blob: b, base, bw, bh });
  }
  if (!candidates.length) {
    report.reason = "Found skin tones but no clear face shape. Please use a straight-on selfie.";
    return report;
  }

  // Feature-contrast analysis (Fix 2): real faces show SOME internal
  // darkness (eyes, brows, mouth, nostril shadows) — even under soft
  // light. A perfectly uniform skin-coloured region (painted wall, sun
  // disc) has none. The gate is therefore based on the darkness signal
  // itself, not a score cutoff: only a near-zero darkRatio (flat surface)
  // is rejected. Any internal structure at all keeps the candidate alive,
  // so low-contrast faces, shadows and hijab lighting are never rejected
  // for lacking strong features.
  for (const c of candidates) {
    c.featureContrast = faceFeatureContrast(data, width, height, c.blob);
    c.score = c.base * (c.featureContrast.hasFeatures ? 1 : 0.6);
  }
  candidates.sort((a, b) => b.score - a.score);

  // Flat-surface gate: reject only when the top candidate has virtually
  // ZERO internal darkness AND the whole photo is texture-less (near-zero
  // Laplacian energy). A genuinely photographed face always carries some
  // skin texture/edge energy, so low-contrast faces, soft light, shadows
  // and hijab photos are never rejected — only flat painted surfaces
  // (walls, sun discs) are.
  const flatTexture = estimateTextureEnergy(image) < 8;
  if (candidates[0].featureContrast.darkRatio < 0.002 && flatTexture) {
    report.reason = "This looks like a plain surface rather than a face. Please upload a photo of your face in natural light.";
    return report;
  }
  const best = candidates[0].blob;

  // Fix 3: if more than one candidate is credible (passes shape checks,
  // carries real internal contrast, and scores within half of the best),
  // flag the photo as containing multiple faces. Group-photo faces sit
  // off-centre, so absolute floors are deliberately low.
  const credible = candidates.filter(
    (c) => c.featureContrast.darkRatio >= 0.002 && c.score > 0.04 && c.score >= candidates[0].score * 0.5
  );
  if (credible.length >= 2) report.multipleFaces = true;

  const bw = best.maxX - best.minX + 1;
  const bh = best.maxY - best.minY + 1;
  const scaleX = image.naturalWidth / width;
  const scaleY = image.naturalHeight / height;

  // Face oval → analysis regions (sample-safe, inset from blob edges).
  const inset = 0.18;
  const fx = best.minX * scaleX, fy = best.minY * scaleY;
  const fw = bw * scaleX, fh = bh * scaleY;
  const ix = fx + fw * inset, iw = fw * (1 - 2 * inset);
  const iy = fy + fh * inset, ih = fh * (1 - 2 * inset);

  report.found = true;
  const chosen = candidates[0];
  report.confidence = Math.round(Math.min(chosen.score * (chosen.featureContrast.hasFeatures ? 120 : 90), 95)); // 0–95, heuristic ceiling
  report.box = { x: Math.round(fx), y: Math.round(fy), width: Math.round(fw), height: Math.round(fh) };
  report.coverage = Math.round((best.count / (width * height)) * 100) / 100;
  report.regions = {
    forehead: { x: Math.round(ix), y: Math.round(iy), width: Math.round(iw), height: Math.round(ih * 0.3) },
    leftCheek: { x: Math.round(ix), y: Math.round(iy + ih * 0.38), width: Math.round(iw * 0.32), height: Math.round(ih * 0.34) },
    rightCheek: { x: Math.round(ix + iw * 0.68), y: Math.round(iy + ih * 0.38), width: Math.round(iw * 0.32), height: Math.round(ih * 0.34) },
  };
  return report;
}

/**
 * Whole-image texture energy (mean |Laplacian|, 0–255 scale). Flat
 * painted surfaces ≈ 0; any photographed scene (skin texture, noise,
 * JPEG artefacts, fabric) is well above it. Used by the flat-surface
 * gate so "featureless" real faces are never rejected.
 */
function estimateTextureEnergy(image) {
  const { luma, width, height } = getLumaGrid(image, 256);
  let sum = 0, n = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      sum += Math.abs(4 * luma[i] - luma[i - 1] - luma[i + 1] - luma[i - width] - luma[i + width]);
      n++;
    }
  }
  return n ? sum / n : 0;
}

/**
 * Internal feature-contrast analysis for a skin blob (Fix 2).
 * Samples the blob's bounding box and looks for dark clusters
 * (eyes, brows, mouth, hairline shadow) against the skin. A real
 * face almost always has SOME internal darkness; a flat skin-coloured
 * region (wall, sun disc) has none. Deliberately soft: absence of
 * features lowers confidence but never rejects on its own.
 * @returns {{hasFeatures:boolean, darkRatio:number, darkClusters:number}}
 */
function faceFeatureContrast(data, width, height, blob) {
  const bw = blob.maxX - blob.minX + 1;
  const bh = blob.maxY - blob.minY + 1;

  // Mean luma of the SKIN pixels inside the blob (bbox corners are usually
  // background, so they must not be used as the reference).
  const step0 = Math.max(1, Math.floor(Math.min(bw, bh) / 60));
  let skinSum = 0, skinCount = 0;
  for (let y = blob.minY; y <= blob.maxY; y += step0) {
    for (let x = blob.minX; x <= blob.maxX; x += step0) {
      const i = (y * width + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (isSkinPixel(r, g, b)) {
        skinSum += 0.299 * r + 0.587 * g + 0.114 * b;
        skinCount++;
      }
    }
  }
  if (skinCount < 20) return { hasFeatures: true, darkRatio: 0.05, darkClusters: 0 }; // tiny blob: benefit of the doubt
  const meanLuma = skinSum / skinCount;

  // Count clearly darker pixels inside the blob box. Threshold is
  // RELATIVE so very deep skin (low mean luma) still yields features:
  // eyes/brows/mouth sit well below the local skin luma at any depth.
  const darkCut = Math.max(meanLuma - 32, meanLuma * 0.72);
  let total = 0, dark = 0;
  const colHits = new Uint16Array(bw); // dark-pixel count per column
  const step = step0;
  for (let y = blob.minY; y <= blob.maxY; y += step) {
    for (let x = blob.minX; x <= blob.maxX; x += step) {
      const i = (y * width + x) * 4;
      const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      total++;
      if (luma < darkCut) {
        dark++;
        colHits[x - blob.minX] += step;
      }
    }
  }
  if (total === 0) return { hasFeatures: true, darkRatio: 0.05, darkClusters: 0 }; // give benefit of the doubt

  const darkRatio = dark / total;
  // Clusters: contiguous column bands with meaningful dark density.
  let clusters = 0, inBand = false;
  const bandThreshold = Math.max(2, Math.round(bw * 0.04));
  for (let x = 0; x < bw; x++) {
    const hit = colHits[x] >= bandThreshold && colHits[x] <= bh * 0.6;
    if (hit && !inBand) { clusters++; inBand = true; }
    else if (!hit) inBand = false;
  }

  // hasFeatures: some darkness organised into 1+ narrow-ish bands,
  // OR a small but present dark fraction (soft shadows still count).
  const hasFeatures = (darkRatio > 0.015 && clusters >= 1) || (darkRatio > 0.04 && darkRatio < 0.45);
  return { hasFeatures, darkRatio: Math.round(darkRatio * 1000) / 1000, darkClusters: clusters };
}

/**
 * Opportunistic native FaceDetector — returns null when unavailable.
 * Never load-bearing; detectFace() is the guaranteed path.
 */
export async function detectFaceWithNative(image) {
  if (typeof window === "undefined" || typeof window.FaceDetector === "undefined") return null;
  try {
    const detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
    const faces = await detector.detect(image);
    if (!faces?.length) return null;
    const { x, y, width, height } = faces[0].boundingBox;
    return {
      found: true,
      confidence: 99,
      method: "native",
      box: { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) },
      coverage: null,
      regions: null, // caller falls back to detectFace() for region boxes
    };
  } catch {
    return null;
  }
}

/** Combined detection: native when present, heuristic otherwise. */
export async function detectFaceBest(image) {
  const native = await detectFaceWithNative(image);
  if (native) return native;
  return detectFace(image);
}

// ---------------------------------------------------------------------------
// Image statistics — brightness, exposure, sharpness, lighting
// ---------------------------------------------------------------------------

/**
 * Global image statistics. All values are 0–100 normalised where sensible.
 * @returns {{brightness, exposure:{shadowClippingPct, highlightClippingPct, dynamicRange},
 *            sharpness, lighting:{contrast, shadowFraction, highlightFraction, verdict}}}
 */
export function getImageStats(image) {
  const { luma, width, height } = getLumaGrid(image, 512);
  const n = luma.length;

  // Histogram of luma 0–255
  const hist = new Float64Array(256);
  let sum = 0;
  for (let i = 0; i < n; i++) { const v = luma[i] | 0; hist[v]++; sum += v; }
  const mean = sum / n;

  // Std deviation (contrast)
  let varSum = 0;
  for (let i = 0; i < n; i++) varSum += (luma[i] - mean) ** 2;
  const stdDev = Math.sqrt(varSum / n);

  // Clipping + tonal fractions
  const clipLo = Math.round(n * 0.01);
  const clipHi = Math.round(n * 0.99);
  let cumulative = 0, lo99 = 0, hi99 = 255, shadows = 0, highlights = 0;
  for (let v = 0; v < 256; v++) {
    cumulative += hist[v];
    if (lo99 === 0 && cumulative >= clipLo) lo99 = v;
    if (cumulative >= clipHi) { hi99 = v; break; }
  }
  for (let v = 0; v <= 12; v++) shadows += hist[v];
  for (let v = 243; v < 256; v++) highlights += hist[v];

  // Laplacian variance on the luma grid (classic blur metric).
  let lapSum = 0, lapSqSum = 0, lapCount = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap = 4 * luma[i] - luma[i - 1] - luma[i + 1] - luma[i - width] - luma[i + width];
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;
    }
  }
  const lapVar = lapSqSum / lapCount - (lapSum / lapCount) ** 2;
  // Normalised 0–100. Divisor calibrated (2026-12-08, with Member 2's
  // approval) against measured lapStd of sharp vs deliberately blurred
  // photos on this 512px grid: sharp photographic content ≈ 11–13,
  // genuinely blurred ≈ 3–7. 0.3 puts the pass boundary (score 35) at
  // lapStd ≈ 10.5, keeping real blur rejection intact. The previous
  // divisor (2.2) mapped ALL real photos below the error threshold.
  const sharpness = Math.min(Math.sqrt(lapVar) / 0.3, 100);

  const pct = (v) => Math.round((v / n) * 1000) / 10;
  return {
    brightness: Math.round(mean * 10) / 10, // 0–255 mean luma
    exposure: {
      shadowClippingPct: pct(shadows),
      highlightClippingPct: pct(highlights),
      dynamicRange: hi99 - lo99,
    },
    sharpness: Math.round(sharpness * 10) / 10,
    lighting: {
      contrast: Math.round(stdDev * 10) / 10,
      shadowFraction: pct(shadows),
      highlightFraction: pct(highlights),
      verdict: stdDev < THRESHOLDS.lighting.contrastLow
        ? "flat"
        : stdDev < THRESHOLDS.lighting.contrastOk
          ? "acceptable"
          : "good",
    },
  };
}

/**
 * Lighting colour hint for Module 3 (undertone): mean R:G:B ratio of
 * skin-ish pixels. "warm" / "cool" / "neutral" illumination — a hint,
 * never a verdict, so warm daylight doesn't get mistaken for warm skin.
 */
export function estimateIllumination(image, face = null) {
  const { ctx, width, height } = drawToCanvas(image, 256);
  const { data } = ctx.getImageData(0, 0, width, height);
  const box = face?.found && face.box
    ? { x: face.box.x * (width / image.naturalWidth), y: face.box.y * (height / image.naturalHeight),
        w: face.box.width * (width / image.naturalWidth), h: face.box.height * (height / image.naturalHeight) }
    : { x: 0, y: 0, w: width, h: height };
  let r = 0, g = 0, b = 0, count = 0;
  for (let y = Math.max(0, box.y | 0); y < Math.min(height, box.y + box.h); y++) {
    for (let x = Math.max(0, box.x | 0); x < Math.min(width, box.x + box.w); x++) {
      const i = (y * width + x) * 4;
      r += data[i]; g += data[i + 1]; b += data[i + 2]; count++;
    }
  }
  if (count === 0) return { tone: "unknown", rRatio: 1, bRatio: 1, green: false };
  r /= count; g /= count; b /= count;
  const rRatio = r / g, bRatio = b / g;
  // Green-dominant light (fluorescent tubes): green channel clearly above
  // both red and blue. Such light invalidates skin-chroma analysis, so it
  // must be reported — but never mistaken for an undertone signal.
  const green = g > r * 1.1 && g > b * 1.1;
  const tone = green
    ? "green"
    : rRatio - bRatio > 0.06
      ? "warm"
      : bRatio - rRatio > 0.06
        ? "cool"
        : "neutral";
  return { tone, rRatio: Math.round(rRatio * 100) / 100, bRatio: Math.round(bRatio * 100) / 100, green };
}

// ---------------------------------------------------------------------------
// Main entry point — structured validation report
// ---------------------------------------------------------------------------

/**
 * Validate an uploaded photo for AI colour analysis readiness.
 *
 * @param {HTMLImageElement} image
 * @param {{requireFace?:boolean}} [options]
 * @returns {Promise<QualityReport>}
 *   { ok, face, stats, illumination, errors:[{code,message}], warnings:[{code,message}], passed:[...] }
 */
export async function validateImageQuality(image, options = {}) {
  const { requireFace = true } = options;
  const errors = [];
  const warnings = [];
  const passed = [];

  const { width, height } = image.naturalWidth
    ? { width: image.naturalWidth, height: image.naturalHeight }
    : { width: 0, height: 0 };

  // 1. Resolution
  if (Math.min(width, height) < THRESHOLDS.minSize) {
    errors.push({ code: "LOW_RESOLUTION", message: `Image is too small (${width}×${height}). Please upload a photo at least ${THRESHOLDS.minSize}px wide.` });
  } else {
    passed.push("resolution");
  }

  // 2. Face detection (heuristic; native API used opportunistically)
  const face = await detectFaceBest(image);
  if (requireFace) {
    if (!face.found) {
      // Distinguish "no face" from "face unreadable because of the light":
      // if the scene has a strong colour cast, point the user at daylight
      // first instead of the generic message.
      const preIllumination = estimateIllumination(image, null);
      if (preIllumination.tone === "green") {
        errors.push({ code: "UNUSUAL_LIGHTING", message: "The photo was taken under green-tinted light (e.g. fluorescent tubes), which makes skin analysis unreliable. Please retake it in natural daylight, near a window." });
      } else {
        errors.push({ code: "NO_FACE", message: face.reason || "No face detected. Please upload a straight-on selfie of your face." });
      }
    } else {
      passed.push("face");
      if (face.confidence < 40) {
        warnings.push({ code: "LOW_FACE_CONFIDENCE", message: "Face detection confidence is low — results may be less accurate. A clearer, centred selfie works best." });
      }
      if (face.multipleFaces) {
        warnings.push({ code: "MULTIPLE_FACES", message: "More than one face was found in the photo. The analysis uses the most central face — for best results, retake the photo with just you in it." });
      }
    }
  }

  // 3. Brightness / exposure / sharpness / lighting
  const stats = getImageStats(image);
  const b = stats.brightness;
  if (b < THRESHOLDS.brightness.tooDark) {
    errors.push({ code: "TOO_DARK", message: "The photo is too dark to analyse skin tone. Retake it in brighter, natural light." });
  } else if (b < THRESHOLDS.brightness.dark) {
    warnings.push({ code: "DIM_IMAGE", message: "The photo is quite dark — try moving near a window for a more accurate analysis." });
  } else if (b > THRESHOLDS.brightness.tooBright) {
    errors.push({ code: "OVEREXPOSED", message: "The photo is overexposed. Retake it away from direct light." });
  } else if (b > THRESHOLDS.brightness.bright) {
    warnings.push({ code: "BRIGHT_IMAGE", message: "The photo is very bright — strong light can wash out skin tones." });
  } else {
    passed.push("brightness");
  }

  if (stats.exposure.highlightClippingPct > THRESHOLDS.clipping.highlightPct) {
    warnings.push({ code: "BLOWN_HIGHLIGHTS", message: `${stats.exposure.highlightClippingPct}% of the photo is blown out to white. Avoid direct sunlight on the face.` });
  }
  if (stats.exposure.shadowClippingPct > THRESHOLDS.clipping.shadowPct) {
    warnings.push({ code: "CRUSHED_SHADOWS", message: `${stats.exposure.shadowClippingPct}% of the photo is crushed to black. Use softer, more even lighting.` });
  }

  if (stats.sharpness < THRESHOLDS.sharpness.blurred) {
    errors.push({ code: "TOO_BLURRY", message: "The photo is too blurry to analyse. Hold the camera steady and tap to focus before taking the shot." });
  } else if (stats.sharpness < THRESHOLDS.sharpness.soft) {
    warnings.push({ code: "SOFT_FOCUS", message: "The photo looks slightly soft. A sharper image will give more reliable results." });
  } else {
    passed.push("sharpness");
  }

  if (stats.lighting.verdict === "flat") {
    warnings.push({ code: "FLAT_LIGHTING", message: "Lighting looks very flat or the image is low-contrast. Results may be less precise." });
  }

  const illumination = estimateIllumination(image, face.found ? face : null);
  // Frame-level colour cast check (Fix 4): green tubes tint the whole
  // scene. Judged on the full frame because a face patch alone can look
  // warm even under green light.
  const frameIllumination = estimateIllumination(image, null);
  if (frameIllumination.tone === "green") illumination.frameTone = "green";

  // Green-tinted light found even though a face was detected — still warn:
  // undertone analysis under green light is unreliable (Fix 4).
  if (face.found && frameIllumination.tone === "green") {
    warnings.push({ code: "UNUSUAL_LIGHTING", message: "The photo appears to be lit by green-tinted light (e.g. fluorescent tubes). Colours may be inaccurate — natural daylight near a window is recommended." });
  }

  return {
    ok: errors.length === 0,
    face,
    stats,
    illumination,
    errors,
    warnings,
    passed,
  };
}
