# Fade v1.0.0 release

The initial public release targets `MadeByRed/hollows-fade` and
`https://fade.thehollows.uk` on GitHub Pages. The app source code is licensed
under MIT. The official artwork is reserved under [BRANDING.md](BRANDING.md).

## Release contents

- Browser-local, offline-capable removal of image backgrounds, with automatic,
  circular, rounded-square, general and manual modes.
- Transparent PNGs, bulk ZIP downloads, and explicit controls for lossless or
  optional quality and size adjustments.
- Official Fade branding, favicon and PWA installation assets.

## Pages and DNS

The workflow runs manually from `main`, verifies the configured Pages host,
runs the automated tests and deploys only the static asset allowlist. Configure
the Pages source as GitHub Actions and the custom domain as `fade.thehollows.uk`
in the repository settings.

The site owner adds this single record in Cloudflare.

| Field | Value |
| --- | --- |
| Type | CNAME |
| Name | `fade` |
| Target | `madebyred.github.io` |
| Proxy status | DNS only |
| TTL | Auto |

Leave the existing verification record and other DNS records intact. After the
Pages DNS check and certificate succeed, enable Enforce HTTPS.

## Verification

See [TESTING.md](TESTING.md) for local checks. Once DNS is connected, confirm the
live site's HTTPS certificate, public files, service worker scope, offline
reload and processing, and Chrome installability. Actual standalone
installation on physical devices remains a separate acceptance check.
