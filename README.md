# EmberPixel

**Prepare photos and artwork for laser engraving — in your browser, without uploading your images.**

EmberPixel is an independent, community-driven tool originally built by Raven Kaw Studios for the Gweike MCore / M-Laser workflow. It also supports other laser workflows that accept prepared raster images.

**Version 2.33.4 — Community release.** Real-world machine and material testing is still in progress. Feedback, forks and contributions are welcome.

## Get started

1. [Download the latest release](https://github.com/derrabe1980/EmberPixel-Community/releases/latest), or clone the repository to contribute.
2. Extract the archive and open `index.html` in your preferred modern desktop browser. On Windows, `Open-EmberPixel.cmd` opens your registered default HTTPS browser.
3. Read the [Illustrated User Guide](USER-MANUAL.md), especially the DPI calibration section, before your first engraving. A printable HTML edition is included at 'docs/guide.html' when you download the current repository ZIP.

No installation, account, password, or internet connection is required to use the extracted app. All image processing and saved settings are local to your browser. An optional startup check requests public release metadata from GitHub; it does not send your artwork, settings or project data. Click **Check updates** to review changes, download a new version, or turn off automatic checks. Updates never replace your files automatically.

## Features

- Automatic version checks with release notes, direct ZIP downloads, a complete changelog link and an offline/manual fallback.

- DPI calibration: enhanced test sheets, native DPI rows, coded-label recognition, scan alignment and verified machine/head profiles.
- Import photographs, artwork and supported classic TIFF files; crop to dimensions in inches or millimeters, erase backgrounds and adjust tone.
- Optional Pretreated Wood photo compensation for darker marks and reduced dot coverage; physical results require validation.
- Multiple dithering patterns, polarity, material simulations, before/after preview, loupe, undo/redo and editable projects.
- Whole-mm M-Laser exports with borderless proportional Fill canvas by default, optional Preserve image or Stretch to fit modes.
- Export PNG, BMP, compatible SVG or tiled PNGs. Native calibration targets fit within 100 x 150 mm.

For M-Laser/PIC Convert, use the prepared PNG, avoid re-dithering, confirm the displayed dimensions and native interval, and validate on approved scrap.

## Help test EmberPixel

We particularly welcome results from other laser models, different laser heads, materials, browsers and operating systems. [Open an issue](https://github.com/derrabe1980/EmberPixel-Community/issues/new/choose) for a bug or feature suggestion. Share reproducible steps and only images you have permission to share.

EmberPixel does **not** connect to, configure or control your laser. It is not official Gweike software. Previews and scan scores are estimates, not guaranteed physical results or safe settings. Follow machine documentation, use approved materials, appropriate protection and extraction, and supervise all engraving.

## Contribute

Fork the repository and submit a pull request. See [CONTRIBUTING.md](CONTRIBUTING.md). Modify the source modules in `src/` and rebuild the standalone file:

```sh
python tools/build.py
python tools/build.py --check
python tools/security_scan.py
```

See [CHANGELOG.md](CHANGELOG.md), [START-HERE.txt](START-HERE.txt), and [USER-MANUAL.md](USER-MANUAL.md).

## License

Copyright © 2026 Raven Kaw Studios.

EmberPixel is licensed under the GNU General Public License, version 3 (GPL-3.0-only). You may use, study, modify and redistribute it under the terms in [LICENSE](LICENSE). The software is provided without warranty. Forks are welcome; do not represent an unofficial modification as the official Raven Kaw Studios release.

The private WordPress deployment and earlier development history are not included. This repository contains the offline application and its source.
