"use client";

export default function ComparisonModal({ shades, onClose }) {
  if (!shades || shades.length === 0) return null;

  const rows = [
    { label: "Shade Code", get: (s) => s.shadeCode },
    { label: "Undertone", get: (s) => s.undertone },
    { label: "Approx. Depth", get: (s) => s.skinDepth },
    { label: "Match Score", get: (s) => `${s.score}%` },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-4xl border border-blush bg-white p-8 shadow-soft"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display text-2xl font-semibold">Shade Comparison</h3>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-pastel text-lg text-rose transition hover:bg-blush"
            aria-label="Close comparison"
          >
            ×
          </button>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="p-2 text-left text-xs font-semibold uppercase tracking-wide text-ink/50">
                  Attribute
                </th>
                {shades.map((s) => (
                  <th key={s.key} className="p-2 text-center">
                    <div
                      className="mx-auto h-12 w-12 rounded-2xl border border-white shadow-card"
                      style={{ backgroundColor: s.hex }}
                    />
                    <p className="mt-2 font-display text-sm font-semibold">{s.shadeName}</p>
                    <p className="text-[11px] font-normal text-ink/60">{s.brand}</p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-t border-blush">
                  <td className="p-3 text-xs font-semibold uppercase tracking-wide text-ink/50">
                    {row.label}
                  </td>
                  {shades.map((s) => (
                    <td key={s.key} className="p-3 text-center font-medium text-ink">
                      {row.get(s)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-5 text-center text-xs text-ink/50">
          Swatches are illustrative demo colours — always test foundation in
          natural light before buying.
        </p>
      </div>
    </div>
  );
}
