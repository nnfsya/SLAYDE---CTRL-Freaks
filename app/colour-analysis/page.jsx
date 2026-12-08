"use client";

import { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import UploadStep from "@/components/colour/UploadStep";
import LoadingStep from "@/components/colour/LoadingStep";
import ResultsStep from "@/components/colour/ResultsStep";
import SeasonalPalettes from "@/components/colour/SeasonalPalettes";
import { demoAnalysePhoto } from "@/lib/colourAnalysis";
import { analyseColourPhoto } from "@/lib/colourPipeline";

export default function ColourAnalysisPage() {
  const [stage, setStage] = useState("upload"); // upload | loading | results
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  // Raw analysis extras (kept for future use — never discarded):
  // quality report, raw module results, representativeLab, per-facet
  // confidence, narrative and warnings from the AI pipeline.
  const [analysisExtras, setAnalysisExtras] = useState(null);

  // ─────────────────────────────────────────────────────────
  // INTEGRATION (Member 2 AI modules, wired by Member 1)
  // Runs the real pipeline via lib/colourPipeline.js
  // (imageQuality → skinDepth → undertone → season → palette).
  // demoAnalysePhoto() in lib/colourAnalysis.js is kept unchanged
  // as a reference/fallback but is NOT used on this path — real
  // analysis failures are shown as errors, never as demo results.
  // ─────────────────────────────────────────────────────────
  const runAnalysis = async () => {
    setError("");
    try {
      const res = await analyseColourPhoto(file);
      if (!res || !res.ok) {
        // Quality gate or module failure: surface the pipeline's
        // user-facing message through LoadingStep's error state.
        const msg =
          res?.errors?.[0]?.message ||
          res?.message ||
          "Analysis could not be completed. Please try another photo.";
        setError(msg);
        return;
      }
      setAnalysisExtras({
        quality: res.quality,
        depthResult: res.depthResult,
        undertoneResult: res.undertoneResult,
        seasonResult: res.seasonResult,
        paletteResult: res.paletteResult,
        narrative: res.narrative,
        representativeLab: res.representativeLab,
        confidenceFacets: res.confidenceFacets,
        warnings: res.warnings,
      });
      setResult(res.result);
      setStage("results");
    } catch (e) {
      setError(e?.message || "Analysis failed. Please try again.");
    }
  };

  const reset = () => {
    setStage("upload");
    setFile(null);
    setPreview(null);
    setResult(null);
    setAnalysisExtras(null);
    setError("");
  };

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-6xl px-6 py-14">
        {/* Page intro (upload stage only) */}
        {stage === "upload" && (
          <>
            <div className="text-center">
              <span className="section-badge">AI Colour Analysis</span>
              <h1 className="mt-4 font-display text-5xl font-bold">
                Discover Your Personal Colours
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink/70">
                Upload a natural-light selfie and SLAYDE AI will reveal your
                skin depth, undertone and personal colour season — plus a
                palette made just for you. The analysis runs entirely on your
                device.
              </p>
              <div className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold">
                {["Upload Photo", "AI Analysis", "Your Results"].map((s, i) => (
                  <span key={s} className="flex items-center gap-2">
                    {i > 0 && <span className="text-rose/50">→</span>}
                    <span
                      className={`rounded-full px-4 py-1 ${
                        i === 0
                          ? "bg-rose text-white"
                          : "bg-pastel text-ink/60"
                      }`}
                    >
                      {s}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-10">
              <UploadStep
                onAnalysed={(f, p) => {
                  setFile(f);
                  setPreview(p);
                  setStage("loading");
                }}
              />
            </div>

            <div className="mt-20">
              <SeasonalPalettes />
            </div>

            <div className="mt-16 text-center text-sm text-ink/60">
              Curious how it works?{" "}
              <Link href="/about" className="font-semibold text-rose hover:underline">
                Learn about SLAYDE AI →
              </Link>
            </div>
          </>
        )}

        {stage === "loading" && (
          <LoadingStep
            preview={preview}
            error={error}
            onRetry={reset}
            onDone={runAnalysis}
          />
        )}

        {stage === "results" && result && (
          <ResultsStep
            result={result}
            extras={analysisExtras}
            preview={preview}
            onRestart={reset}
          />
        )}
      </main>
      <Footer />
    </>
  );
}
