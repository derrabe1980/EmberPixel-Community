# EmberPixel Illustrated User Manual

**For version 2.33.4 Community release** · [Latest release](https://github.com/derrabe1980/EmberPixel-Community/releases/latest) · [Project home](README.md)

EmberPixel prepares images for laser engraving in your own desktop browser. This guide starts with establishing a verified engraving DPI, then takes you through your first photo. You do not need to repeat machine calibration for every image.

> **Material and machine safety:** Real-world machine validation is still in progress. EmberPixel does not connect to, configure or operate a laser. Follow your machine's documentation, use approved materials and verified layer settings, maintain protection and extraction, and supervise every engraving. Never treat a simulated preview or a test-sheet score as proof of a safe or optimal physical job.

Some screenshots were captured in earlier alpha builds demonstrating the same controls; the written instructions and newer crop/size screenshots cover the workflow; the Pretreated Wood preset is described below. Any sample DPI rankings shown are illustrations, not machine recommendations.

## Contents

1. [First-time setup: calibrate your DPI](#1-first-time-setup-calibrate-your-dpi)
2. [Prepare your first image](#2-prepare-your-first-image)
3. [Choose a material and pattern](#3-choose-a-material-and-pattern)
4. [Fine-tune and preview](#4-fine-tune-and-preview)
5. [Export and check the file](#5-export-and-check-the-file)
6. [Save, reopen and back up your work](#6-save-reopen-and-back-up-your-work)
7. [Optional material calibration](#7-optional-material-calibration)
8. [Troubleshooting](#8-troubleshooting)

## 1. First-time setup: calibrate your DPI

Calibration sheet sizing: new exports fit within 100 mm width × 150 mm height. Patterns are generated directly at their specified native DPI, not scaled after dithering. PNG resolution metadata and the exact dimensions in the filename and import instructions agree within rounding. If laser software ignores PNG resolution metadata, manually enter those dimensions before engraving. For previous full-size scans, select the correct earlier layout under Scan layout. Large low-DPI enhanced lists may require fewer rows to keep coded labels readable.

### 1A. Open the app locally

1. Download the desired build using **Code > Download ZIP** on its branch, or choose a packaged version from [Releases](https://github.com/derrabe1980/EmberPixel-Community/releases).
2. Extract the ZIP. Open `index.html` in a current desktop browser (Firefox or Chromium). Windows users can run `Open-EmberPixel.cmd` to use their default browser.
3. The sample landscape opens. Leave it in place while calibrating; you do not need to upload a photo.
4. Choose **Profiles & tools** in the toolbar.

No account or internet connection is needed to use the extracted application.

### Updating EmberPixel

EmberPixel checks for a newer published Community release at startup when online. If one is available, the notice displays the installed and latest versions, the release notes and a link to the full changelog. Choose **Download update (ZIP)** or **Later / Close**. Before extracting a new version, save your project and back up profiles. The browser does not install or overwrite your existing copy automatically. **Check updates** in the header opens this window; uncheck **Automatically check for updates on startup** to disable automatic checks. The only request is a credentials-free public release metadata GET from GitHub; all image processing remains local. Offline or unavailable? Keep editing and check again later.

![Opening EmberPixel with the sample landscape and Profiles & tools button](docs/screenshots/01-open.jpg)

### 1B. Understand DPI before testing

DPI means dots per inch: the resolution of the image's engraving grid. Lower DPI gives wider spacing between dots; higher DPI places dots closer together. More dots do not automatically produce a better engraving. Closely spaced marks may blend together, reducing detail or contrast.

**mm per dot = 25.4 ÷ DPI**

| Example DPI | Dot spacing (mm) |
|---:|---:|
| 150 | 0.1693 |
| 200 | 0.1270 |
| 250 | 0.1016 |
| 254 | 0.1000 |
| 300 | 0.0847 |

These are examples, not recommended machine settings. Use values your receiving laser software and equipment support. The best starting resolution depends on the laser head, optics, focus and actual mark size. The physical optimal result can also change with material, heat and engraving parameters.

Your goal is to establish a practical, verified **machine/head DPI default**, separate from any material-specific tonal correction.

### 1C. Create your comparison targets

1. Select **Profiles & tools → Compare DPI**.
2. Leave **Test target** on **Enhanced · tone, detail, dot and edge targets**. The Standard option exists for older tone-only test strips.
3. Under **DPI values**, choose **Evenly spaced range** and enter the minimum, maximum and row count, or choose **Custom DPI list — any row order**.
4. For example, enter `150, 200, 250, 300` in the custom list. You can enter 2–20 distinct whole-number DPI values within 61–2540, subject to your machine's supported range and the app's image limits. The labels follow the order entered.
5. Choose the download that fits your test method.

![Compare DPI with an example custom four-row enhanced target](docs/screenshots/02-compare-dpi.jpg)

*The DPI values, target preview and downloads are together in Compare DPI.*

![Generated combined screening sheet with DPI labels and registration marks](docs/screenshots/02b-combined-target.jpg)

*Example target for illustration only; download your own PNG or native ZIP from the application.*

| Download | What it does | When to use |
|---|---|---|
| **Download native DPI rows ZIP** | Each PNG uses its own resolution; the ZIP includes `layout.csv` and `range.json`. | Preferred for a real machine calibration. |
| **Download combined test PNG** | All rows are represented on a single carrier DPI grid. | Convenient preliminary screening only. |

**Important:** One combined PNG cannot change a physical laser's scan DPI between rows. If you start with the combined PNG, compare the promising candidates with separate native strips before saving a verified default. Do not treat that sheet as proof of actual varying scan intervals.

### 1D. Make a valid native test (recommended)

- Extract the native ZIP and read `layout.csv`. Targets and gaps are fitted within a maximum 100 × 150 mm area. The native ZIP lists each PNG’s pixel-accurate physical dimensions and position. The supplied layout is authoritative. Do not flatten the files into one image.
- Open each target in your laser software at its listed physical dimensions and actual native DPI/interval. If your controller cannot vary the interval by row or layer, run each as a separate job.
- For pre-rendered binary targets, preserve the original dot grid. Do not apply an additional dither, inversion, smoothing or resizing. Check that the importer preserves size, pixel count, polarity and interval before any real engraving.
- Record the machine make/model, laser head and rated watts, lens/optics, material and thickness, and the verified power/speed, focus, passes and other fixed parameters. Keep the physical setup and material consistent across the test rows. In EmberPixel, open **Profiles & tools → Profiles** and complete the setup fields before loading the test results (use N/A where appropriate).
- Engrave the targets on suitable scrap using your established, safe machine settings. Use your machine's manual for operation, approved materials and fire precautions. If you are unable to reproduce the same conditions, do not rely on the comparison.

**Combined PNG shortcut:** the top of Compare DPI shows the required carrier DPI and total physical dimensions. For enhanced 150/200/250/300 DPI rows the sheet fits 100 × 82 mm, with the default carrier 300 DPI. Your software must allow import at the shown carrier DPI and exact dimensions. Use the combined result only for screening, then run true native targets for the leading candidates.

### 1E. Scan or photograph the engraved targets

1. Lay the entire completed set flat, with row labels and all registration marks visible. Maintain the original top-to-bottom order and spacing.
2. Use an evenly lit, straight-on, high-resolution overhead photograph or scan. Avoid glare, shadows, perspective distortion and motion blur. Include the blank and solid patches. Each tonal strip must span at least 330 pixels across the patches in the image.
3. Return to **Profiles & tools → Compare DPI**. Select the same target design and choose the correct **Scanned sheet type**: **Native DPI rows · actual tests** or **Combined PNG · screening**.
4. For native targets, optionally restore the extracted `range.json` so EmberPixel knows the exact row order. Select **Load one photo or scan of the engraved set**.
5. EmberPixel attempts to recognize the coded DPI labels on its enhanced targets and correct their perspective. Check every displayed row label and the sample positions against your actual test. The coded markers are not general-purpose text OCR.
6. If the automatic result is wrong, enter the actual DPI values manually, choose the matching target design, try **Auto-register markers**, or choose **Four-corner correction** and click the outer corners clockwise from the top left. **Use original photo** resets alignment. Check the preview before proceeding.
7. Choose **Analyze rows**. If alignment or scan quality is rejected, retake the photo rather than forcing unreliable measurements.

![Scan review and Analyze rows controls](docs/screenshots/03-scan-review.jpg)

*This screenshot uses generated test artwork to demonstrate the controls, not a physical engraving result. Upload your own engraved targets for a real calibration.*

### 1F. Interpret and verify the result

![Example combined screening candidate ranking](docs/screenshots/03b-screening-results.jpg)

*Demonstration using digital test artwork, not a real engraving; the displayed candidate is not a recommended machine setting.*

The app compares tonal separation, absolute contrast, tone error and, where the enhanced scan is sufficiently detailed, line, dot and edge estimates. Low contrast, uneven patches or insufficient sampling are warnings. The recommended DPI is a candidate, not a guarantee. Use your own visual inspection too: look for distinct fine lines in both directions, separated dots and legible detail without excessive blending.

- For a combined PNG, use **Set candidate DPI for native retest**, then compare the leading candidate(s) at their own true intervals. The combined-screening result is not a material curve.
- For separate native results, check the quality and confidence report. If candidates are close or warnings appear, repeat the promising native tests. Individual tests, tonal strips and a separate 24 × 12 mm line target are available below the comparison section. A single native strip alone does not establish that its DPI is better than other candidates.
- If using the optional line target, record the finest group whose horizontal and vertical lines are both distinguishable. When every candidate has a rating, the app uses those ratings to refine the ranking.
- Stop and re-check if the measured ranking contradicts the real engraving. Check the original test labels, dimensions, material, focus and lighting.

### 1G. Save the verified machine DPI as your default

Once you have confirmed a candidate from a real native engraving:

1. On the native comparison result choose **Store verified machine DPI…**. Alternatively select **Machine DPI defaults** beside the DPI field or in **Profiles & tools → Profiles**.
2. Fill in **Machine make / model**, **Laser head**, **Rated power (W)**, optional **Optics / lens**, and the **Verified native DPI**. The head and optics distinguish setups (CO₂, fiber, diode or other).
3. Only when you have actually tested the native DPI, check the confirmation box, then choose **Store verified DPI as startup default**.
4. Check the saved status and close/reopen the app to confirm the DPI and mm/dot load correctly. A saved editable project can still restore its own DPI.
5. Use **Export machine defaults JSON** to store a backup. Browser local storage can differ when the HTML file is renamed, moved, opened in another browser or upgraded. Import this backup into the new copy.

![Machine DPI defaults form](docs/screenshots/04-machine-default.jpg)

*Illustrative form values only; the confirmation box must stay unchecked until a real native test verifies the selected DPI.*

For a dual-laser machine, make separate records for CO₂ and fiber after testing each head. Use **Use selected & set startup default** to switch. Changing the head or machine clears mismatched material setup parameters and pauses incompatible material curves. A machine DPI baseline is useful for ordinary projects, but verify again after significant optics, hardware or focus changes or when material results demand a different interval. Do not assume one DPI is optimal for every material.

## 2. Prepare your first image

Once your startup DPI is established, the four numbered tabs guide every routine project.

1. Select **Image & size → Open image** or drag in a supported still image. PNG, JPEG, BMP, WebP and supported TIFF files can be used. Transparencies become white. Start from an undithered original if possible.
2. Select **Crop** above the preview. Drag the corner/edge handles or the four trim sliders; drag inside to reposition. Choose **Apply crop** to keep it, **Cancel** or Escape to discard. Undo can reverse a completed crop.
3. Choose millimeters or inches and enter your finished dimensions. Leave **Link output size to crop ratio** enabled to preserve proportions; turn it off to set width and height independently. Use **Fit to output ratio** if you want to fill a fixed frame without stretching.
4. Leave your verified machine DPI in place unless this particular job calls for a different value. DPI and mm/dot are linked; the final pixel count is rounded to whole pixels. For example, 100 × 150 mm at 254 DPI is 1000 × 1500 pixels.
5. Optional: use **Circular crop** for round blanks, freehand masks or background removal, and + Text/+ Image layers for lettering/logos. All layers share the artwork's tone, dither and inversion processing. The output canvas remains rectangular; masked areas are blank.

![Integrated crop handles and trim controls](docs/screenshots/05-crop.jpg)

![Output size, linked dimensions, DPI and whole-millimeter export controls](docs/screenshots/05b-size-controls.jpg)

*Crop in the preview, with trimming controls at the left. Apply before continuing.*

### Crop to an exact physical size (2.33.2 Alpha)

Open **Crop** and choose **Crop rectangle**. Under **Crop to physical size**, select millimeters or inches and enter your canvas width and height, for example 6.875 x 10 in. Select **Fit crop to size**. The largest centered crop with that exact shape is selected without distortion. Drag the rectangle to position it, or drag a handle to resize proportionally. **Unlock crop shape** returns to free-form trim. Select **Apply crop** to adopt the crop and its requested output dimensions, or **Cancel** to discard the changes. Changing units converts the entered values; a new fit is required after editing the size. M-Laser still receives whole-mm canvas dimensions, shown in the crop summary (175 x 254 mm in the example), with your selected sizing mode. DPI is unchanged.

![Crop rectangle with exact 6.875 by 10-inch physical dimensions](docs/screenshots/05e-physical-crop.jpg)

### Remove an unwanted background (2.33.2 Alpha)

In **Image & size**, select **Remove background**. Choose **Auto erase edge color** for simple backgrounds or click a connected region to erase it. Adjust Color tolerance and rerun Auto, or choose **Erase** and **Restore** in the Tool menu for brush cleanup. Edge refinement erases one or two additional preview pixels; use sparingly for hair and fur. Choose red overlay, white, black or transparent **Mask preview** to inspect the cutout. These are editing previews only; removed areas always export as unmarked white pixels, including with inversion. The eraser is local color-based segmentation, not a semantic AI model, so complex backgrounds may require manual cleanup. Choose **Crop to remaining subject** to trim the frame with a small margin. Select **Apply crop** to keep changes, **Cancel** to discard them, or **Restore all masked areas** to clear the mask. Project save preserves the mask. Review the output before engraving.

![Background removal with red mask overlay](docs/screenshots/05c-background-eraser.jpg)

![White mask preview of the remaining subject](docs/screenshots/05d-background-cutout.jpg)

## 3. Choose a material and pattern

1. Open **Material & style**.
2. Select **Surface** to estimate how the marks may appear on the intended material (for example, Basswood). A simulated surface, grain and dot spread do not change the exported pixels. They are visual estimates, not proof of the engraving depth or shade.
3. Choose an artwork style or leave auto-detection on. Choose a dithering pattern. For a light mark on a dark material, consider **Invert image**. It changes actual output; check **Show raw dots** to inspect polarity and avoid double inversion.

**Pretreated Wood (2.33.3):** For wood that produces especially dark marks, choose **Pretreated Wood**, open **Recommendations**, and review and apply the suggested processing changes. The preset lifts photo brightness and reduces dither dot coverage; compare **Show raw dots** and test on a small piece of the same material before engraving a full image. Selecting the surface alone only changes the simulated preview. Line art and threshold output keep their usual recommendations.

Dithering turns gray tones into a pattern of dark/light marks. Use the visual preview to compare, then verify on scrap.

| Pattern | Try it for |
|---|---|
| Floyd–Steinberg | Detailed photos and sharp edges |
| Stucki | Fur, feathers, wildlife and texture |
| Jarvis–Judice–Ninke | Soft portraits and smooth gradients |
| Atkinson | High-contrast illustrations and bold portraits |
| Burkes | Architecture and textured landscapes |
| Sierra / Sierra Lite | Soft shadows and skies / smaller sharp artwork |
| Bayer 4×4 | Geometric patterns or retro shading |
| Blue Noise | Scattered dots with less directional patterning |
| Adaptive | Fine edges against smoother backgrounds |
| Threshold | Logos, text, line art |
| Grayscale | Continuous gray for a receiving workflow that will dither or process it |

No one pattern wins on every image or material. Do not dither an already dithered export again.

![Material and style controls alongside the proof](docs/screenshots/06-material.jpg)

## 4. Fine-tune and preview

Select **Recommendations**. EmberPixel analyzes the visible crop and layers and proposes adjustments suited to the selected surface and artwork type.

- Compare **Now** and **Suggested**. Use the orange **Apply changes** button if useful (its label shows the number of changes), or open **Sliders** and fine-tune manually. **Undo** reverses applied adjustments. Recommendations do not silently change your output size, DPI or machine settings.
- Adjust brightness, contrast, gamma and black/white points for overall tone; Shadows and Highlights for dark and pale detail; Clarity and Texture for local contrast; Sharpening for edges.
- **Dot coverage** changes how many black dots remain after dithering, not their spacing. Lower settings can remove fine lines. **Shadow compression** lifts dense dark tones before dithering.
- Drag the before/after divider to compare the framed source against the proof. Toggle **Show raw dots** to inspect what exports, or pause the loupe to see actual export pixels after processing. The normal preview is reduced in resolution for responsiveness; full output can differ slightly at fine scale.
- Check the histogram/clipping warnings. Solid areas can be intentional, but inspect crushed shadows and washed-out highlights. For an exact comparison, export and open the PNG at 100%.

*Review suggestions; the app will not automatically apply them.*

![Recommendations showing current and suggested values](docs/screenshots/07-recommendations.jpg)

## 5. Export and check the file

1. Open **Export**. Confirm final size, DPI/mm per dot, pixel count and polarity. Enter an export filename. Wait for **Ready**.
2. For photo engraving in Gweike M-Laser/PIC Convert, start with **PNG**. Exported files are image assets, not machine commands.
3. **BMP** is an uncompressed 24-bit Windows alternative; **SVG** is available as an embedded raster or filled-path vector-style output for compatible receiving apps. Dense photos can exceed the filled-run limit, and M-Laser may reject embedded SVG. Use PNG in that case. **Recover PNG from SVG** can extract the image from an original EmberPixel embedded SVG.
4. For a large artwork that needs parts, **Slice into PNG tiles** produces a ZIP with individual numbered tiles and `layout.csv` after dithering the full canvas. Confirm every tile's physical size and alignment.
5. Save the file before closing the browser.

![Export tab with the current proof and image download options](docs/screenshots/08-export.jpg)

### M-Laser / PIC Convert transfer checklist

- Open the exported PNG in PIC Convert. For an already dithered image choose **Bitmap Algorithm → None**, not another dither. Leave additional processing off. Gray output intended for another program's processing is a separate workflow.
- Enter the exact canvas dimensions manually and check the imported pixel count and line interval. EmberPixel always exports whole millimeters for M-Laser. Use the displayed whole-mm canvas dimensions. Fill canvas (default) avoids artificial white margins with a small center crop; Preserve image adds white margins instead; Stretch to fit may slightly distort proportions. Verify sizing in the receiver.
- The release ZIP includes `Check-31x53mm.png` and BMP for a **software-only** import check. The PNG is 310 × 530 pixels at 254 DPI, 31 × 53 mm; Density 10 reproduced the 0.1 mm grid in an earlier PIC Convert 1.14 software test. This verifies a particular sample, not all software versions or density settings. Recheck each actual job.
- Inspect the converter's preview for orientation, size, missing margins and polarity. At other densities or after resizing, independently verify the grid and physical dimensions. PIC Convert handles the machine-specific conversion; EmberPixel does not generate controller-ready G-code.
- Use the machine manufacturer's instructions for layer parameters, focus, approved materials and safe operation. Do not begin a real job merely because a digital preview looks correct.

## 6. Save, reopen and back up your work

EmberPixel uses several different kinds of saves. They serve different purposes.

| Save | What it retains | When to use |
|---|---|---|
| **Save project** / **Open project** | Decoded source image, crop, masks, layers, physical dimensions, image processing, setup and calibration | Continue an editable job later |
| **Save JSON** / **Load JSON** | Processing settings such as tone, pattern, DPI and surface | Reuse an image-preparation preset |
| **Profiles → Save current settings / Export profiles** | Named processing setups and compatible measured material curves | Reuse or back up a material/setup profile |
| **Machine DPI defaults → Export machine defaults JSON** | Verified defaults by machine/head/optics | Restore DPI defaults after an update or move |
| **Export PNG/BMP/SVG** | Flattened prepared artwork | Transfer to engraving software |

Project files use `.emberpixel.json`, limited to 180 MB. TIFF projects store decoded PNG pixels rather than the original TIFF or its metadata. Keep original files independently. The app does not automatically save your full project. Export backups before upgrading or moving the standalone HTML; local browser storage depends on browser and file location. Only share profiles intentionally; they can include setup notes.

## 7. Optional material calibration

Machine DPI calibration establishes a spacing baseline. Material calibration separately measures how that particular surface responds to dots and is optional.

For basswood:

1. Complete the machine/setup fields in **Profiles** and enter the test DPI actually used. In **Material & style → Basswood calibration**, choose **Download reference PNG**. It is an 88 × 10 mm Stucki tonal strip with eleven patches (blank to solid). At 254 DPI it is 880 × 100 pixels.
2. Use the same verified material, focus and settings used for your comparison. Keep exact dimensions and native spacing, and preserve the original dots in the receiving software.
3. Photograph the strip straight-on with the blank end on the left, solid end on the right and some surrounding unmarked wood. Use even lighting with no flash or glare.
4. Choose **Load strip photo**, inspect the orange outline and make sure every sample point sits inside the correct patch. Redraw the box if necessary. If adjacent wood is shadowed or marked, disable local wood-color compensation. Choose **Use this strip** to activate the estimate.
5. Compare **Recommendations**, apply optional suggestions, and keep the profile only with the matching DPI and setup. An unbound scan is provisional; a saved curve with mismatched setup will pause. Save the measured profile and back it up to reuse later.

The photo is an estimate of appearance and tonal response, not beam width or safe laser power. The material profile is different from the verified machine/head DPI default. If you change material or settings, verify the outcome and create a new profile when necessary.

## 8. Troubleshooting

| Problem | What to check |
|---|---|
| Latest version looks old on GitHub | Open the [full Releases page](https://github.com/derrabe1980/EmberPixel-Community/releases); a pre-release is separate from the Latest full release. |
| App does not open | Extract the ZIP and open index.html in a modern desktop browser. Try another supported browser if needed. |
| DPI labels not recognized | Use a current enhanced EmberPixel target with all registration marks; choose correct scan type/design, manually enter row values and correct corners. |
| Scan says low contrast or alignment failed | Retake a straight-on, uniformly lit, higher-resolution scan; verify actual patch width and row labels. |
| Machine default did not persist | Use the same normal (not private) browser and local HTML location, check saved status, then import your machine-default JSON backup if needed. |
| Material curve paused | Check the selected DPI and exact machine/head/material/fixed setup fields. Retest if conditions differ. |
| Export is much larger than expected | Check dimensions, unit, DPI and pixel count. Browser memory or receiver limits may be lower than the app limit. Close extra tabs; reduce size/resolution if appropriate. |
| TIFF will not import | Classic grayscale/RGB/indexed TIFF with supported compression is accepted; unsupported TIFF types (including BigTIFF/float) need conversion. Only page one loads and 16-bit input becomes 8-bit for this photo workflow. |
| M-Laser reports a broken SVG | Use PNG; recover an embedded PNG from an original EmberPixel SVG if needed. |
| Engraving looks inverted | Review Show raw dots. Invert in EmberPixel only once and remove additional inversion in the receiver. |
| Physical detail differs from preview | Check imported grid, focus, material, extra dithering and actual machine setup. The preview is illustrative. Test on scrap. |

**Feedback:** Open **Profiles & tools → Feedback**, choose a category, describe the issue and use **Preview report** then **Download report**. Review optional diagnostic details before sharing. Nothing is automatically sent. Include the app version, browser, OS, converter version, exact steps, image dimensions and actual result. Screenshots are helpful; remove private information and attach the reviewed report to a [GitHub issue](https://github.com/derrabe1980/EmberPixel-Community/issues). A GitHub account is needed to file an issue, but not to download or use EmberPixel.

![Feedback form for a bug or improvement report](docs/screenshots/09-feedback.jpg)

---

[Back to project home](README.md) · [Community repository](https://github.com/derrabe1980/EmberPixel-Community)

### M-Laser whole-mm sizing (2.33.2 alpha)
Enter artwork dimensions normally; the export canvas rounds each dimension upward to the next whole millimeter. Already-integer sizes stay unchanged. Under **Image & size > Whole-mm sizing**, choose **Fill canvas** (default, proportional enlargement and centered crop), **Preserve image** (white padding, no crop), or **Stretch to fit** (independent X and Y resize). Review the preview and trim percentage before export. Older saved projects without this setting retain white padding. For example, 31.2 × 52.3 mm exports as 32 × 53 mm. Use the displayed canvas size in M-Laser. Calibration sheets and native row positions and sizes are integer millimeters, with a maximum overall sheet of 100 × 150 mm. A four-row enhanced sheet at 150/200/250/300 DPI measures 100 × 82 mm; six rows measure 100 × 124 mm when the width is the limiting dimension. Select the original scan layout when analyzing a 2.30 or earlier sheet. Pixel counts and PNG density metadata are quantized; actual M-Laser import size and native engraving performance still require operator verification.
