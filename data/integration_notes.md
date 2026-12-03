# SLAYDE AI Database — Integration Notes

For Member 1 (frontend) and Member 2 (AI skin analysis & shade matching).
Maintained by Member 3. Last updated: 2026-12-03.

## 1. What this database is

Three static JSON files plus a read-only loader:

- `data/brands.json` — 21 brands (11 international, 10 local)
- `data/products.json` — 71 real products + 1 documented placeholder (Sally)
- `data/shades.json` — 1,270 shade records
- `lib/foundationDb.js` — loader with `getBrands()`, `getProducts(brandId)`,
  `getShades({productId, brandId})`, `getShade(shadeId)`,
  `searchShades(filters)`, `getDatabaseStats()`

There is **no backend** — the JSON files are imported directly by the
Next.js app (works in App Router server and client components). This is
sufficient for 1,270 records; revisit only if the dataset grows an order of
magnitude.

## 2. How to use it in the Next.js app

```js
import { getBrands, getProducts, getShades, searchShades } from '../lib/foundationDb';

const brands = getBrands();                       // all 21
const fentyProducts = getProducts('fenty-beauty');
const shadesForProduct = getShades({ productId: 'maaez--make-it-glow-foundation' });
const withHex = searchShades({ brandId: 'mac', hasHex: true });
```

`searchShades` supports: `brandId`, `productId`, `category`
(`'international'|'local'`), `productType`, `undertone` (substring),
`verificationStatuses` (array), `hasHex` (boolean), and
`excludePlaceholders` (default `true`).

## 3. What Member 2 will need (AI shade matching)

Member 2's algorithm can rely on these shade-record fields:

| Field | Availability | Guidance for the matcher |
|---|---|---|
| `hex_swatch` | 314 / 1,270 records (MAC, Maybelline, L'Oréal, Maaez) | The only usable colour signal today. Handle `null` — most records have no HEX. |
| `lab_d65_2deg` | 13 MAAEZ records only | **Digitally derived from HEX**, not measured. If Member 2 computes CIELAB from HEX for other brands, results are comparable but must be labelled the same way. |
| `undertone` | 648 / 1,270 records, verbatim brand wording | Free text (e.g. "warm", "neutral", "pink"), not a controlled vocabulary. Member 2 may need to normalise it — that is their domain. |
| `skin_depth` | 556 / 1,270 records, verbatim brand wording | Also free text / brand-specific descriptors. |
| `shade_name` / `shade_code` | all records | Some brands encode undertone/depth in codes (e.g. MAC `NC25`, Fenty `310W`). Parsing shade codes is Member 2's call. |

Member 3 will **not** compute CIELAB, CIEDE2000, undertone classification,
depth scoring or ranking — those live in Member 2's module. The database just
supplies records; Member 2 should build their pipeline around
`getShades()` / `searchShades()` output.

## 4. Data quality rules consumers must respect

1. **`verification_status` is authoritative.** Three values exist:
   `brand_listed_only` (name only), `brand_swatch_data` (official HEX),
   `digitally_derived_estimate` (MAAEZ CIELAB, digital estimate).
2. **Missing data is `null`** — never infer, sample or invent HEX/undertone/depth.
3. **Sally's placeholder product** (`sally--no-foundation-products`,
   `is_placeholder: true`) is not a real product. `searchShades()` excludes it
   by default; raw `getShades()` callers must check `is_placeholder`.
4. **Two products are retailer-sourced** (Cubre Mi, Troy Ling —
   `product_source_type: 'retailer_other'`) because these brands have no
   official website; treat their records as less reliable.
5. **Fenty note:** the extraction captured `Pro Filt'r Soft Matte` (marked
   retiring on the US site) and `Pro Filt'r Fluid Flex` (the MY-storefront
   foundation). See `notes` fields on individual records.

## 5. Planned next steps (Member 3)

1. Confirm the SLAYDE AI Next.js project location, then wire existing pages
   (e.g. the shade-matcher page) to `lib/foundationDb.js` — with Member 1's
   approval, in a separate step.
2. Populate `coverage` / `finish` / `formulation` from official product pages
   where verified (currently all `null`).
3. Add brand `logo_reference` values.
4. Verify Sally's catalogue and replace the placeholder if real products are
   found; keep hunting for official sites for Sobella, Wawa, Cubre Mi, Salju,
   Syedewa, Troy Ling.

## 6. Regeneration

`perl scripts/build_database.pl` rebuilds all three JSON files
deterministically from the untouched originals and runs validation before
writing. If it fails validation, nothing is written.
