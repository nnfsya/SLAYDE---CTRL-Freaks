import {
  SEASON_DATA,
  SEASONS,
} from "@/lib/colourAnalysis";

const SEASON_ICONS = {
  Spring: "🌸",
  Summer: "☀️",
  Autumn: "🍂",
  Winter: "❄️",
};

export default function SeasonalPalettes() {
  return (
    <section>
      <div className="text-center">
        <span className="section-badge">Seasonal Palettes</span>
        <h2 className="mt-4 font-display text-3xl font-bold">
          The four colour seasons
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-sm text-ink/70">
          Every analysis maps you to one of these palette families. Which one
          will be yours?
        </p>
      </div>

      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {SEASONS.map((season) => {
          const data = SEASON_DATA[season];
          return (
            <div
              key={season}
              className="overflow-hidden rounded-4xl border border-blush bg-white shadow-card transition hover:-translate-y-1 hover:shadow-soft"
            >
              <div className="flex h-24">
                {data.palette.slice(0, 4).map((c) => (
                  <div key={c.hex} className="flex-1" style={{ backgroundColor: c.hex }} />
                ))}
              </div>
              <div className="p-6">
                <p className="font-display text-xl font-semibold">
                  {SEASON_ICONS[season]} {season}
                </p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-rose">
                  {data.tagline}
                </p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {data.palette.map((c) => (
                    <span
                      key={c.hex}
                      title={`${c.name} · ${c.hex}`}
                      className="h-6 w-6 rounded-full border border-white shadow"
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
