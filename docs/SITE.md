# The Binders website

`site/` is a static site for binders.io: `index.html`, `mac/index.html`, `privacy.html`, `terms.html`, `licenses.html`,
`404.html`, `landing.css`, `landing.js`, `styles.css`, `main.js`, `assets/`. No build step and no runtime dependencies. Serve
it with `python3 -m http.server --directory site`; opened straight from the disk, `mac/index.html` can't find its stylesheet,
because a page in a folder links to everything from the site's root (`/landing.css`, `/assets/...`).

`mac/index.html` is the Mac app's page. `index.html` is a copy of it, with relative links and its own canonical address,
until the home page is rewritten around the Hub. Whatever `/` becomes, it keeps `id="download"` and a link to the disk image.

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
It checks every page first: `/` and `/mac` link to the current version's GitHub release asset, no page has another version's
link, button, version line or checksum, and the checksum matches the disk image if it's in `dist/`.
`scripts/deploy-site.sh --check` runs only those checks. Bucket and distribution are named in `site/.deploy.env` (not
committed).

`scripts/site-download.sh` is what rewrites and checks those lines, on every page in `site/`, so a page that gains a download
link needs no change to it. `/mac` must keep the button, the version line and the checksum, in the wording the script
looks for, and `/` the link. If they're reworded or moved, `scripts/release.sh` stops before it builds and says which.
`scripts/release.sh --dry-run` tries the rewrite on a copy of the pages, and `scripts/site-download-test.sh` tests all of this.

The app itself is not on the site: the download button links to the DMG on the GitHub release, where every download is
counted, and the update feed points the updater at the zip there. The site serves only pages, images and the feed.

For a new release: `scripts/release.sh` (which updates the pages), the GitHub release, then `scripts/deploy-site.sh`. See
docs/RELEASE.md.

## Hosting

Live at https://binders.io and https://www.binders.io.

- A private, encrypted S3 bucket, readable only by a CloudFront distribution through an origin access control. Requests straight
  to the bucket are refused.
- CloudFront: HTTPS only (HTTP redirects), HTTP/2 and 3, Brotli, the managed security headers policy (HSTS, nosniff, frame
  options, referrer policy), 403 and 404 mapped to `/404.html`, a free ACM certificate for both names.
- Route 53: alias A and AAAA records for the apex and `www`.
- The bucket and the distribution are named in `site/.deploy.env`, which is not committed. `scripts/deploy-site.sh` uploads
  pages with a 5-minute cache, assets with a week, downloads as immutable, the update archive before the feed, then invalidates
  the pages.

## Contact addresses

`hello@binders.io` and `security@binders.io` are forwarded to the publisher's inbox by Amazon SES: a receive rule stores each
message and a small Lambda re-sends it, with the original sender in Reply-To. DNS for it (MX, SPF, DMARC, DKIM) is in the
binders.io zone.
