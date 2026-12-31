# 2.33.4 Community release

- Automatically check for newer published Community releases when online; manually recheck or disable startup checks.
- Review the installed/latest versions and release notes, open the full changelog, and choose whether to download the ZIP. Nothing installs or overwrites files automatically.
- The only network request is a credentials-free GET to GitHub public release metadata; image processing, projects and settings remain local and available offline.

# 2.33.3 Community release

- Added the generic Pretreated Wood surface: darker-mark preview and optional brightness/coverage recommendations for photos to help preserve tonal separation. Untreated presets, machine DPI, line art and threshold behavior are unchanged.
- Selecting a surface alone changes the preview; apply Recommendations to change the export. Validate physical results before full jobs.

# Public community release: 2.33.2

First GPL-3.0 open-source snapshot. Application version and behavior unchanged from the tested alpha.

## 2.33.2 Alpha

- Crop to physical size: millimeters/inches, exact aspect-locked center fit with proportional resize and reposition, apply output dimensions, cancel/undo. Whole-mm export remains explicit.

## 2.33.1 Alpha

- Added three whole-mm sizing modes, default borderless proportional Fill canvas; preserve padding and explicit stretch options. All export formats, masks, preview and project history share geometry. Older projects keep padding.

## 2.33 Alpha

- Direct Remove background in Image & size, local automatic edge-color segmentation, click erase and restore brushes, mask-only color previews, refinement, crop to remaining subject, cancel/undo and project persistence. No photo upload or model download.

# EmberPixel release history

The project is in pre-beta. See the [current manual](USER-MANUAL.md) for instructions; the notes below describe changes over time, not a second set of setup steps.

| Version | Highlights |
|---|---|
| 2.32 | Bounded raster/TIFF imports, constrained first-image decoder and browser-local settings. |
| 2.29 | Verified machine/head DPI defaults, separate records for CO₂, fiber and other setups; startup persistence and JSON backup. |
| 2.28 | Custom 2–20 DPI values in any order, coded row labels and automatic recognition. |
| 2.23–2.27 | Enhanced native and screening targets, perspective correction, improved ranking, complete editable project saving, setup-aware profiles, shared EmberMaterial format, modular offline build and regression tests. |
| 2.22 | Combined DPI range test sheet; native rows remain the confirmation workflow. |
| 2.21 | Default-browser launcher and classic TIFF input. |
| 2.20 | Photo preparation retained in EmberPixel; power/speed material testing separated into EmberMaterial. |
| 2.17 | Saved profiles, native multi-row DPI comparisons, line targets and downloadable feedback. |
| 2.12 | Basswood tonal-response DPI suggestions; separate next-test strips. |
| 2.11 | Automatic strip-photo detection and nearby wood-color compensation. |
| 2.10 | Improved basswood preview/photo recommendations and reference strip. |
| 2.6–2.9 | Local image analysis and optional recommendations, crop controls integrated into preview, guided workflow. |
| 2.3–2.5 | Before/after and loupe, advanced tone controls, Blue Noise/Adaptive, masks, curved text, tiling, dot coverage and shadow compression. |
| 1.x–2.2 | Core local crop, physical size/DPI, patterns, PNG/BMP/SVG, recovery, material simulation and image layers. |

The community repository begins with the tested 2.33.2 snapshot; earlier private development history is not part of this repository.

The 2.29 GitHub publishing workflow passed its automated browser checks. Physical laser and material testing is still necessary before calling the app beta-ready.
