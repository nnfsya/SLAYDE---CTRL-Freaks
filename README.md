# SLAYDE AI

> AI-powered beauty analysis — discover your colours, find your shade.

**Team:** Ctrl Freaks · University Hackathon Project

SLAYDE AI is a beauty-tech web application that combines **AI Personal Colour Analysis** and **Foundation Shade Matching**. Upload a photo, discover your skin depth, undertone and seasonal colour type, get a personalised palette, and find matching foundation shades across popular brands — all saved in a personal beauty profile on your device.

## ✨ Main Features

| Feature | Description |
|---|---|
| **AI Colour Analysis** | Upload a selfie to discover skin depth (Fair–Deep), undertone (Warm/Cool/Neutral) and your seasonal colour type (Spring/Summer/Autumn/Winter) |
| **Personal Colour Palette** | Season-specific palette plus hijab, clothing, makeup and styling suggestions |
| **Foundation Shade Matcher** | Brand → product → preference flow returning ranked shade recommendations with compatibility scores |
| **Shade Comparison** | Select 2–4 shades and compare swatches, undertones, depth and scores side by side |
| **Favourites** | Save and remove favourite foundation shades (stored locally) |
| **Foundation Brands Directory** | Searchable, filterable catalogue of brands and products with demonstration shade records |
| **My Beauty Profile** | Saved colour profile, palette, favourite shades and recommendations in one place |

## 🛠 Technology Stack

- **Framework:** Next.js 14 (App Router, JavaScript)
- **Styling:** Tailwind CSS 3.4 with the SLAYDE AI design system
- **Fonts:** Playfair Display (headings) & Poppins (body) via `next/font`
- **State & storage:** React hooks + browser `localStorage` (no backend database yet)
- **Runtime:** Node.js ≥ 18

> **No external services are required.** There are no API keys, no environment variables and no database — everything runs in the browser.

## 📁 Project Structure

```
slayed-ai/
├─ app/
│  ├─ page.js                  # Home
│  ├─ layout.js                # Root layout, fonts, metadata
│  ├─ globals.css              # Tailwind layers + shared component classes
│  ├─ colour-analysis/page.jsx # Upload → analysis → results flow
│  ├─ shade-matcher/page.jsx   # Brand/product/preference → recommendations
│  ├─ foundation-brands/page.jsx # Brand directory with search & filters
│  ├─ my-beauty-profile/page.jsx # Saved profile, favourites, recommendations
│  └─ about/page.jsx           # About the project and team
├─ components/
│  ├─ Navbar.jsx, Footer.jsx   # Shared layout components
│  ├─ colour/                  # UploadStep, LoadingStep, ResultsStep, SeasonalPalettes
│  └─ shade/                   # ShadeCard, FavouriteButton, ComparisonTray, ComparisonModal
├─ lib/
│  ├─ colourAnalysis.js        # Colour result contract, season data, DEMO analysis
│  ├─ shadeMatcher.js          # Shade match contract, demo catalogue & matching
│  ├─ brandDirectory.js        # Demo brand/product/shade directory data
│  └─ favourites.js            # localStorage favourites helpers
├─ tailwind.config.js          # Brand palette & design tokens
└─ package.json
```

## 🚀 Installation

```bash
# clone the repository, then:
cd slayed-ai
npm install
```

## ▶️ Running the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

For an optimised production build:

```bash
npm run build
npm start
```

## ⚠️ Current Demo Limitations

- **Colour analysis is demo mode.** Results are generated from sample logic, not real AI. The integration point for the real engine is marked in `app/colour-analysis/page.jsx` and `lib/colourAnalysis.js`.
- **Foundation data is illustrative.** Shade names, codes, swatches and products are demo samples — not official product specifications or verified matches. Integration points for the real database are marked in `lib/shadeMatcher.js` and `lib/brandDirectory.js`.
- **A "try with a sample photo" helper** exists on the Colour Analysis page for testing without uploading a real photo.
- **No accounts or cloud storage.** The beauty profile and favourites live in browser `localStorage` on the current device only.
- **Recommendation scores are demo values**, not dermatological or cosmetic advice.

## 👥 Team Responsibilities

| Member | Responsibility |
|---|---|
| **Member 1** | Frontend Development — pages, components, design system, user flows |
| **Member 2** | AI Skin Analysis — MediaPipe/OpenCV skin, undertone & season classification. Integration point: replace `demoAnalysePhoto()` in `lib/colourAnalysis.js` (must return the `ColourAnalysisResult` shape) |
| **Member 3** | Foundation Database & Recommendation — real product/shade data and matching algorithm. Integration points: replace demo catalogue in `lib/brandDirectory.js` and `demoMatchShades()` in `lib/shadeMatcher.js` (must return the `RecommendationSet` shape) |

The data contracts both teammates must follow are documented as typedefs at the top of `lib/colourAnalysis.js` and `lib/shadeMatcher.js`.

---

© 2026 SLAYDE AI · Created by Ctrl Freaks
