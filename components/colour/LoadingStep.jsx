"use client";

import { useEffect, useState } from "react";

const STATUS_STEPS = [
  "Reading your photo…",
  "Detecting facial features…",
  "Measuring skin tone & depth…",
  "Identifying your undertone…",
  "Matching your colour season…",
  "Building your personal palette…",
];

const TOTAL_MS = 6000; // demo duration; real engine replaces this

export default function LoadingStep({ preview, error, onRetry, onDone }) {
  const [progress, setProgress] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (error) return;
    const t0 = Date.now();
    const timer = setInterval(() => {
      const pct = Math.min(100, ((Date.now() - t0) / TOTAL_MS) * 100);
      setProgress(pct);
      setStepIndex(
        Math.min(STATUS_STEPS.length - 1, Math.floor((pct / 100) * STATUS_STEPS.length)),
      );
      if (pct >= 100) {
        clearInterval(timer);
        onDone();
      }
    }, 80);
    return () => clearInterval(timer);
  }, [error, onDone]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl rounded-4xl border border-blush bg-white p-12 text-center shadow-card">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-blush text-4xl">
          😔
        </div>
        <h2 className="mt-6 font-display text-2xl font-semibold">
          Something went wrong
        </h2>
        <p className="mt-3 text-sm text-ink/70">{error}</p>
        <button className="btn-primary mt-8" onClick={onRetry}>
          ↺ Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl rounded-4xl border border-blush bg-white p-10 text-center shadow-card">
      {preview && (
        <div className="relative mx-auto h-44 w-44">
          <div className="absolute -inset-3 animate-pulse rounded-full bg-gradient-to-tr from-baby via-pastel to-blush" />
          <img
            src={preview}
            alt="Photo being analysed"
            className="relative h-44 w-44 rounded-full object-cover ring-4 ring-white shadow-soft"
          />
        </div>
      )}

      {/* animated spinner */}
      <div className="mt-8 flex justify-center">
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-3.5 w-3.5 animate-bounce rounded-full bg-rose"
              style={{ animationDelay: `${i * 150}ms` }}
            />
          ))}
        </div>
      </div>

      <h2 className="mt-6 font-display text-2xl font-semibold">
        Analysing your colours…
      </h2>
      <p className="mt-2 h-5 text-sm text-ink/70">{STATUS_STEPS[stepIndex]}</p>

      {/* progress bar */}
      <div className="mt-6 h-3 w-full overflow-hidden rounded-full bg-pastel">
        <div
          className="h-full rounded-full bg-gradient-to-r from-baby to-rose transition-all duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="mt-2 text-xs font-semibold text-rose">
        {Math.round(progress)}%
      </p>

      <p className="mt-6 text-xs text-ink/50">
        Analysis runs on your device — nothing is uploaded.
      </p>
    </div>
  );
}
