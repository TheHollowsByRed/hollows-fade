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
- **Target under 1 MB** starts with the full-quality PNG and lossless optimisation. Both sliders default to 100%. Lowering a slider authorizes the corresponding reduction if needed. Fade reports which settings it used and whether the file met the 1,000,000-byte target. The working image and source file retain their original dimensions and quality.

The shape modes protect a centred interior and rely on colour separation at the exterior border. A border touching the frame, an open boundary, or a foreground that shares the background colour at the edge may require manual correction. Use individual previews for important artwork before processing a set.

## Development

Run `node tests/engine.test.mjs` for automated tests. See [TESTING.md](TESTING.md) for browser and private Phantom testing and [STORAGE.md](STORAGE.md) for storage. There is no package installation or compile step. Use `python3 tests/package.py /path/to/new-output-directory` to stage an explicit allowlist of public browser assets. Increment the service-worker cache version in `sw.js` when releasing a new app shell. Publishing requires approval.

## GitHub Pages release

The planned repository is `MadeByRed/hollows-fade`, with the site at `https://madebyred.github.io/hollows-fade/`. After design and licence approval, configure Pages to use GitHub Actions and manually run **Deploy Fade to GitHub Pages** from `main`. The workflow runs the engine tests and uploads only the allowlisted application. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
