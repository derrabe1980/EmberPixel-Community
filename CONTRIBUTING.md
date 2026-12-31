# Contributing to EmberPixel

Thank you for helping improve laser photo preparation.

## Report an issue

Check existing issues before reporting. Include the version, browser and OS, laser model/head, material, exact steps, expected and actual results. For export issues include physical dimensions, units, DPI, sizing mode and file format. Never post credentials, personal images, project data or machine serial numbers. Use generated or permission-cleared sample images.

For calibration feedback, include test type (combined screening or native rows), tested DPI values, converter behavior and what you actually observed on approved scrap. Do not assume the highest score is the optimum setting.

## Submit a change

1. Fork and clone this repository, create a feature branch.
2. Edit `src/` and regenerate `index.html` using `python tools/build.py`.
3. Run the bundle and security checks and relevant browser regressions. Python 3.11+ is recommended.
4. Install test dependencies with `python -m pip install pillow playwright numpy` and `python -m playwright install chromium firefox`. Run from the repository root, for example `python test_physical_crop.py`. Some legacy regression scripts use /tmp paths and screenshots; run in Linux or WSL for those. Core tests run in CI.
5. Submit a small, focused pull request explaining the reason, tests, and any limitations. Include changes to docs or tests when applicable.

Keep image processing offline, do not add external network APIs beyond the isolated public release metadata check, preserve whole-mm M-Laser exports, do not introduce new machine-control features, and keep native calibration targets within 100 x 150 mm. Preserve project compatibility and browser-local privacy. Never add secrets or private deployment assets.

By submitting changes you agree that your contributions are available under the project's GPL-3.0-only license and that you have the right to contribute them. Please identify third-party code and its license before proposing new dependencies.

The maintainer reviews pull requests; public forks do not grant write access to the official repository.
