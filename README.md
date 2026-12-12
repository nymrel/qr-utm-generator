# QR + UTM Studio

Make a QR code with campaign tracking built into the link, so you know which flyer,
menu, or sign brought someone in.

**Use it:** https://nymrel.com/tools/qr-utm-generator

## Emergency contact card

[Make an emergency contact card](https://nymrel-emergency-card.vercel.app/)
or open [the local tool](tools/emergency-card/index.html) in your browser.
Print a primary contact and optional backup at 100% scale.
The QR encodes a `tel:` link directly. Check it with your phone before use.
The page works offline after loading and stores no entries. Anyone who has the
card or saved PDF can read the numbers.

## Community tools

[Open the community toolkit](https://community.nymrel.com/) for
emergency communication, caregiver handoffs, voluntary check-ins, US disaster shelters,
Portland-area support and rail connections, and help reading paperwork.
[Source, coverage and data updates](tools/community/README.md).

## What it does

A plain QR code tells you nothing about where the scan came from. This tool attaches
UTM parameters to the destination before it draws the code, so every printed placement
shows up as its own source in your analytics. Fill in the link and the campaign, and
download the code.

No account, no email gate, no trial clock.

## Run it locally

No build step and no dependencies. It is a static page.

```
git clone https://github.com/nymrel/qr-utm-generator.git
cd qr-utm-generator
python3 -m http.server 8000
```

Then open http://localhost:8000/tools/qr-utm-generator/

The page loads its stylesheet, script, and fonts from absolute paths (`/assets/...`),
so it needs a server rooted at the repo folder. Opening the HTML file straight from
disk will render unstyled.

## What is in here

| Path | What it is |
| --- | --- |
| `tools/qr-utm-generator/index.html` | The whole tool — markup, copy, and logic |
| `assets/vendor/qrcode.js` | The QR encoder |
| `assets/site.css`, `assets/site.js` | Shared styles and behavior across the Nymrel tools |
| `assets/pro/` | The paid-tier module, as shipped |
| `assets/checkout-config.js` | The checkout registry template |
| `assets/fonts/` | The three fonts the page uses |

`tools/qr-utm-generator/index.html` is the source intended for Nymrel's canonical QR + UTM Studio surface. This repository alone does not verify the current deployed bytes.

## A note on the paid tier

The page offers a paid tier. `assets/checkout-config.js` here is the committed template
with no payment links set, so in a local copy the upgrade button falls back to email.
The free tool produces a working, trackable code on its own.

## Privacy

Destination URLs, campaign fields, tagged links, and QR images are processed in your
browser. The tool does not navigate to or upload the destination. Campaign-log entries
are stored locally only when you choose **Save to log**.

The hosted nymrel.com page loads aggregate Vercel Web Analytics. QR + UTM Studio does
not attach entered or generated product values to analytics requests. Paid-tier
checkout verification and artifact delivery are separate server-backed boundaries.

## Quality gates

The product stays dependency-free static HTML, CSS, and JavaScript. Node dependencies
exist only for repeatable verification. With Node 24.20.0 and npm 11.19.1:

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run check
```

## Credits

`assets/vendor/qrcode.js` is the QR Code Generator for JavaScript by Kazuhiko Arase,
used under the MIT license. QR Code is a registered trademark of DENSO WAVE
INCORPORATED.

Instrument Serif, Instrument Sans, and IBM Plex Mono are used under the SIL Open
Font License. Their [copyright notices, license texts, and asset inventory](assets/fonts/README.md)
are included with the bundled fonts.

## Who built it

[Nymrel](https://nymrel.com) — a software studio that builds and runs its own products.

## License

MIT. See [LICENSE](LICENSE).
