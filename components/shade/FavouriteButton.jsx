"use client";

import { useState } from "react";

export default function FavouriteButton({ shadeKey, shadeLabel, favourites, onChange }) {
  const isFav = favourites.includes(shadeKey);
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        const next = isFav
          ? favourites.filter((k) => k !== shadeKey)
          : [...favourites, shadeKey];
        onChange(next);
      }}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
        isFav
          ? "bg-rose text-white shadow-soft"
          : "bg-pastel text-rose hover:bg-blush"
      }`}
      aria-pressed={isFav}
      aria-label={isFav ? `Remove ${shadeLabel} from favourites` : `Save ${shadeLabel} to favourites`}
    >
      {isFav ? "♥ Saved" : "♡ Save"}
    </button>
  );
}
