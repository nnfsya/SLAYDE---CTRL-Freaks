# SLAYDE AI Foundation Database — Data Dictionary

Maintained by: Member 3 (Ctrl Freaks)
Generated: 2026-12-03
Source: `master_foundation_shades.json` (extraction date 2026-12-02)

## Files

| File | Contents |
|---|---|
| `data/brands.json` | 21 brand records (11 international, 10 local) |
| `data/products.json` | 71 real products + 1 documented placeholder (Sally) |
| `data/shades.json` | 1,270 shade records |
| `lib/foundationDb.js` | Read-only loader for the Next.js app |
| `scripts/build_database.pl` | One-time conversion script (regenerates all three JSON files deterministically) |

Regenerate with `perl scripts/build_database.pl`. The script reads only the
original extraction files and never modifies them; IDs are deterministic
slugs, so repeated runs produce byte-identical output.

## ID scheme

| Entity | Pattern | Example |
|---|---|---|
| `brand_id` | kebab-case brand name | `fenty-beauty` |
| `product_id` | `<brand_id>--<product-name-slug>` | `fenty-beauty--pro-filtr-soft-matte-longwear-foundation` |
| `shade_id` | `<product_id>--<shade-code-and/or-name-slug>` | `maaez--make-it-glow-foundation--cream-cheese` |

IDs are built by lowercasing, transliterating `é → e`, replacing
non-alphanumerics with `-`, and trimming `-`. They contain no counters or
timestamps, so they are stable across regeneration runs.

## Brand-name corrections and aliases

The canonical registry in `scripts/build_database.pl` maps extraction-data
names to SLAYDE AI's approved brand list. Earlier draft spellings
`Cubremi` and `TroyLing` (seen in some prior conversation documents) are
**deprecated aliases**; the correct canonical names, used everywhere in this
database, are:

| Canonical name (used in DB) | Extraction-data name | Status |
|---|---|---|
| Cubre Mi | Cubre Mi | canonical; "Cubremi" is a deprecated alias |
| Troy Ling | Troy Ling | canonical; "TroyLing" is a deprecated alias |
| Armani | Giorgio Armani | DB uses the short list name "Armani" |
| L'Oreal | L'Oréal Paris | DB uses the short list name "L'Oreal" |
| MAC | MAC Cosmetics | DB uses the short list name "MAC" |

All product and shade records carry the correct `brand_id`
(`cubre-mi`, `troy-ling`, `armani`, `loreal`, `mac`, …).

## brands.json fields

| Field | Type | Notes |
|---|---|---|
| `brand_id` | string | stable slug, referenced by all products/shades |
| `brand_name` | string | canonical SLAYDE AI name |
| `category` | string | `international` or `local` |
| `official_website` | string \| null | null where no official site was verified (Sobella, Wawa, Cubre Mi, Salju, Syedewa, Troy Ling) |
| `logo_reference` | null | no logo assets collected yet — to be added |
| `data_quality_notes` | string \| null | known gaps (e.g. Cubre Mi / Troy Ling have no official website) |

## products.json fields

| Field | Type | Notes |
|---|---|---|
| `product_id` | string | stable slug |
| `brand_id` | string | FK to brands.json |
| `official_product_name` | string | verbatim from brand/retailer source |
| `product_type` | string | `liquid_foundation` \| `cushion_foundation` \| `powder_foundation` \| `skin_tint` |
| `coverage` | null | not yet collected — fill only with verified info |
| `finish` | null | not yet collected |
| `formulation` | null | not yet collected |
| `official_product_page` | string \| null | product URL from extraction data |
| `product_image_reference` | string \| null | image URL from extraction data |
| `is_placeholder` | boolean | true only for Sally's record |
| `placeholder_note` | string \| null | explanation when `is_placeholder` is true |
| `product_source_type` | string | `brand_website` (70) or `retailer_other` (2: Cubre Mi, Troy Ling) |
| `source_url` | string \| null | where the product data came from |

**Placeholder rule:** Sally is one of the 21 required brands but no
foundation products/shades were verified on its site. Its single record
(`sally--no-foundation-products`, `is_placeholder: true`) documents this gap
and is excluded from `shades.json` and from `searchShades()` by default. Do
not treat it as a real product and do not convert it into one without a
verified source.

## shades.json fields

| Field | Type | Notes |
|---|---|---|
| `shade_id` | string | stable slug |
| `product_id` | string | FK to products.json |
| `brand_id` | string | denormalised FK to brands.json (convenience for filtering) |
| `shade_name` | string | verbatim from source; empty names are not emitted |
| `shade_code` | string \| null | official code where the brand uses one (e.g. MAC `NC25`) |
| `skin_depth` | string \| null | verbatim brand/listing wording, never inferred |
| `undertone` | string \| null | verbatim brand/listing wording, never inferred |
| `hex_swatch` | string \| null | only where directly published (MAC, Maybelline, L'Oréal, Maaez) — never sampled from images |
| `lab_d65_2deg` | `{L,a,b}` \| null | present only for 13 MAAEZ shades; digitally derived from published HEX (D65, 2° observer), **not** a physical measurement |
| `shade_image_url` | string \| null | swatch/product image from source |
| `verification_status` | string | see below |
| `source_url` | string | where this record came from (required, non-null) |
| `notes` | string \| null | extraction-time provenance notes |

### verification_status values

| Value | Count | Meaning |
|---|---|---|
| `brand_listed_only` | 956 | shade name/attributes published by the brand or retailer listing; no swatch colours |
| `brand_swatch_data` | 301 | brand published HEX swatch data (MAC 174, Maybelline 74, L'Oréal 53) |
| `digitally_derived_estimate` | 13 | MAAEZ: HEX from brand page; CIELAB computed digitally from that HEX — an estimate, clearly labelled |
| `unspecified` | 0 | fallback label; currently unused |

**Never upgrade a status without a new verified source.**

## Missing-data conventions

Missing values are `null` (JSON) — never empty strings, `0`, `"N/A"` or
guessed values. Current gap counts (of 1,270 records):

- `hex_swatch`: 956 missing (only 314 have HEX)
- `undertone`: 622 missing
- `skin_depth`: 714 missing
- `lab_d65_2deg`: 1,257 missing (13 MAAEZ estimates only)
- `shade_image_url`: ~400 missing

## Original files preserved

The following originals are inputs only and must not be modified:
`master_foundation_shades.json`, `master_foundation_shades.csv`,
`data/product_meta.txt`, `data/extracted/*.csv`, `shadebridge_*` files,
`consolidate.py`, `shadebridge_extract.*`, `data/build_csvs.pl`, and all
quality reports.
