"use client";

import { readFavourites, writeFavourites } from "@/lib/favourites";
import FavouriteButton from "./FavouriteButton";

export default function ComparisonTray({ selected, favourites, onFavouritesChange, onRemove }) {
  if (selected.length === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-blush bg-white/95 p-4 shadow-soft backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
        <span className="text-xs font-bold uppercase tracking-widest text-rose">
          Comparing ({selected.length})
        </span>
        {selected.map((s) => (
          <button
            key={s.key}
            onClick={() => onRemove(s.key)}
            className="group flex items-center gap-2 rounded-full border border-blush bg-cream py-1.5 pl-1.5 pr-3 text-xs font-semibold transition hover:bg-pastel"
            title="Remove from comparison"
          >
            <span
              className="h-6 w-6 rounded-full border border-white shadow"
              style={{ backgroundColor: s.hex }}
            />
            {s.shadeName}
            <span className="text-ink/40 group-hover:text-rose">×</span>
          </button>
        ))}
        <div className="ml-auto flex items-center gap-3">
          <FavouriteButton
            shadeKey={`compare|${selected.map((s) => s.shadeCode).join("-")}`}
            shadeLabel="compared shades"
            favourites={favourites}
            onChange={(next) => {
              // favourite/unfavourite all compared shades at once
              const keys = selected.map((s) => `${s.brand}|${s.product}|${s.shadeCode}`);
              const add = next.length > readFavourites().length;
              let merged = add
                ? [...new Set([...next, ...keys])]
                : next.filter((k) => !keys.includes(k));
              writeFavourites(merged);
              onFavouritesChange(merged);
            }}
          />
        </div>
      </div>
    </div>
  );
}
