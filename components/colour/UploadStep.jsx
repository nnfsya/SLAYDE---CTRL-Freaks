"use client";

import { useCallback, useRef, useState } from "react";

const GUIDELINES = [
  { icon: "☀️", text: "Use natural daylight — near a window works best" },
  { icon: "🚫", text: "No filters, beauty mode or heavy editing" },
  { icon: "💄", text: "Bare face preferred — skip heavy makeup" },
  { icon: "📏", text: "Face the camera straight-on, hair away from face" },
];

const ACCEPTED = ["image/jpeg", "image/jpg", "image/png"];
const MAX_MB = 10;

export default function UploadStep({ onAnalysed }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  const handleFile = useCallback((f) => {
    setError("");
    if (!f) return;
    if (!ACCEPTED.includes(f.type)) {
      setError("Please upload a JPG, JPEG or PNG image.");
      return;
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`Image is too large — maximum ${MAX_MB} MB.`);
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }, []);

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const removePhoto = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setConsent(false);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const useSamplePhoto = async () => {
    // DEMO MODE helper: generates a sample portrait in-page so the flow can
    // be tested without a real photo. Safe to remove once Member 2's engine
    // is connected.
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 500;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 400, 500);
    grad.addColorStop(0, "#F8BBD0");
    grad.addColorStop(0.5, "#EDD0B8");
    grad.addColorStop(1, "#FCE4EC");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 400, 500);
    ctx.fillStyle = "#D9A6B5";
    ctx.beginPath();
    ctx.ellipse(200, 230, 110, 140, 0, 0, Math.PI * 2);
    ctx.fill();
    const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
    handleFile(new File([blob], "sample-photo.png", { type: "image/png" }));
  };

  const startAnalysis = async () => {
    if (!file) {
      setError("Please upload a photo first.");
      return;
    }
    if (!consent) {
      setError("Please tick the consent box so we can process your photo.");
      return;
    }
    onAnalysed(file, preview);
  };

  return (
    <div className="mx-auto max-w-3xl">
      {/* Guidelines */}
      <div className="rounded-4xl border border-blush bg-white p-8 shadow-card">
        <h2 className="font-display text-2xl font-semibold">
          For your best results
        </h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {GUIDELINES.map((g) => (
            <li key={g.text} className="flex items-start gap-3 text-sm text-ink/80">
              <span className="text-lg">{g.icon}</span>
              <span>{g.text}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Upload area */}
      <div
        className={`mt-8 rounded-4xl border-2 border-dashed p-10 text-center transition ${
          dragging ? "border-rose bg-pastel" : "border-rose/50 bg-white"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {preview ? (
          <div>
            <img
              src={preview}
              alt="Your uploaded portrait preview"
              className="mx-auto max-h-72 rounded-3xl object-cover shadow-card"
            />
            <p className="mt-4 truncate text-sm text-ink/60">{file.name}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button className="btn-secondary !px-6" onClick={() => inputRef.current?.click()}>
                Replace Photo
              </button>
              <button
                className="inline-flex items-center justify-center rounded-full border border-rose/40 bg-white px-6 py-3 text-sm font-semibold text-rose/70 transition hover:bg-blush"
                onClick={removePhoto}
              >
                Remove Photo
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-pastel text-4xl">
              📸
            </div>
            <p className="mt-5 font-display text-xl font-semibold">
              Drag & drop your photo here
            </p>
            <p className="mt-2 text-sm text-ink/60">
              or click below to browse · JPG, JPEG or PNG · up to 10 MB
            </p>
            <button className="btn-primary mt-6" onClick={() => inputRef.current?.click()}>
              Choose Photo
            </button>
            <button
              className="mt-3 block w-full text-xs font-semibold text-rose underline-offset-2 hover:underline"
              onClick={useSamplePhoto}
            >
              or try with a sample photo (demo)
            </button>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      {/* Consent */}
      <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-3xl bg-white p-5 text-sm text-ink/80 shadow-card">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-rose"
        />
        <span>
          I consent to SLAYDE AI processing this photo locally to generate my
          colour analysis. This is a hackathon demo — your photo is never
          uploaded to a server.
        </span>
      </label>

      {error && (
        <p className="mt-4 rounded-2xl bg-blush px-5 py-3 text-sm font-medium text-ink">
          {error}
        </p>
      )}

      <div className="mt-8 text-center">
        <button className="btn-primary !px-12 !py-4 text-base" onClick={startAnalysis}>
          ✨ Start Analysis
        </button>
      </div>
    </div>
  );
}
