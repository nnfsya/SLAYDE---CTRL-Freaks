"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  getBrands,
  getProducts,
  getShades,
  getDatabaseStats,
} from "@/lib/foundationDb.js";

function ProductCard({ product, brandName, shadeCount, onOpen }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-4xl border border-blush bg-white shadow-card transition hover:-translate-y-1 hover:shadow-soft">
      {/* illustration header — neutral branding, no invented imagery */}
      <div className="relative flex h-36 items-center justify-center bg-gradient-to-br from-pastel to-cream">
        <span className="text-5xl">🧴</span>
        <span className="absolute right-3 top-3 rounded-full bg-white/80 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-rose">
          {shadeCount} shades
        </span>
      </div>

      <div className="flex flex-1 flex-col p-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-rose">
          {brandName}
        </p>
        <h3 className="mt-1 font-display text-xl font-semibold leading-snug">
          {product.official_product_name}
        </h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-ink/70">
          {product.product_type.replace(/_/g, " ")} ·{" "}
          {product.product_source_type === "brand_website"
            ? "sourced from the brand's official site"
            : product.product_source_type === "retailer_unverified"
              ? "sourced from a retailer (unverified by the brand)"
              : product.product_source_type.replace(/_/g, " ")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold">
          <span className="rounded-full bg-pastel px-3 py-1 text-ink/70">
            {product.coverage ? `${product.coverage} coverage` : "coverage n/a"}
          </span>
          <span className="rounded-full bg-pastel px-3 py-1 text-ink/70">
            {product.finish ? `${product.finish} finish` : "finish n/a"}
          </span>
        </div>
        <div className="mt-5 flex gap-2">
          <button className="btn-primary flex-1 !px-4 !py-2.5 text-xs" onClick={() => onOpen(product)}>
            View Shades
          </button>
          <a
            href={`/shade-matcher?brand=${product.brand_id}&product=${product.product_id}`}
            className="btn-secondary flex-1 !px-4 !py-2.5 text-xs"
          >
            Find My Shade →
          </a>
        </div>
      </div>
    </div>
  );
}

function ShadeList({ shades }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {shades.map((s) => (
        <div
          key={s.shade_id}
          className="rounded-3xl border border-blush bg-cream p-3"
        >
          <div className="flex items-center gap-2">
            {s.hex_swatch ? (
              <span
                className="h-9 w-9 shrink-0 rounded-xl border border-white shadow"
                style={{ backgroundColor: s.hex_swatch }}
              />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pastel text-[9px] font-bold text-ink/50">
                n/a
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{s.shade_name}</p>
              <p className="text-[11px] text-ink/50">{s.shade_code ?? "—"}</p>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-ink/60">
            {s.undertone ?? "undertone n/a"} ·{" "}
            {s.skin_depth ?? "depth n/a"}
          </p>
        </div>
      ))}
    </div>
  );
}

export default function FoundationBrandsPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [brandFilter, setBrandFilter] = useState("all");
  const [undertone, setUndertone] = useState(null);
  const [depth, setDepth] = useState(null);
  const [detail, setDetail] = useState(null);

  const brands = useMemo(() => getBrands(), []);
  const dbStats = useMemo(() => getDatabaseStats(), []);
  const allProducts = useMemo(() => getProducts(), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allProducts.filter((p) => {
      const brandName =
        brands.find((b) => b.brand_id === p.brand_id)?.brand_name ?? "";
      if (q && !`${brandName} ${p.official_product_name}`.toLowerCase().includes(q))
        return false;
      if (brandFilter !== "all" && p.brand_id !== brandFilter) return false;
      if (p.is_placeholder) return false;
      const shades = getShades({ productId: p.product_id });
      if (undertone && !shades.some((s) => (s.undertone ?? "").toLowerCase().includes(undertone.toLowerCase())))
        return false;
      if (depth && !shades.some((s) => (s.skin_depth ?? "").toLowerCase().includes(depth.toLowerCase())))
        return false;
      return true;
    });
  }, [allProducts, brands, query, brandFilter, undertone, depth]);

  const detailShades = useMemo(
    () => (detail ? getShades({ productId: detail.product_id }) : []),
    [detail],
  );

  const clearFilters = () => {
    setQuery("");
    setBrandFilter("all");
    setUndertone(null);
    setDepth(null);
  };

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-6xl px-6 py-14">
        {/* Header */}
        <div className="text-center">
          <span className="section-badge">Foundation Brands</span>
          <h1 className="mt-4 font-display text-5xl font-bold">
            Explore the Brands
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink/70">
            Browse {dbStats.products} real foundation products from{" "}
            {dbStats.brands} brands, with {dbStats.shades} shade records. Shade
            swatches and descriptors are sourced data — records without colour
            data are shown honestly rather than filled in.
          </p>
        </div>

        {/* Brand chips */}
        <section className="mt-10">
          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={() => setBrandFilter("all")}
              className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                brandFilter === "all"
                  ? "bg-rose text-white shadow-soft"
                  : "border border-blush bg-white text-ink/70 hover:bg-pastel"
              }`}
            >
              All Brands
            </button>
            {brands.map((b) => (
              <button
                key={b.brand_id}
                onClick={() => setBrandFilter(brandFilter === b.brand_id ? "all" : b.brand_id)}
                className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                  brandFilter === b.brand_id
                    ? "bg-rose text-white shadow-soft"
                    : "border border-blush bg-white text-ink/70 hover:bg-pastel"
                }`}
              >
                {b.brand_name}
              </button>
            ))}
          </div>
        </section>

        {/* Search + filters */}
        <section className="mt-8 rounded-4xl border border-blush bg-white p-6 shadow-card">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search brands or products…"
            className="w-full rounded-full border border-blush bg-cream px-5 py-3 text-sm outline-none transition focus:border-rose"
            aria-label="Search brands or products"
          />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-rose">
                Undertone
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {["warm", "cool", "neutral", "olive"].map((u) => (
                  <button
                    key={u}
                    onClick={() => setUndertone(undertone === u ? null : u)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition ${
                      undertone === u
                        ? "bg-rose text-white"
                        : "bg-pastel/70 text-ink/70 hover:bg-blush"
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-rose">
                Skin Depth
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {["fairest", "light", "medium", "tan", "deep"].map((d) => (
                  <button
                    key={d}
                    onClick={() => setDepth(depth === d ? null : d)}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition ${
                      depth === d
                        ? "bg-rose text-white"
                        : "bg-pastel/70 text-ink/70 hover:bg-blush"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <p className="text-xs text-ink/60">
              {filtered.length} of {allProducts.filter((p) => !p.is_placeholder).length} products
            </p>
            <button
              onClick={clearFilters}
              className="text-xs font-semibold text-rose hover:underline"
            >
              Clear all filters
            </button>
          </div>
        </section>

        {/* Product grid */}
        <section className="mt-10">
          {filtered.length === 0 ? (
            <div className="rounded-4xl border border-blush bg-white p-12 text-center shadow-card">
              <p className="text-3xl">🔍</p>
              <p className="mt-3 font-display text-xl font-semibold">
                No products match your search
              </p>
              <p className="mt-2 text-sm text-ink/60">
                Try a different keyword or clear the filters.
              </p>
              <button className="btn-secondary mt-5" onClick={clearFilters}>
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((p) => (
                <ProductCard
                  key={p.product_id}
                  product={p}
                  brandName={brands.find((b) => b.brand_id === p.brand_id)?.brand_name ?? p.brand_id}
                  shadeCount={getShades({ productId: p.product_id }).length}
                  onOpen={setDetail}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Product detail modal */}
      {detail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
          onClick={() => setDetail(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-4xl border border-blush bg-white p-8 shadow-soft"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-rose">
                  {brands.find((b) => b.brand_id === detail.brand_id)?.brand_name}
                </p>
                <h3 className="mt-1 font-display text-2xl font-semibold">
                  {detail.official_product_name}
                </h3>
              </div>
              <button
                onClick={() => setDetail(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pastel text-lg text-rose transition hover:bg-blush"
                aria-label="Close product details"
              >
                ×
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-ink/70">
              {detail.product_type.replace(/_/g, " ")} ·{" "}
              {detail.product_source_type === "brand_website"
                ? "sourced from the brand's official site"
                : productSourceTypeText(detail.product_source_type)}
            </p>

            <h4 className="mt-6 font-display text-lg font-semibold">
              Shade records
            </h4>
            <p className="mt-1 text-xs text-ink/50">
              {detailShades.length} shades in the database · swatches shown
              where the brand publishes them
            </p>
            <div className="mt-4 max-h-72 overflow-y-auto">
              <ShadeList shades={detailShades} />
            </div>

            <div className="mt-6 rounded-3xl bg-cream px-5 py-3 text-center text-xs text-ink/50">
              Shade data is sourced from brand and retailer listings. Records
              without published swatches or descriptors are marked n/a, never
              filled in.
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                className="btn-primary"
                onClick={() => {
                  const id = detail.product_id;
                  setDetail(null);
                  router.push(`/shade-matcher?brand=${detail.brand_id}&product=${id}`);
                }}
              >
                Find My Shade →
              </button>
              <button className="btn-secondary" onClick={() => setDetail(null)}>
                Back to Directory
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </>
  );
}

function productSourceTypeText(t) {
  if (t === "retailer_unverified") return "sourced from a retailer (unverified by the brand)";
  return (t ?? "").replace(/_/g, " ");
}
