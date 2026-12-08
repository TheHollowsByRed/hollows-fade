# The Hollows | Fade

Let the background fade, not the detail.

Fade is a free, offline-capable image background remover from The Hollows Legacy. All image processing runs on your device. Input files are read only.

## Run and install

On Salem or Hex, run the launcher from the project directory. It opens Fade at http://localhost:8000. Press Ctrl+C in the terminal to stop it.

```sh
./launch-fade
```

The launcher serves an allowlist of app assets on loopback. If port 8000 is busy, run `./launch-fade --port 8001`. The app also works under a project subpath on a static HTTPS host. Use the installation button or browser menu when your browser offers installation. Firefox on Linux supports normal browser and offline use. Mozilla's standalone web-app installation feature is currently Windows-only. Chromium browsers on Linux and Chrome on Android are candidates for installation. Real-device installation checks are pending. See [TESTING.md](TESTING.md) for the Android USB test. [Firefox web app support](https://support.mozilla.org/en-US/kb/web-apps-firefox-windows)

## Remove a background

1. Select one or more images, or drop them on the selection area.
2. For a centred logo with a closed border, try the shape-specific mode. Start with low tolerance and check the border against black and white preview colours. Use Automatic for a consistent colour around the image and General to sample multiple perimeter colours.
3. Process the selected image and compare the original to the result. Use the erase and restore brushes for corrections. For keyboard correction, focus the preview, move with the arrow keys and press Space to paint. Shift moves ten pixels at a time.
4. Download a transparent PNG or export processed images as **The Hollows - Fade Images.zip**. Fade adds numeric suffixes where filenames collide.

## Export quality

- **Original quality** exports the processed PNG at its original dimensions and full colour detail.
- **Lossless optimisation** keeps the decoded pixels and dimensions and uses the smaller PNG when possible.
- **Colour optimisation** reduces RGB detail at the selected setting and retains dimensions and alpha.
- **Target under 1 MB** tries lossless optimisation and full-size colour reduction before resizing. The sliders set the minimum acceptable colour detail and dimensions. Setting both to 100% restricts the search to lossless compression.

Fade shows the exact prepared file size before you save. The target applies
to each PNG, including PNGs in a ZIP, and the review warns if any file misses
it. Export settings do not change the source image or the working preview.

The shape modes protect a centred interior and rely on colour separation at the exterior border. A border touching the frame, an open boundary, or a foreground that shares the background colour at the edge may require manual correction. Use individual previews for important artwork before processing a set.

## Development

Run `node tests/engine.test.mjs` for automated tests. See [TESTING.md](TESTING.md) for browser and private Phantom testing and [STORAGE.md](STORAGE.md) for storage. There is no package installation or compile step. Use `python3 tests/package.py /path/to/new-output-directory` to stage an explicit allowlist of public browser assets. Increment the service-worker cache version in `sw.js` when releasing a new app shell. Publishing requires approval.

## Branding

The full-size, alpha-corrected official artwork is `Fade.png`. The smaller header, favicon and installation assets are derived from it. The Pages package uses the smaller assets.

## Release and licence

The initial release is **v1.0.0**. The application source code is available under
the [MIT licence](LICENSE). The official Fade logo, Hollows crest, MadeByRed
branding artwork and derived icons are reserved under [BRANDING.md](BRANDING.md).

## GitHub Pages release

The [public repository](https://github.com/MadeByRed/hollows-fade) deploys Fade to [fade.thehollows.uk](https://fade.thehollows.uk/) with HTTPS enforcement. The manual workflow checks the Pages hostname before deploying and uploads only the allowlisted application.

The owner approved the design, source-code licence and publication. See [RELEASE.md](RELEASE.md) for the release and DNS details. The GitHub Pages setup is:

1. Create the repository and set **Settings → Pages → Source** to **GitHub Actions**. Set **Custom domain** to `fade.thehollows.uk`.
2. The domain owner creates only the `fade` CNAME in the `thehollows.uk` zone, pointing to `madebyred.github.io.`. Keep the existing verification TXT record.
3. Wait for the Pages DNS check and certificate, then enable **Enforce HTTPS**. Run **Deploy Fade to GitHub Pages** from `main` and verify the manifest, worker scope and offline reload at the custom domain.

GitHub Actions uses the repository's Pages setting for the hostname. [GitHub Pages custom domain setup](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

## Local v1.1.0 review

On `develop/v1.1.0-visual`, run `./launch-fade --port 8010` to open the
responsive build on a fresh local origin. Look for **v1.1.0** in
the footer. The workspace is visible before upload. Desktop shows Original
and Processed side by side. On smaller screens, the preview buttons switch
views after processing.
