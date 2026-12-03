// lib/foundationDb.js
//
// SLAYDE AI — Member 3 (Ctrl Freaks)
// Read-only access layer for the foundation database (data/brands.json,
// data/products.json, data/shades.json).
//
// This module ONLY reads and filters data. It contains no shade-matching,
// undertone logic, skin-depth scoring, CIELAB math or recommendation ranking —
// those belong to Member 2 and should live in their own module(s).
//
// All functions are pure and synchronous; the JSON files are imported once at
// module load, which works in both server and client components.

import brandsData from '../data/brands.json';
import productsData from '../data/products.json';
import shadesData from '../data/shades.json';

const brands = brandsData.brands;
const products = productsData.products;
const shades = shadesData.shades;

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

/** All 21 brand records. */
export function getBrands() {
  return brands;
}

/** One brand by brand_id (e.g. 'fenty-beauty'), or null. */
export function getBrand(brandId) {
  return brands.find((b) => b.brand_id === brandId) || null;
}

/** All products, optionally filtered by brand_id. */
export function getProducts(brandId = null) {
  return brandId ? products.filter((p) => p.brand_id === brandId) : products;
}

/** One product by product_id, or null. */
export function getProduct(productId) {
  return products.find((p) => p.product_id === productId) || null;
}

/** All shade records, optionally filtered by product_id or brand_id. */
export function getShades({ productId = null, brandId = null } = {}) {
  return shades.filter(
    (s) => (!productId || s.product_id === productId) && (!brandId || s.brand_id === brandId)
  );
}

/** One shade by shade_id, or null. */
export function getShade(shadeId) {
  return shades.find((s) => s.shade_id === shadeId) || null;
}

// ---------------------------------------------------------------------------
// Filtering
// ---------------------------------------------------------------------------

/**
 * searchShades(filters) — plain data filtering only (no matching logic).
 *
 * Supported filters (all optional):
 *   brandId           — exact brand_id
 *   productId         — exact product_id
 *   category          — 'international' | 'local' (via brand join)
 *   productType       — e.g. 'liquid_foundation', 'cushion_foundation',
 *                       'powder_foundation', 'skin_tint' (via product join)
 *   undertone         — case-insensitive substring match on recorded undertone
 *   verificationStatuses — array of allowed statuses (default: all)
 *   hasHex            — true: only shades with a published HEX; false: only without
 *   excludePlaceholders — default true; drops Sally's documented placeholder product
 */
export function searchShades(filters = {}) {
  const {
    brandId = null,
    productId = null,
    category = null,
    productType = null,
    undertone = null,
    verificationStatuses = null,
    hasHex = null,
    excludePlaceholders = true,
  } = filters;

  const placeholderProductIds = new Set(
    excludePlaceholders ? products.filter((p) => p.is_placeholder).map((p) => p.product_id) : []
  );
  const brandCategory = new Map(brands.map((b) => [b.brand_id, b.category]));
  const productTypeById = new Map(products.map((p) => [p.product_id, p.product_type]));

  return shades.filter((s) => {
    if (brandId && s.brand_id !== brandId) return false;
    if (productId && s.product_id !== productId) return false;
    if (placeholderProductIds.has(s.product_id)) return false;
    if (category && brandCategory.get(s.brand_id) !== category) return false;
    if (productType && productTypeById.get(s.product_id) !== productType) return false;
    if (verificationStatuses && !verificationStatuses.includes(s.verification_status)) return false;
    if (hasHex === true && !s.hex_swatch) return false;
    if (hasHex === false && s.hex_swatch) return false;
    if (
      undertone &&
      !(s.undertone || '').toLowerCase().includes(String(undertone).toLowerCase())
    ) {
      return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------------------
// Integrity summary (useful for debugging / QA pages, not for matching)
// ---------------------------------------------------------------------------

/** Counts used by the database documentation and validation checks. */
export function getDatabaseStats() {
  const byStatus = {};
  for (const s of shades) byStatus[s.verification_status] = (byStatus[s.verification_status] || 0) + 1;
  return {
    brands: brands.length,
    products: products.length,
    placeholderProducts: products.filter((p) => p.is_placeholder).length,
    shades: shades.length,
    shadesByVerificationStatus: byStatus,
  };
}
