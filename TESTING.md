# Testing Fade

## Commands

- `node tests/engine.test.mjs` runs seven synthetic and encoder tests.
- `python3 tests/phantom.py "/path/to/original.png" circle` checks a temporary copy using Pillow and Node. Use `rounded` for the rounded-square variant.
- `python3 tests/browser.py google-chrome` or `python3 tests/browser.py firefox` uses a temporary static production package, loopback HTTP server and isolated browser profile.

## Verified on Salem

- Seven automated checks passed. They cover full per-pixel comparisons for circular, rounded-square, transparent and multicolour fixtures, plus manual mode, ZIP records and PNG encoding.
- The original circular Phantom passed at 1254 × 1254. All 437,398 already-transparent pixels stayed transparent. The test verified 75,181 sampled near-opaque interior pure-black pixels at RGBA 0,0,0,255, 369,492 sampled artwork pixels unchanged and 33,757 antialiased edge pixels unchanged. The source hash was unchanged.
- The two opaque Phantom variants passed corner transparency and central artwork checks at 2000 × 2000. Circular processing removed 1,137,893 pixels and preserved 148,818 sampled interior black and 982,075 sampled artwork pixels. Rounded-square processing removed 148,433 pixels and preserved 135,232 sampled interior black and 995,661 sampled artwork pixels. The full-image boundary audit below supersedes the sampled checks.

## Real-device acceptance

Run a transparent and opaque logo through capture, correction and export. Check a complex photo, slow-device response, a cancelled batch, offline restart, ZIP extraction, touch zoom and installation where supported. Verify a private source image with the Phantom script after any engine change. Keep private fixtures out of Git and Pages. Run large real-image batches only after validating logo output.

## Production and performance

- The explicit Pages allowlist packaged successfully to 64 KiB on disk. Headless Google Chrome 158 and Firefox 161 passed desktop and 390-pixel layout checks, a two-image worker batch, pixel checks, keyboard brush correction, undo/redo, offline reload and offline processing with app network requests unavailable.
- A separate ZIP containing two entries, including a Unicode filename, passed Python ZIP archive integrity validation.
- On Salem, an engine-only run on a synthetic four-megapixel logo took approximately 192 ms. This excludes browser decoding, PNG encoding and UI work. Android memory and timing remain unmeasured.
- Manual installation UI, physical touch, full assistive-technology testing and real-device memory testing remain pending.

## Full opaque Phantom verification

Both variants retained their 2000 × 2000 dimensions. The test derives a reference from the original PNG by finding the highlighted perimeter pixels in every row and column. It checks every output pixel against the resulting interior, border, exterior and transition regions. Inside the outline, RGBA must be identical. Beyond the eight-pixel transition allowance, alpha must be zero. Any solid pixels in the transition must retain their original RGBA. Fractional-alpha pixels must composite over black without becoming brighter than the original, within one RGB level.

| Variant | Unchanged interior | Unchanged perimeter markers | Pure black pixels in protected area | Exterior pixels with alpha zero | Fractional edge pixels |
| --- | ---: | ---: | ---: | ---: | ---: |
| Circular | 2,844,290 | 2,227 | 491,575 | 1,110,879 | 3,427 |
| Rounded square | 3,829,513 | 593 | 833,140 | 113,031 | 5,848 |

This is a full-pixel audit against a source-derived outline. The original files have opaque edges, so there is no original alpha matte to compare against in the narrow transition band. The PNG from the actual Chrome download flow for the circular variant and the PNG from Firefox for the rounded-square variant passed with the same counts. The optional browser smoke test takes a private opaque PNG path and a shape argument. The fixture and result stay on the loopback test harness.

## Privacy and security review

- The static app has no accounts, analytics, dependencies or image upload endpoints. It reads local files into browser memory, and the service worker caches application assets. Preview and export content stays in memory until the user downloads it.
- The document has a restrictive same-origin Content Security Policy and no-referrer policy. The service worker versions caches by app scope. The new launcher binds to loopback and stages only allowlisted public files.
- The launcher returned HTTP 404 for Git metadata, documentation, tests, private paths and directory listings. It returned HTTP 200 for the public app shell, JavaScript and manifest.
- Audited every reachable Git blob and the staged release-preparation files. The only image files were the two generated app icons. No private image, credential signature, personal email address or absolute home path was found. Review the file list, history and Pages payload again before publishing. Never stage private logos, unsanitized device test images or unpublished assets.

## Owner and device acceptance

### Salem and Hex

From the existing Nextcloud `MadeByRed/Apps/Fade` folder, run `./launch-fade`. If the sync client did not retain the executable bit, run `sh launch-fade`. Open http://localhost:8000 if the browser does not open automatically. On Hex, confirm the source files arrived through Nextcloud before testing. Use Firefox to test normal browser and offline operation, and a Chromium browser to test standalone installation where offered.

Process a circular and rounded-square logo at default settings. Inspect the outer border over black, white and transparency, compare the original, and confirm the exported PNG has the original dimensions. Erase and restore a small area and test undo and redo. Test a small batch, cancellation, PNG and ZIP downloads, and reloading after the app server is stopped.

### Sable 2.0

To test without public hosting, use USB forwarding from Salem if USB debugging is already enabled or you choose to enable it. Keep `./launch-fade --no-browser` running on Salem. Connect the phone over USB, approve Salem's debugging prompt on the phone, and run:

```sh
adb devices
adb reverse tcp:8000 tcp:8000
```

On Sable, open `http://localhost:8000` in Chrome. Test touch editing and zoom, one full-size logo, a small batch, cancellation and downloads. Try the browser's installation option, if offered. Reopen after removing the forwarding connection to check the cached app and process another image offline. Record browser version, image dimensions, queue size and any memory-related interruption. Remove the temporary forward with `adb reverse --remove tcp:8000`. A private HTTPS preview is an alternative if USB debugging is unavailable, subject to separate approval.

Physical device tests and browser-driven installation are pending.

## Phase 2 release candidate

- Nine Node checks passed, including safe case-insensitive and Unicode-normalized ZIP names, and colour reduction that retains alpha and exact black.
- Headless Chrome and Firefox passed at desktop and 390-pixel mobile viewport widths under `/hollows-fade/`. Coverage included thumbnails, queue completion, batch processing, original and result views, keyboard brush correction, undo and redo, and reloading and processing with the app network unavailable.
- Both browsers verified the bulk archive filename, duplicate entry suffixes, lossless decoded pixels, original export dimensions, colour-reduced alpha and black, and an explicit target resize. A test image over 1 MB stayed at full quality and dimensions when both limits were 100%, and resized from 720 × 720 to 360 × 360 only after the limit was changed to 50%.
- The opaque circular Phantom download in Chrome and opaque rounded-square Phantom download in Firefox repeated the full-image boundary audit with the prior counts.
- Chrome DevTools reported no installability errors on localhost. Physical install, standalone launch and touch tests on Hex and Sable 2.0 are pending. Hosted HTTPS and live GitHub Actions execution are pending approval.
- The production workflow is manual and publishes the same allowlisted directory used by the local smoke test. The removal engine and MadeByRed storage policy are unchanged.
- The production allowlist contained 13 static app files. A review of 58 Git path and blob pairs across history and the index found only the two generated icons and no private images, credential signatures or absolute home paths.

## Branding and custom-domain candidate

- Chrome and Firefox passed the browser suite at both `/` and `/hollows-fade/`, including offline processing, the corresponding service-worker scope and cache version 5. Use `FADE_TEST_ROOT=1` with the browser test to simulate the custom-domain root.
- Desktop and mobile previews were inspected. The stylesheet and temporary icons were checked for grayscale and pure-red values. Matte silver on secondary black measured 10.46:1 and white on blood red measured 10.01:1. Chrome reported no installability errors on localhost.
- Parsed the Pages workflow and ran its hostname check locally with the intended domain and the default Pages hostname. GitHub, DNS and live HTTPS checks await approval.

## Final branding preflight

- The supplied candidate was a 1254 × 1254 RGBA PNG with 95,505 alpha-zero pixels, including all four corners. Its centre was RGBA (0, 0, 0, 253), and it contained zero pixels with RGBA (0, 0, 0, 255). Full interior opacity could not be verified. The source was left intact and excluded from Git and the static package.
- Chrome at the custom-domain root and Firefox at the Pages project subpath passed the expanded layout, export and offline suites with cache version 6. The two opaque Phantom browser outputs repeated the reference boundary checks.

## Official logo verification

- The saved `Fade.png` retained its 1254 × 1254 dimensions and matched the source RGB channels byte-for-byte across all 1,572,516 pixels. The original file's SHA-256 was unchanged.
- The source-derived silhouette contains 1,451,435 fully opaque pixels, including 276,902 exact RGBA (0, 0, 0, 255) pixels. The centre is exact opaque black. Outside the outer edge band, all 111,169 pixels have alpha 0. The 8,813 fractional-alpha samples in that band match the source exactly.
- The original artwork is kept out of Git and the Pages package. The corrected asset is tracked. The package uses the resized header and PWA PNGs, a 16, 32 and 48 pixel ICO, a 180 pixel Apple touch icon and a separately padded 512 pixel maskable icon.
- To repeat the full-source comparison without writing any files, run `python3 -B tests/branding.py --verify-only /path/to/original.png`.
- All nine Node tests passed. Chrome at the custom-domain root and Firefox at the Pages project subpath passed the final browser suite with the official icon assets, offline cache version 7 and unchanged Phantom boundary results. Chrome reported no PWA installability errors. Real-device installation and live public hosting remain untested.

## v1.0.0 pre-publication checks

- Reviewed the reachable history and the release index for private images, credentials, personal email addresses and private paths. The released artwork is limited to the approved corrected Fade logo and its icon derivatives. The original source remains ignored.
- Verified the 18-file Pages allowlist, including the MIT license and branding notice. Browser scripts and cached assets use same-origin paths. Chrome and Firefox passed the release candidate's local export and offline suites. All nine automated tests passed.
- Production certificate, HTTPS enforcement, service worker and installability verification are pending the repository deployment and DNS connection.

## v1.0.0 production verification

- Both authoritative Cloudflare nameservers, Cloudflare's public resolver and
  Google's public resolver returned the expected CNAME.
- Verified the trusted Let's Encrypt certificate for `fade.thehollows.uk` and
  HTTPS responses on all four resolved GitHub Pages IPv4 edges. GitHub Pages
  HTTPS enforcement is enabled and the HTTP URL redirects to HTTPS.
- Chrome reported no installability errors at the live HTTPS origin. The
  service worker controlled the site root. After disabling the browser network,
  the production app reloaded with the official logo and a synthetic circular
  logo test returned RGBA (0, 0, 0, 0) at a corner and RGBA (0, 0, 0, 255) at
  its centre.

## v1.1.0 local preview

- All nine automated checks passed. Chrome and Firefox passed the refactored
  navigation, responsive editor, export, ZIP and cache version 8 checks.
  The original opaque Phantom boundaries passed their full Chrome and Firefox
  checks. Chrome reported no installability errors on localhost.
- The approved icon's RGB channels were unchanged during alpha correction.
  The source-derived outline contains 1,389,084 fully opaque pixels, including
  77,681 exact pure black pixels. Outside its edge band, 173,688 pixels
  have alpha zero. The 9,720 fractional edge samples match the approved source.
  Standard PNG and ICO icons have transparent corners and exact opaque black pixels, including at 16 pixels. The separate Android
  maskable icon uses a black backing so the platform can apply its own mask.
- The owner-confirmed master crest is a byte-for-byte copy of
  `Main Crest Detailed.png`. Chrome and Firefox verified centring beneath the
  title, the original 3:1 aspect ratio at desktop and mobile widths, and
  rendering after an offline reload with cache version 9.
  Physical installation and touch testing on Hex and Sable 2.0 remain pending.

### Compact viewport preview

Chrome and Firefox checked the compact editor at 1280 × 640 and 1024 × 600
CSS pixels. The page fit without vertical scrolling at those sizes, while
processing, export and history buttons stayed visible. Expanded export options
scrolled within their panel. The 320 and 390 pixel mobile checks and offline
reload checks passed with cache version 10.

### Approved horizontal banner

The supplied banner was saved losslessly after clearing the generated emblem
from its alpha channel. The saved banner has 743,196 alpha-zero pixels,
including each exterior corner. All remaining visible RGB values and their
alpha are exact. The original master crest remains byte-identical and is
centred as a separate layer.

Chrome and Firefox passed the short desktop viewport, mobile, export and
offline checks with cache version 11. The opaque circular and rounded-square
Phantom exports passed the full boundary comparison. Chrome reported no
local PWA installability errors.

### v1.1.0 review snapshot

The previously approved square artwork with the raven and two picture frames
is visible in About and remains the source of the browser and PWA icons.
The 180, 192 and 512 pixel icons match a fresh derivation from that source.
The opaque silhouette contains 77,681 exact RGBA (0, 0, 0, 255) pixels.
The exterior beyond the antialias band has alpha zero. All standard PNG and
ICO sizes have transparent corners. The maskable icon retains its black backing.

The banner's visible RGB and alpha match the approved preparation. The crest
matches the original byte for byte. All nine Node tests, the original
transparent circular Phantom, and the opaque rounded-square boundary audit
passed. A simulated service-worker run verified cache v12 precaching, stale
cache cleanup and offline shell responses at both the root and project path.

The loopback test server was blocked in the review environment. This snapshot
still needs the Chrome and Firefox UI runs for 100% zoom, single and batch
processing, compression, export, and offline operation, plus an actual PWA
installation and offline launch.

### Full-window v1.1.0 review snapshot

The new framed banner retains its original 2172 × 724 dimensions and visible
RGB. The interior is opaque, including 176,119 exact black pixels. The
exterior is transparent beyond the preserved antialiased edge. The square
logo and all installation icons match the pre-change backup byte for byte.

All nine Node tests and the transparent circular and opaque rounded-square
Phantom checks passed. Simulated cache v13 upgrades served the new banner
and offline shell at both the root and project path. The Chrome and Firefox suites now cover the full-window
frame, footer placement, desktop side-by-side previews, mobile preview
switching and the offline original preview. Both suites were blocked at
loopback socket creation in this environment. Browser layout, offline
processing and installation still require a run outside that restriction.

### Responsive workspace and corrected banner

The banner retains its 2172 × 724 dimensions. The source-derived interior
has alpha 255 and the exterior beyond the antialiased rim has alpha zero.
The pixel check verifies RGB 0, 0, 0 throughout the selected flat background
and exact source RGB wherever the artwork mask calls for full preservation.
The exact master crest is served as its original PNG and precached with
the banner. The square logo, favicon and PWA icons match the backup byte
for byte.

All nine Node tests and both Phantom checks passed. The browser suite adds
empty workspace, controls and footer checks at 960 × 650, 768 × 900,
390 × 740 and 320 × 570. Chrome and Firefox could not start their test servers
because loopback sockets are restricted in this environment.

### Half-screen desktop preview

The compact desktop grid gives the preview the remaining window height.
Processing and export actions and the footer have dedicated space. Queue
rows and expanded settings scroll inside their panels. The regression suite
checks no page scrolling with a long queue at 960 × 650, 768 × 900,
720 × 540 and 1100 × 500, and retains the larger desktop and phone cases.

All nine Node checks passed. Chrome and Firefox again stopped at loopback
socket creation, so the browser assertions remain pending. The packaged
preview was compared byte for byte with the approved build. Only the
responsive stylesheet and service-worker cache version changed.

### Compact background-removal panel

The compact form determines the height of the Background removal panel.
Export sits below the preview and the queue takes the remaining left column
space. The browser regression checks every removal mode after loading and
processing two images, verifying that each visible slider and its label fit
above the action buttons without page scrolling.

All nine Node tests passed. The Chrome and Firefox runs were blocked at
loopback socket creation. Package comparison confirmed that only the
stylesheet and service-worker cache version changed from the preceding preview.

The wider desktop layout also reserves the form's intrinsic height. Shorter
wide windows use the two-column slider arrangement, and export options are
bounded so the queue can use the remaining sidebar space. Loaded-image mode
checks now include 1024 × 600, 1280 × 640 and 1920 × 1080. All nine Node
checks passed. Both browser runs remain blocked at loopback socket creation.

### Processed preview rendering

Inspect mode displays the same PNG blob that Original quality downloads.
Both previews use the browser's image interpolation. Brush tools continue
to use the full-size editing canvas. The browser coverage compares the
preview and download byte for byte, exercises preview scaling at 25%, 100%
and 250% across three desktop sizes, and checks the processed preview offline.

All nine Node tests passed. An independent comparison of the local
rounded-square Crimson source, an engine run, and the recent download found
2,267,428 protected interior pixels unchanged. The Phantom-specific
perimeter classifier flags an edge pixel on Crimson. The removal engine
was left unchanged. Browser runs remain blocked at loopback socket creation.

### Upload preview and Crimson perimeter

An unprocessed upload opens on the browser-rendered Original image. The
Processed pane displays its placeholder until a PNG result is ready.
The browser regression checks this state before both single and batch
processing, including upload zoom, and retains the export and offline checks.

The Crimson download matched the source at all 3,776,711 fully opaque
pixels, including 2,267,428 protected interior pixels. All 221,618
alpha-zero pixels were connected to the exterior. All 1,671 fractional
pixels were immediately adjacent to the alpha-zero exterior and none
brightened the original artwork over black. The earlier flagged pixel
was part of this one-pixel antialiased transition. The engine was unchanged.

All nine Node tests and both Phantom checks passed. The Chrome and Firefox
test servers still could not open loopback sockets in this environment.

### Target export and pre-download review

Target defaults permit colour and dimension adjustments, with lossless
and full-size candidates tested first. Setting both minimums to 100%
reproduces the lossless-only limit and displays a target warning if needed.
The download review displays exact bytes before offering the prepared PNG
or ZIP for saving.

The Nexus Alerts file audit ran the JavaScript exporter and ZIP writer
with a Pillow-backed canvas adapter. It decoded all four PNG outputs for
each source and checked ZIP CRCs and extracted PNG bytes. Rounded-square
Target measured 942,433 bytes at 1420 × 1420. Circular Target measured
997,669 bytes at the original 1254 × 1254. Both retained transparent
corners and fully opaque pure black pixels. Lossless matched every
original export pixel, and the full-size Colour results preserved alpha.
Browser-dependent encoding and the download dialog remain unverified
because the Chrome and Firefox servers could not open loopback sockets.

### Export timestamps on Linux

The existing standalone Nexus Alerts PNG had a current filesystem
modification time on Linux. The existing ZIP itself also had a current
time, but its entries stored 1 January 1980. Linux extraction restored that
date from the archive.

Fade now records preparation time in PNG UTC metadata and ZIP entry
timestamps. ZIP entries include a local DOS time and a UTC extended
timestamp. The browser download File is given the current save time.
Compression reserves the PNG timestamp bytes, and the confirmation still
reports the exact prepared size.

Linux extraction under Europe/London reproduced 18:28:59 GMT on 8 December
and 13:17:29 BST on 15 July from test archives. ZIP checksums and extracted
PNG bytes matched; decoded pixels and the input file's bytes and timestamps
were unchanged. The new browser download flow could not be rerun because
loopback socket creation is restricted.

## v1.1.0 publication candidate

The owner completed local browser testing and approved publication. The
official package was compared to the approved timestamp preview byte for
byte. Only the footer version label and service-worker cache revision differ.

All nine automated tests and both Phantom checks passed. A simulated worker
lifecycle at both the custom-domain root and the project subpath confirmed
that v22 replaces the legacy, v1.0.0 v7 and preview v21 caches and serves the
approved artwork and worker offline. Unrelated caches were preserved.
The sandbox blocked this session's Chrome and Firefox loopback test servers.
