# The Binders website

`site/` is a static site for binders.io: `index.html`, `privacy.html`, `terms.html`, `licenses.html`, `404.html`,
`landing.css`, `landing.js`, `styles.css`, `main.js`, `assets/`. No build step and no runtime dependencies. Open
`site/index.html` in a browser, or serve it with `python3 -m http.server --directory site`.

## The design

The landing page is a dark, Mac-native editorial surface: an ivory-and-lavender palette, a CSS-built Mac app composition in
the hero, a live spec-to-swarm workflow, a bento of the product's core surfaces, an interface showcase with the app's current
light screenshots, a privacy ledger, and a closing download. It is deliberately not a generic SaaS template: the type pairs
SF Pro with a New York italic, the app window carries traffic lights and a board/card conversation, and the app's binder
colours are small accents.

The workflow section is a replayable demo of Speak → Note → Distill → Understand → Assign → Wake: a dictated product idea
becomes a Markdown spec, the spec becomes cards, dependencies and agents attach, and the approval ships a product. Its
six-step rail can be clicked to inspect any state, the replay button restarts it, and reduced motion shows the finished
state instead of auto-playing.

- Tokens are at the top of `landing.css`. The landing is dark by design; `styles.css` keeps the older light/dark treatment
  for help, privacy, terms, licenses and 404.
- `landing.js` handles the nav surface, reveals, interface tabs, mobile menu, the workflow's steps and approval, and the tour
  dialog. Without JavaScript the content and the details menu still work, and a note under the workflow explains that its
  demo needs scripting; reduced motion removes the app preview's float, the waveforms, the workflow transitions and the
  reveal transitions.
- The interface showcase uses the light product pictures. The dark set remains in `assets/` for other surfaces.
- The hero app preview is drawn in HTML and CSS, not a screenshot, so it stays crisp and can change with the product.
- The page uses system fonts and makes no third-party requests.

## Screenshots never contain real data

The product pictures are rendered by the app itself from fictional people and projects in a throwaway folder. The seeder
refuses to run unless `BINDERS_DATA_DIR` is set, so it cannot write to the real store. Render a light and a dark set, each
into a fresh folder; the dark images get a `-dark` suffix.

```
BIN=build-dev/Build/Products/Debug/Binders.app/Contents/MacOS/Binders
BINDERS_DATA_DIR=/tmp/binders-demo BINDERS_DEMO_NAME=Maya "$BIN" --selftest-demo-shots /tmp/binders-shots --appearance light --ask
BINDERS_DATA_DIR=/tmp/binders-demo-dark BINDERS_DEMO_NAME=Maya "$BIN" --selftest-demo-shots /tmp/binders-shots-dark --appearance dark
python3 scripts/make-site-shots.py /tmp/binders-shots site/assets
python3 scripts/make-site-shots.py /tmp/binders-shots-dark site/assets
```

The demo data is dated relative to the moment it is rendered, so the dates and times in the pictures move with it:
rendered at dawn, the messages say 12:36 AM. To render a weekday afternoon, run the Debug build (ad hoc signed, so it
takes an inserted library) under libfaketime (`brew install libfaketime`), for example
`DYLD_INSERT_LIBRARIES=/opt/homebrew/lib/faketime/libfaketime.1.dylib DYLD_FORCE_FLAT_NAMESPACE=1 FAKETIME="@2026-12-04 14:40:00"`
before the commands above. The landing page no
longer carries the old Ask demo; `main.js` still has its code for any page that uses it. Never use the Settings pages from
these runs on the site: they show the path the app is running from on the Mac that rendered them.

The demo content lives in `Binders/App/DemoData.swift`. With `--ask` the run also puts the questions in `DemoData.questions` to the real knowledge pipeline (index, search, local model) and prints the answers and their sources. The answers in the site's Ask section are copied from that output, so re-run it and update `site/main.js` if the demo data changes. `scripts/make-site-shots.py` needs Pillow.

## Publishing

`scripts/deploy-site.sh` syncs `site/` to the S3 bucket behind CloudFront, publishes the update feed, and refreshes the CDN.
It checks that the page links to the current version's GitHub release asset and that the checksum on the page matches the
disk image. Bucket and distribution are named in `site/.deploy.env` (not committed).

The app itself is not on the site: the download button links to the DMG on the GitHub release, where every download is
counted, and the update feed points the updater at the zip there. The site serves only pages, images and the feed.

For a new release: `scripts/release.sh` (which updates the page), the GitHub release, then `scripts/deploy-site.sh`. See
docs/RELEASE.md.

## Hosting

Live at https://binders.io and https://www.binders.io.

- A private, encrypted S3 bucket, readable only by a CloudFront distribution through an origin access control. Requests straight
  to the bucket are refused.
- CloudFront: HTTPS only (HTTP redirects), HTTP/2 and 3, Brotli, the managed security headers policy (HSTS, nosniff, frame
  options, referrer policy), 403 and 404 mapped to `/404.html`, a free ACM certificate for both names, and a CloudFront Function
  for clean URLs (below).
- Route 53: alias A and AAAA records for the apex and `www`.
- The bucket and the distribution are named in `site/.deploy.env`, which is not committed. `scripts/deploy-site.sh` uploads
  pages with a 5-minute cache, assets with a week, downloads as immutable, the update archive before the feed, then invalidates
  the pages, under both their names.

## Addresses

Pages have clean addresses: `/hub`, `/mac`, `/help`, `/privacy`. The CloudFront Function `binders-clean-urls`
(`scripts/site-urls/clean-urls.js`) runs on every request:

| Request | Answer |
|---|---|
| `/hub` | serves `hub.html`, and the address stays `/hub` |
| `/help.html`, `/help.html?a=1` | 301 to `/help`, `/help?a=1` |
| `/hub/` | 301 to `/hub` |
| `/index.html` | 301 to `/` |
| any other extension, such as `/appcast.xml` or `/assets/tour.mp4` | left alone |

- **A new page is a file at the top of `site/`:** `site/hub.html`, not `site/hub/index.html`. It needs no change on AWS. Add both
  of its names to the invalidation in `scripts/deploy-site.sh`, and its clean address to `site/sitemap.xml`.
- **Pages link to each other by file name** (`help.html`), so they still work opened from disk or with `python3 -m http.server`,
  which don't know clean addresses. On the live site each of those links is one redirect.
- **Canonical addresses and the sitemap use the clean address.**
- **The apps can't change their links.** Shipped apps open `help.html#library`, `privacy.html` and `licenses.html`, and the updater
  reads `/appcast.xml`. A browser keeps the `#library` across the redirect, but an anchor never reaches the server, so `help` must
  keep an element with `id="library"` and `/` one with `id="download"`, whatever else changes on those pages.

`scripts/deploy-site-urls.sh` tests the function on CloudFront, publishes it and attaches it. That changes the live site at once,
with no site deploy, so it's for changes to the function only. `scripts/deploy-site-urls.sh --off` detaches it again.
`scripts/deploy-site.sh` refuses to publish without the function attached, because the pages name their clean addresses.

After anything that changes addresses, run `scripts/check-site-urls.sh`: it checks every address ever handed out on the live site.
Add to its list, and don't remove from it. The function's own tests are `node --test scripts/site-urls/clean-urls.test.mjs`, and
`scripts/deploy-site-urls.sh` won't publish unless they pass.

## Contact addresses

`hello@binders.io` and `security@binders.io` are forwarded to the publisher's inbox by Amazon SES: a receive rule stores each
message and a small Lambda re-sends it, with the original sender in Reply-To. DNS for it (MX, SPF, DMARC, DKIM) is in the
binders.io zone.
