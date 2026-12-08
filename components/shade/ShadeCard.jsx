"use client";

import FavouriteButton from "./FavouriteButton";

export default function ShadeCard({
  brandName,
  productName,
  match,
  rank,
  favourites,
  onFavouritesChange,
  selected,
  onToggleCompare,
  dimmed = false,
}) {
  // Favourite key embeds the real database shade_id for exact lookup later.
  const key = `${brandName}|${productName}|${match.shadeName}|${match.shadeId}`;
  return (
    <div
      className={`rounded-4xl border bg-white p-6 shadow-card transition ${
        selected ? "border-rose ring-2 ring-baby" : "border-blush"
      } ${dimmed ? "opacity-60" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-rose">
            {brandName}
          </p>
          <h4 className="mt-1 font-display text-lg font-semibold leading-snug">
            {match.shadeName}
          </h4>
          <p className="text-xs text-ink/60">
            {productName} · Shade {match.shadeCode}
          </p>
        </div>
        {rank === 1 && (
          <span className="shrink-0 rounded-full bg-baby px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-ink">
            Best Match
          </span>
        )}
      </div>

      <div className="mt-4 flex items-center gap-4">
        {match.hex ? (
          <div
            className="h-16 w-16 shrink-0 rounded-2xl border border-white shadow-card"
            style={{ backgroundColor: match.hex }}
            title={match.hex}
          />
        ) : (
          // No published swatch — shown honestly, never fabricated.
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-blush bg-pastel text-[10px] font-bold text-ink/40"
            title="No official swatch published for this shade"
          >
            no
            <br />
            swatch
          </div>
        )}
        <div className="flex-1 text-sm text-ink/70">
          <p>
            Undertone:{" "}
            <strong className="text-ink">
              {match.undertone ?? "not published"}
            </strong>
          </p>
          <p>
            Depth:{" "}
            <strong className="text-ink">
              {match.skinDepth ?? "not published"}
            </strong>
          </p>
        </div>
      </div>

      {/* score bar */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-ink/60">
            {match.evidenceType === "colour_distance"
              ? "Colour match (ΔE00)"
              : "Descriptor match"}
          </span>
          <span className="text-rose">{match.score}%</span>
        </div>
        <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-pastel">
          <div
            className="h-full rounded-full bg-gradient-to-r from-baby to-rose"
            style={{ width: `${match.score}%` }}
          />
        </div>
        <p className="mt-1 text-[11px] text-ink/50">
          confidence {match.confidence}% ·{" "}
          {match.approximate
            ? "approximate — swatch vs skin comparison"
            : "from published shade descriptions"}
        </p>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-ink/70">{match.reason}</p>

      <div className="mt-4 flex items-center justify-between gap-2">
        <FavouriteButton
          shadeKey={key}
          shadeLabel={`${brandName} ${match.shadeName}`}
          favourites={favourites}
          onChange={onFavouritesChange}
        />
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink/70">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleCompare}
            className="h-4 w-4 accent-rose"
          />
          Compare
        </label>
      </div>
    </div>
  );
}
