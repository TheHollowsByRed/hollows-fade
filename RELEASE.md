# Fade v1.0.0 release

The initial public release is published as [v1.0.0](https://github.com/MadeByRed/hollows-fade/releases/tag/v1.0.0) and is live at [fade.thehollows.uk](https://fade.thehollows.uk/) on GitHub Pages. The app source code is licensed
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

The [Pages deployment](https://github.com/MadeByRed/hollows-fade/actions/runs/46693983167)
completed successfully. Both authoritative Cloudflare nameservers and the tested
public resolvers returned the expected CNAME. GitHub Pages issued a valid
Let's Encrypt certificate for the custom hostname, and HTTP redirects to HTTPS.

Chrome reported no PWA installability errors with the production worker scoped
to the site root. With network access disabled after a first visit, Fade
reloaded, displayed its official logo and processed a synthetic image with an
alpha-zero exterior and an opaque black centre. See [TESTING.md](TESTING.md).
Physical standalone installation on Hex and Sable 2.0 has yet to be tested.
