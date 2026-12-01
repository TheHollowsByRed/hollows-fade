# Testing Fade

## Commands

- `node tests/engine.test.mjs` runs seven synthetic and encoder tests.
- `python3 tests/phantom.py "/path/to/original.png" circle` checks a temporary copy using Pillow and Node. Use `rounded` for the rounded-square variant.
- `python3 tests/browser.py google-chrome` or `python3 tests/browser.py firefox` uses a temporary static production package, loopback HTTP server and isolated browser profile.

## Verified on Salem

- Seven automated checks passed. They cover full per-pixel comparisons for circular, rounded-square, transparent and multicolour fixtures, plus manual mode, ZIP records and PNG encoding.
- The original circular Phantom passed at 1254 × 1254. All 437,398 already-transparent pixels stayed transparent. The test verified 75,181 sampled near-opaque interior pure-black pixels at RGBA 0,0,0,255, 369,492 sampled artwork pixels unchanged and 33,757 antialiased edge pixels unchanged. The source hash was unchanged.
- The two opaque Phantom variants passed corner transparency and central artwork checks at 2000 × 2000. Circular processing removed 1,137,893 pixels and preserved 148,818 sampled interior black and 982,075 sampled artwork pixels. Rounded-square processing removed 148,433 pixels and preserved 135,232 sampled interior black and 995,661 sampled artwork pixels. Full edge ground truth for these two variants was unavailable.

## Real-device acceptance

Run a transparent and opaque logo through capture, correction and export. Check a complex photo, slow-device response, a cancelled batch, offline restart, ZIP extraction, touch zoom and installation where supported. Verify a private source image with the Phantom script after any engine change. Keep private fixtures out of Git and Pages. Run large real-image batches only after validating logo output.

## Production and performance

- The explicit Pages allowlist packaged successfully to 64 KiB on disk. Headless Google Chrome 158 and Firefox 161 passed desktop and 390-pixel layout checks, a two-image worker batch, pixel checks, keyboard brush correction, undo/redo, offline reload and offline processing with app network requests unavailable.
- A separate ZIP containing two entries, including a Unicode filename, passed Python ZIP archive integrity validation.
- On Salem, an engine-only run on a synthetic four-megapixel logo took approximately 192 ms. This excludes browser decoding, PNG encoding and UI work. Android memory and timing remain unmeasured.
- Manual installation UI, physical touch, full assistive-technology testing and real-device memory testing remain pending.
